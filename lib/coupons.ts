import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/pricing";

export const normalizeCouponCode = (code: unknown) =>
  typeof code === "string" ? code.trim().toUpperCase().replace(/\s+/g, "") : "";

export type CouponCheck =
  | { ok: true; code: string; discount: number; description: string | null; label: string }
  | { ok: false; error: string };

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Checks a coupon against an item subtotal (already priced from the database)
 * and works out the discount. Used by the "Apply" button and again when the
 * order is created, so the browser can never set its own discount.
 */
export async function checkCoupon(
  rawCode: unknown,
  subtotal: number,
  customerEmail?: string | null
): Promise<CouponCheck> {
  const code = normalizeCouponCode(rawCode);
  if (!code) return { ok: false, error: "Enter a coupon code" };

  const coupon = await prisma.coupon.findUnique({ where: { code } });
  const now = new Date();

  if (!coupon || !coupon.active || (coupon.startsAt && coupon.startsAt > now)) {
    return { ok: false, error: "That code isn't valid" };
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { ok: false, error: "That code has expired" };
  }
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
    return { ok: false, error: "That code has been fully redeemed" };
  }
  const min = coupon.minSubtotal == null ? 0 : Number(coupon.minSubtotal);
  if (subtotal < min) {
    return { ok: false, error: `Spend ${formatPrice(min)} or more to use this code` };
  }
  if (coupon.oncePerCustomer && customerEmail) {
    const used = await prisma.order.findFirst({
      where: {
        couponCode: code,
        customerEmail: customerEmail.trim().toLowerCase(),
        status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
      },
      select: { id: true },
    });
    if (used) return { ok: false, error: "You've already used this code" };
  }

  const value = Number(coupon.value);
  const discount = round2(
    Math.min(subtotal, coupon.type === "PERCENT" ? (subtotal * value) / 100 : value)
  );
  const label = coupon.type === "PERCENT" ? `${value}% off` : `${formatPrice(value)} off`;

  return { ok: true, code, discount, description: coupon.description, label };
}

/** Counts a use once the order is actually paid (called from markOrderPaid). */
export async function recordCouponUse(code: string | null | undefined) {
  if (!code) return;
  await prisma.coupon.updateMany({ where: { code }, data: { usedCount: { increment: 1 } } });
}
