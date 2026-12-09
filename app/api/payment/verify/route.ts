import { NextResponse } from "next/server";
import { verifyTransaction } from "@/lib/modempay";
import { markOrderPaid, type ModemPayRecord } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { getReceipt } from "@/lib/receipt";

/**
 * Used by /payment/return to show the outcome of a payment.
 *
 * - `?orderId=` — redirect flow from ModemPay: if the order is still pending,
 *   check the payment we created for it (paymentRef) and mark it PAID.
 * - `?transactionId=` / `?intentId=` — redirect flow: verify against the
 *   ModemPay API and mark the matching order PAID if it checks out.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get("orderId");
  const reference = searchParams.get("transactionId") || searchParams.get("intentId");

  if (!orderId && !reference) {
    return NextResponse.json(
      { error: "orderId, transactionId or intentId is required" },
      { status: 400 }
    );
  }

  try {
    let targetOrderId = orderId;
    let paymentStatus: string | undefined;

    if (reference) {
      const result = await verifyTransaction(reference);
      const record = result.data as unknown as ModemPayRecord;
      paymentStatus = record.status;

      if (!targetOrderId) {
        const metaOrderId = record.metadata?.orderId;
        if (typeof metaOrderId === "string") {
          targetOrderId = metaOrderId;
        } else {
          const byRef = await prisma.order.findFirst({
            where: { paymentRef: { in: [record.id, record.payment_intent_id || record.id] } },
            select: { id: true },
          });
          targetOrderId = byRef?.id ?? null;
        }
      }

      if (targetOrderId) {
        const outcome = await markOrderPaid(targetOrderId, record);
        if (!outcome.ok) {
          console.warn(`Payment verify rejected for order ${targetOrderId}: ${outcome.reason}`);
        }
      }
    }

    if (!targetOrderId) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Redirect flow: ModemPay sends the customer back with only our orderId,
    // so check the payment we created for this order (stored as paymentRef).
    if (!reference) {
      const pending = await prisma.order.findUnique({
        where: { id: targetOrderId },
        select: { status: true, paymentRef: true },
      });
      if (pending?.status === "PENDING_PAYMENT" && pending.paymentRef) {
        try {
          const result = await verifyTransaction(pending.paymentRef);
          const record = result.data as unknown as ModemPayRecord;
          paymentStatus = record.status;
          const outcome = await markOrderPaid(targetOrderId, {
            ...record,
            payment_intent_id: record.payment_intent_id || pending.paymentRef,
          });
          if (!outcome.ok) console.info(`Order ${targetOrderId} not paid yet: ${outcome.reason}`);
        } catch (error) {
          console.warn(`Could not check payment for order ${targetOrderId}:`, (error as Error).message);
        }
      }
    }

    const order = await prisma.order.findUnique({
      where: { id: targetOrderId },
      select: { id: true, total: true, status: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const isPaid = order.status !== "PENDING_PAYMENT" && order.status !== "CANCELED";
    const failed =
      order.status === "CANCELED" ||
      ["failed", "cancelled", "canceled", "expired"].includes((paymentStatus ?? "").toLowerCase());

    return NextResponse.json({
      success: isPaid,
      // Wallet approvals can take a minute; the return page keeps checking while pending.
      pending: !isPaid && !failed,
      status: paymentStatus ?? order.status,
      order: { ...order, total: Number(order.total) },
      // Shown on the "payment successful" page. Only for paid orders; the order
      // id in the link is long and random, like the one in a receipt email.
      receipt: isPaid ? await getReceipt(order.id) : null,
    });
  } catch (error) {
    console.error("Payment verification error:", error);
    return NextResponse.json(
      { error: "Failed to verify payment" },
      { status: 500 }
    );
  }
}
