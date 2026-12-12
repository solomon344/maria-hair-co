import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import { calculateTotals } from "@/lib/pricing";
import { PAYMENT_METHODS } from "@/lib/payment-methods";

/** Everything a receipt shows, in one shape for the email, the print-out and the return page. */
export interface Receipt {
  id: string;
  number: string;
  status: string;
  placedAt: string;
  paidAt: string | null;
  customer: { name: string; email: string; phone: string | null };
  delivery: { lines: string[]; landmark: string | null };
  paymentMethod: string | null;
  items: { name: string; image: string | null; quantity: number; unitPrice: number; lineTotal: number }[];
  couponCode: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
}

/** Short, readable order number, e.g. "MH-8K2Q9XZA". */
export const orderNumber = (id: string) => `MH-${id.slice(-8).toUpperCase()}`;

/** Include this in an order query to get everything toReceipt needs. */
export const receiptInclude = { items: { orderBy: { createdAt: "asc" } } } satisfies Prisma.OrderInclude;
type OrderWithItems = Prisma.OrderGetPayload<{ include: typeof receiptInclude }>;

export async function getReceipt(orderId: string): Promise<Receipt | null> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: receiptInclude });
  return order ? toReceipt(order) : null;
}

/** Turn an order (with items) into the shape every order view uses. */
export function toReceipt(order: OrderWithItems): Receipt {
  const items = order.items.map((i) => {
    const unitPrice = Number(i.price);
    return { name: i.name, image: i.image, quantity: i.quantity, unitPrice, lineTotal: unitPrice * i.quantity };
  });
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const discount = Number(order.discount ?? 0);
  // Same calculation the order API used to charge the customer.
  const { shipping, tax } = calculateTotals(subtotal, discount);

  const a = (order.address ?? {}) as Record<string, string | null | undefined>;
  // Older orders stored city/state/zip; newer ones town/region/landmark.
  const lines = [a.address, a.apartment, [a.town ?? a.city, a.region ?? a.state, a.zip].filter(Boolean).join(", ")]
    .map((l) => (l ?? "").trim())
    .filter(Boolean);

  const paid = order.status !== "PENDING_PAYMENT" && order.status !== "CANCELED";

  return {
    id: order.id,
    number: orderNumber(order.id),
    status: order.status,
    placedAt: order.createdAt.toISOString(),
    paidAt: paid ? order.updatedAt.toISOString() : null,
    customer: { name: order.customerName, email: order.customerEmail, phone: order.customerPhone },
    delivery: { lines, landmark: a.landmark?.trim() || null },
    paymentMethod: PAYMENT_METHODS.find((m) => m.id === a.paymentMethod)?.label ?? null,
    items,
    couponCode: order.couponCode,
    subtotal,
    discount,
    shipping,
    tax,
    total: Number(order.total),
  };
}

export const formatReceiptDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Banjul" });
