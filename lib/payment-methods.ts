// Payment methods ModemPay supports in The Gambia (docs: /documentation/payments/overview).
// Wallet ids are ModemPay's direct-charge `network` values
// (/documentation/payment-intents/direct-charge). Safe to import on the client.

export type PaymentMethodId = "wave" | "afrimoney" | "qmoney" | "aps" | "yonna" | "card";

export interface PaymentMethod {
  id: PaymentMethodId;
  label: string;
  type: "wallet" | "card";
  logos: string[];
  /** What the customer does after we start the charge. */
  hint: string;
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: "wave", label: "Wave", type: "wallet", logos: ["/wave.jpg"], hint: "Approve the payment in your Wave app." },
  { id: "afrimoney", label: "Afrimoney", type: "wallet", logos: ["/afrimoney.jpg"], hint: "Approve the payment on your phone." },
  { id: "qmoney", label: "QMoney", type: "wallet", logos: ["/qmoney.jpg"], hint: "You'll get a code by SMS to enter on the next page." },
  { id: "aps", label: "APS", type: "wallet", logos: ["/aps.jpg"], hint: "You'll get a code by SMS to enter on the next page." },
  { id: "yonna", label: "Yonna", type: "wallet", logos: ["/payments/yonna.png"], hint: "You'll get a code by SMS to enter on the next page." },
  { id: "card", label: "Card", type: "card", logos: ["/payments/visa.png", "/payments/mastercard.png"], hint: "Enter your card details on ModemPay's secure page." },
];

export const isPaymentMethodId = (v: unknown): v is PaymentMethodId =>
  PAYMENT_METHODS.some((m) => m.id === v);

/** ModemPay wants the 7- or 9-digit number without the +220 country code. */
export function normalizeGambianNumber(raw: string): string | null {
  let digits = (raw || "").replace(/\D/g, "");
  if (digits.startsWith("00220")) digits = digits.slice(5);
  else if (digits.startsWith("220") && digits.length > 9) digits = digits.slice(3);
  return /^(\d{7}|\d{9})$/.test(digits) ? digits : null;
}

export interface DeliveryInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  method: "delivery" | "pickup";
  zoneId: string;
  area: string;
  address: string;
  landmark: string;
  /** Optional pin from "Use my location" / the map. */
  latitude: number | null;
  longitude: number | null;
}

/** Field-level problems, shared by the checkout form and the order API. */
export function validateDeliveryInfo(info: Partial<DeliveryInfo>) {
  const errors: Partial<Record<keyof DeliveryInfo, string>> = {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  if (!str(info.firstName)) errors.firstName = "Enter your first name";
  if (!str(info.lastName)) errors.lastName = "Enter your last name";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(info.email))) errors.email = "Enter a valid email";
  if (!normalizeGambianNumber(str(info.phone))) errors.phone = "Enter a 7-digit Gambian number";

  if (info.method !== "delivery" && info.method !== "pickup") {
    errors.method = "Choose delivery or pickup";
  } else if (info.method === "delivery") {
    if (!str(info.zoneId) || !str(info.area)) errors.area = "Choose your area";
    if (!str(info.address)) errors.address = "Enter your street, compound or house description";
  }

  const { latitude: lat, longitude: lng } = info;
  if (lat != null || lng != null) {
    // Roughly The Gambia, with a margin.
    const inside = typeof lat === "number" && typeof lng === "number" && lat > 12.8 && lat < 14.2 && lng > -17.2 && lng < -13.4;
    if (!inside) errors.latitude = "That pin is outside The Gambia. Move it or remove it.";
  }

  return errors;
}
