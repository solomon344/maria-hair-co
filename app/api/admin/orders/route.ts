import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { receiptInclude, toReceipt } from "@/lib/receipt";
import { sendOrderStatusEmail, type StatusEmailResult } from "@/lib/order-emails";

const STATUSES = ["PENDING_PAYMENT", "PAID", "SHIPPED", "DELIVERED", "CANCELED"] as const;
type Status = (typeof STATUSES)[number];

async function requireAdmin() {
  const session = await auth();
  return !!session?.user?.id && isAdminEmail(session.user.email);
}

export async function GET() {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: receiptInclude,
    });

    return NextResponse.json({ orders: orders.map(toReceipt) });
  } catch (error) {
    console.error("Fetch orders error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

/** Update an order's fulfilment status, e.g. PAID → SHIPPED → DELIVERED. */
export async function PATCH(request: Request) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, status } = (await request.json()) as { id?: string; status?: string };
    if (!id || !STATUSES.includes(status as Status)) {
      return NextResponse.json({ error: "Invalid order or status" }, { status: 400 });
    }

    const current = await prisma.order.findUnique({ where: { id }, select: { status: true } });
    if (!current) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    // An unpaid order can only be cancelled; marking it paid by hand would skip
    // the payment check, the coupon count and the receipt email.
    if (current.status === "PENDING_PAYMENT" && status !== "CANCELED" && status !== "PENDING_PAYMENT") {
      return NextResponse.json(
        { error: "This order hasn't been paid yet. It can only be cancelled." },
        { status: 400 }
      );
    }
    if (status === "PENDING_PAYMENT" && current.status !== "PENDING_PAYMENT") {
      return NextResponse.json({ error: "A paid order can't go back to awaiting payment." }, { status: 400 });
    }

    const order = await prisma.order.update({
      where: { id },
      data: { status: status as Status },
      include: receiptInclude,
    });

    // Let the customer know when their order ships or arrives (only on an
    // actual change, so re-selecting the same status doesn't email twice).
    let email: StatusEmailResult | null = null;
    if ((status === "SHIPPED" || status === "DELIVERED") && current.status !== status) {
      email = await sendOrderStatusEmail(id, status);
    }

    return NextResponse.json({ order: toReceipt(order), email });
  } catch (error) {
    console.error("Update order error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
