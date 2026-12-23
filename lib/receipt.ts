import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import { round2 } from "@/lib/pricing";
import { mapsUrl } from "@/lib/delivery-shared";
import { PAYMENT_METHODS } from "@/lib/payment-methods";

/** Everything a receipt shows, in one shape for the email, the print-out and the return page. */
export interface Receipt {
  id: string;
  number: string;
  status: string;
  placedAt: string;
  paidAt: string | null;
  customer: { name: string; email: string; phone: string | null };
  delivery: {
    method: "delivery" | "pickup";
    /** Delivery address lines, or the shop's pickup address for pickup orders. */
    lines: string[];
    landmark: string | null;
    zone: string | null;
    /** Google Maps link to the customer's pin, if they dropped one. */
    mapUrl: string | null;
  };
  /** e.g. "Delivery (Kanifing)", "Pickup", "Shipping" on older orders. */
  shippingLabel: string;
  paymentMethod: string | null;
  items: { name: string; image: string | null; quantity: number; unitPrice: number; lineTotal: number }[];
  couponCode: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  /** Only on orders from before tax was removed; 0 otherwise. */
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
  const discounted = subtotal - discount;
  const total = Number(order.total);

  const a = (order.address ?? {}) as Record<string, string | boolean | null | undefined>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const isPickup = order.deliveryMethod === "PICKUP" || a.pickup === true;

  // New orders store the fee charged. Older ones used a flat rule (free from
  // D50, else D5.99) plus 8% tax, so rebuild those from the stored total.
  const shipping =
    order.shipping != null ? Number(order.shipping) : subtotal === 0 || discounted >= 50 ? 0 : 5.99;
  const tax = Math.max(0, round2(total - discounted - shipping));

  // Older orders stored city/state/zip; newer ones town/region/landmark.
  const lines = isPickup
    ? [str(a.pickupAddress)].filter(Boolean)
    : [str(a.address), str(a.apartment), [str(a.town) || str(a.city), str(a.region) || str(a.state), str(a.zip)].filter(Boolean).join(", ")]
        .filter(Boolean);

  const zone = str(a.zone) || null;
  const shippingLabel = isPickup ? "Pickup" : zone ? `Delivery (${zone})` : order.shipping != null ? "Delivery" : "Shipping";

  const paid = order.status !== "PENDING_PAYMENT" && order.status !== "CANCELED";

  return {
    id: order.id,
    number: orderNumber(order.id),
    status: order.status,
    placedAt: order.createdAt.toISOString(),
    paidAt: paid ? order.updatedAt.toISOString() : null,
    customer: { name: order.customerName, email: order.customerEmail, phone: order.customerPhone },
    delivery: {
      method: isPickup ? "pickup" : "delivery",
      lines,
      landmark: str(a.landmark) || null,
      zone,
      mapUrl: order.latitude != null && order.longitude != null ? mapsUrl(order.latitude, order.longitude) : null,
    },
    shippingLabel,
    paymentMethod: PAYMENT_METHODS.find((m) => m.id === a.paymentMethod)?.label ?? null,
    items,
    couponCode: order.couponCode,
    subtotal,
    discount,
    shipping,
    tax,
    total,
  };
}

export const formatReceiptDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Banjul" });
