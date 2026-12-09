import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/pricing";
import { PAYMENT_METHODS } from "@/lib/payment-methods";

// Customer-entered text goes into HTML, so escape it.
const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id || !isAdminEmail(session.user.email)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orderId } = await params;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: {
          select: { name: true, email: true },
        },
        items: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const addr = (order.address ?? {}) as Record<string, string | null | undefined>;
    // Older orders stored city/state/zip; newer ones town/region/landmark.
    const deliverTo = [addr.address, addr.apartment, addr.town ?? addr.city, addr.region ?? addr.state, addr.zip]
      .filter(Boolean)
      .map(esc)
      .join(", ");
    const paidWith = PAYMENT_METHODS.find((m) => m.id === addr.paymentMethod)?.label;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Order ${order.id}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 40px; }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { width: 120px; height: auto; }
            h1 { color: #533a00; }
            table { width: 100%; border-collapse: collapse; }
            th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e8dfd3; }
            th { background: #faf7f2; font-weight: bold; }
            .total { font-size: 20px; font-weight: bold; color: #533a00; }
          </style>
        </head>
        <body>
          <div class="header">
            <img src="/icon.jpeg" alt="Mariéa Logo" class="logo" />
            <h1>Order ${order.id}</h1>
          </div>
          <div class="info">
            <p><strong>Customer:</strong> ${esc(order.customerName)}</p>
            <p><strong>Email:</strong> ${esc(order.customerEmail)}</p>
            <p><strong>Phone:</strong> ${order.customerPhone ? "+220 " + esc(order.customerPhone) : "N/A"}</p>
            <p><strong>Deliver to:</strong> ${deliverTo || "N/A"}</p>
            ${addr.landmark ? `<p><strong>Landmark / notes:</strong> ${esc(addr.landmark)}</p>` : ""}
            ${paidWith ? `<p><strong>Payment method:</strong> ${paidWith}</p>` : ""}
            <p><strong>Date:</strong> ${new Date(order.createdAt).toLocaleDateString()}</p>
            <p><strong>Status:</strong> ${order.status}</p>
          </div>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              ${order.items.map((item) => `
                <tr>
                  <td>${esc(item.name)}</td>
                  <td>${item.quantity}</td>
                  <td>${formatPrice(Number(item.price))}</td>
                  <td>${formatPrice(Number(item.price) * item.quantity)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
          <div style="text-align: right; margin-top: 20px;">
            ${order.couponCode ? `<p>Coupon ${esc(order.couponCode)}: −${formatPrice(Number(order.discount))}</p>` : ""}
            <p class="total">Total: ${formatPrice(Number(order.total))}</p>
          </div>
        </body>
      </html>
    `;

    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html",
      },
    });
  } catch (error) {
    console.error("Print order error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}