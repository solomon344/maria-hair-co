import { NextResponse } from "next/server";
import { PAYMENT_METHODS, type PaymentMethodId } from "@/lib/payment-methods";

const MATCHERS: [PaymentMethodId, RegExp][] = [
  ["wave", /wave/i],
  ["afrimoney", /afri/i],
  ["qmoney", /q-?money|qcell/i],
  ["aps", /\baps\b/i],
  ["yonna", /yonna/i],
  ["card", /card|visa|master/i],
];

/**
 * Which payment methods to offer at checkout. Asks ModemPay which gateways are
 * switched on for this account (GET /v1/payments/gateways); if that can't be
 * read, offers every method ModemPay supports and lets ModemPay reject any that
 * isn't enabled when the payment is created.
 */
export async function GET() {
  const all = PAYMENT_METHODS.map((m) => m.id);
  const key = process.env.MODEMPAY_SECRET_KEY;
  if (!key) return NextResponse.json({ methods: all, source: "default" });

  try {
    const res = await fetch("https://api.modempay.com/v1/payments/gateways", {
      headers: { Authorization: `Bearer ${key}` },
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    const list: unknown[] = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];

    const text = list
      .filter((g: any) => g && g.active !== false && g.enabled !== false)
      .map((g: any) => [g.tag, g.name, g.gateway, g.group, g.type].filter((v) => typeof v === "string").join(" "))
      .join(" | ");
    const enabled = MATCHERS.filter(([, re]) => re.test(text)).map(([id]) => id);

    return NextResponse.json(
      enabled.length ? { methods: enabled, source: "modempay" } : { methods: all, source: "default" }
    );
  } catch (error) {
    console.warn("Could not read ModemPay gateways:", (error as Error).message);
    return NextResponse.json({ methods: all, source: "default" });
  }
}
