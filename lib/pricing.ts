// Shared by the checkout page (display) and the order API (source of truth),
// so the total the customer sees is the same one the server charges.

/** Prices are in Gambian dalasi, matching what ModemPay charges. */
export const formatPrice = (amount: number) => `D${amount.toFixed(2)}`;

export const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A coupon discount comes off the item subtotal; the delivery fee for the
 * customer's area (worked out in lib/delivery-shared.ts) is then added. No tax.
 */
export function calculateTotals(subtotal: number, discount = 0, shipping = 0) {
  const applied = round2(Math.min(Math.max(discount, 0), subtotal));
  const fee = round2(Math.max(shipping, 0));
  const total = round2(subtotal - applied + fee);
  return { subtotal: round2(subtotal), discount: applied, shipping: fee, total };
}
