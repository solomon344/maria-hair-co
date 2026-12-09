// Shared by the checkout page (display) and the order API (source of truth),
// so the total the customer sees is the same one the server charges.

export const FREE_SHIPPING_THRESHOLD = 50;
export const SHIPPING_FEE = 5.99;
export const TAX_RATE = 0.08;

/** Prices are in Gambian dalasi, matching what ModemPay charges. */
export const formatPrice = (amount: number) => `D${amount.toFixed(2)}`;

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A coupon discount comes off the item subtotal first; free shipping and tax
 * are then based on what the customer actually pays for the items.
 */
export function calculateTotals(subtotal: number, discount = 0) {
  const applied = round2(Math.min(Math.max(discount, 0), subtotal));
  const discounted = subtotal - applied;
  const shipping = subtotal === 0 || discounted >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const tax = round2(discounted * TAX_RATE);
  const total = round2(discounted + shipping + tax);

  return { subtotal: round2(subtotal), discount: applied, shipping, tax, total };
}
