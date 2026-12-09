import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateTotals } from "@/lib/pricing";
import { modempay } from "@/lib/modempay";
import {
  PAYMENT_METHODS,
  isPaymentMethodId,
  normalizeGambianNumber,
  validateDeliveryInfo,
  type DeliveryInfo,
} from "@/lib/payment-methods";

/**
 * The ModemPay SDK puts the raw API response in `error.message`, e.g.
 * `{ "statusCode": 400, "message": "Insufficient balance…" }`. Pull out the
 * human-readable part so customers never see JSON.
 */
function modemPayErrorMessage(error: unknown): string | null {
  const raw = (error as { message?: unknown })?.message;
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    const msg = Array.isArray(parsed?.message) ? parsed.message.join(". ") : parsed?.message ?? parsed?.error;
    return typeof msg === "string" && msg.trim() ? msg.trim() : null;
  } catch {
    // Plain-text message; skip anything that still looks like code or JSON.
    return /^[\[{]/.test(raw.trim()) ? null : raw.trim();
  }
}

/**
 * Creates a PENDING order and a ModemPay payment for it, then returns the
 * ModemPay `paymentLink` the browser must redirect to.
 *
 * - Wallets (Wave, Afrimoney, QMoney, APS, Yonna) use ModemPay's direct charge:
 *   we pass `network` + `account_number`, so the charge starts immediately and
 *   the customer only approves it (or enters an SMS code) on ModemPay's page.
 * - Card sends the customer to ModemPay's page limited to cards.
 *
 * ModemPay then redirects to /payment/return?orderId=…, which verifies the
 * payment server-side; the webhook is the backup if the customer never returns.
 *
 * Prices and the total are always recalculated from the database. Signed-in
 * customers can always check out; without an account, only when paying for a
 * valid shared-cart link (the order is attached to the sharer's account).
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    const body = await request.json();
    const { items, customerInfo, sharedToken, paymentMethod, walletNumber } = body ?? {};

    let userId: string | null = session?.user?.id ?? null;

    if (!userId) {
      const shared =
        typeof sharedToken === "string"
          ? await prisma.sharedCart.findUnique({ where: { token: sharedToken } })
          : null;

      if (!shared || shared.expiresAt < new Date()) {
        return NextResponse.json({ error: "Please sign in to place an order" }, { status: 401 });
      }

      if (shared.userEmail) {
        const sharer = await prisma.user.findUnique({
          where: { email: shared.userEmail },
          select: { id: true },
        });
        userId = sharer?.id ?? null;
      }
    }

    const info = (customerInfo ?? {}) as Partial<DeliveryInfo>;
    const fieldErrors = validateDeliveryInfo(info);
    if (Object.keys(fieldErrors).length) {
      return NextResponse.json(
        { error: "Please check your delivery details", fieldErrors },
        { status: 400 }
      );
    }

    if (!isPaymentMethodId(paymentMethod)) {
      return NextResponse.json({ error: "Choose a payment method" }, { status: 400 });
    }
    const method = PAYMENT_METHODS.find((m) => m.id === paymentMethod)!;

    let accountNumber: string | undefined;
    if (method.type === "wallet") {
      accountNumber = normalizeGambianNumber(String(walletNumber ?? "")) ?? undefined;
      if (!accountNumber) {
        return NextResponse.json(
          { error: `Enter the ${method.label} number to charge (7 digits)` },
          { status: 400 }
        );
      }
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Your cart is empty" }, { status: 400 });
    }

    const quantities = new Map<string, number>();
    for (const item of items) {
      const qty = Number(item?.quantity);
      if (typeof item?.productId !== "string" || !Number.isInteger(qty) || qty < 1) {
        return NextResponse.json({ error: "Invalid cart item" }, { status: 400 });
      }
      quantities.set(item.productId, (quantities.get(item.productId) || 0) + qty);
    }

    const products = await prisma.product.findMany({
      where: { id: { in: Array.from(quantities.keys()) } },
      select: { id: true, name: true, price: true, image: true, stockQty: true },
    });

    if (products.length !== quantities.size) {
      return NextResponse.json(
        { error: "Some items in your cart are no longer available" },
        { status: 400 }
      );
    }

    for (const p of products) {
      if (p.stockQty < quantities.get(p.id)!) {
        return NextResponse.json({ error: `Not enough stock for ${p.name}` }, { status: 400 });
      }
    }

    const subtotal = products.reduce((sum, p) => sum + Number(p.price) * quantities.get(p.id)!, 0);
    const { total } = calculateTotals(subtotal);

    const name = `${info.firstName!.trim()} ${info.lastName!.trim()}`;
    const email = info.email!.trim().toLowerCase();
    const phone = normalizeGambianNumber(info.phone!)!;

    const order = await prisma.order.create({
      data: {
        userId,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        address: {
          address: info.address!.trim(),
          town: info.town!.trim(),
          region: info.region!.trim(),
          landmark: info.landmark?.trim() || null,
          paymentMethod: method.id,
        },
        total,
        status: "PENDING_PAYMENT",
        items: {
          create: products.map((p) => ({
            productId: p.id,
            name: p.name,
            price: p.price,
            quantity: quantities.get(p.id)!,
            image: p.image,
          })),
        },
      },
    });

    const origin = new URL(request.url).origin;
    const cancelParams = new URLSearchParams({ cancelled: "1" });
    if (typeof sharedToken === "string") cancelParams.set("shared", sharedToken);

    try {
      const intent = await modempay.paymentIntents.create({
        amount: total,
        currency: "GMD",
        title: "Mariéa Hair Co. order",
        description: `Order ${order.id} · ${products.length} item(s)`,
        customer_name: name,
        customer_email: email,
        customer_phone: phone,
        metadata: { orderId: order.id },
        return_url: `${origin}/payment/return?orderId=${order.id}`,
        cancel_url: `${origin}/checkout?${cancelParams}`,
        ...(method.type === "wallet"
          ? { network: method.id, account_number: accountNumber }
          : { payment_methods: ["card"] }),
      });

      const data = intent.data as typeof intent.data & { payment_intent_id?: string };
      const intentId = data.payment_intent_id || data.id;

      await prisma.order.update({ where: { id: order.id }, data: { paymentRef: intentId } });

      return NextResponse.json({
        success: true,
        orderId: order.id,
        amount: total,
        paymentLink: data.payment_link,
      });
    } catch (error) {
      // Don't leave an order behind that can never be paid.
      await prisma.order.update({ where: { id: order.id }, data: { status: "CANCELED" } });
      console.error("ModemPay payment creation failed:", error);
      const reason = modemPayErrorMessage(error);
      return NextResponse.json(
        {
          error: `We couldn't start the ${method.label} payment. ${
            reason ? `${reason.replace(/\.?$/, ".")} ` : ""
          }Please try again or choose another method.`,
        },
        { status: 502 }
      );
    }
  } catch (error) {
    console.error("Order creation error:", error);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
