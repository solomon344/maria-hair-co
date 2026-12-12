import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { receiptInclude, toReceipt } from "@/lib/receipt";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const orders = await prisma.order.findMany({
      where: {
        userId: session.user.id,
        // Hide abandoned checkout attempts: payments that never started, or
        // were started but not completed more than a day ago.
        OR: [
          { status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
          { status: "CANCELED", paymentRef: { not: null } },
          { status: "PENDING_PAYMENT", paymentRef: { not: null }, createdAt: { gte: dayAgo } },
        ],
      },
      orderBy: { createdAt: "desc" },
      include: receiptInclude,
    });

    return NextResponse.json({ orders: orders.map(toReceipt) });
  } catch (error) {
    console.error("Fetch orders error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
