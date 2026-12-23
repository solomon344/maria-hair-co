import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateTotals } from "@/lib/pricing";
import { modempay } from "@/lib/modempay";
import { priceCart } from "@/lib/cart-pricing";
import { checkCoupon, normalizeCouponCode } from "@/lib/coupons";
import { resolveDelivery } from "@/lib/delivery";
import {
  PAYMENT_METHODS,
  isPaymentMethodId,
  normalizeGambianNumber,
  validateDeliveryInfo,
  type DeliveryInfo,
} from "@/lib/payment-methods";

/**
 * The ModemPay SDK puts the raw API response in `error.message`, e.g.
 * `{ "statusCode": 400, "message": "Insufficient balance…" }`. Pull out the
 * human-readable part so customers never see JSON.
 */
function modemPayErrorMessage(error: unknown): string | null {
  const raw = (error as { message?: unknown })?.message;
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    const msg = Array.isArray(parsed?.message) ? parsed.message.join(". ") : parsed?.message ?? parsed?.error;
    return typeof msg === "string" && msg.trim() ? msg.trim() : null;
  } catch {
    // Plain-text message; skip anything that still looks like code or JSON.
    return /^[\[{]/.test(raw.trim()) ? null : raw.trim();
  }
}

/**
 * Creates a PENDING order and a ModemPay payment for it, then returns the
 * ModemPay `paymentLink` the browser must redirect to.
 *
 * - Wallets (Wave, Afrimoney, QMoney, APS, Yonna) use ModemPay's direct charge:
 *   we pass `network` + `account_number`, so the charge starts immediately and
 *   the customer only approves it (or enters an SMS code) on ModemPay's page.
 * - Card sends the customer to ModemPay's page limited to cards.
 *
 * ModemPay then redirects to /payment/return?orderId=…, which verifies the
 * payment server-side; the webhook is the backup if the customer never returns.
 *
 * Prices and the total are always recalculated from the database. Signed-in
 * customers can always check out; without an account, only when paying for a
 * valid shared-cart link (the order is attached to the sharer's account).
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    const body = await request.json();
    const {
      items,
      customerInfo,
      sharedToken,
      paymentMethod,
      walletNumber,
      couponCode: rawCouponCode,
    } = body ?? {};

    let userId: string | null = session?.user?.id ?? null;

    if (!userId) {
      const shared =
        typeof sharedToken === "string"
          ? await prisma.sharedCart.findUnique({ where: { token: sharedToken } })
          : null;

      if (!shared || shared.expiresAt < new Date()) {
        return NextResponse.json({ error: "Please sign in to place an order" }, { status: 401 });
      }

      if (shared.userEmail) {
        const sharer = await prisma.user.findUnique({
          where: { email: shared.userEmail },
          select: { id: true },
        });
        userId = sharer?.id ?? null;
      }
    }

    const info = (customerInfo ?? {}) as Partial<DeliveryInfo>;
    const fieldErrors = validateDeliveryInfo(info);
    if (Object.keys(fieldErrors).length) {
      return NextResponse.json(
        { error: "Please check your details", fieldErrors },
        { status: 400 }
      );
    }

    if (!isPaymentMethodId(paymentMethod)) {
      return NextResponse.json({ error: "Choose a payment method" }, { status: 400 });
    }
    const method = PAYMENT_METHODS.find((m) => m.id === paymentMethod)!;

    let accountNumber: string | undefined;
    if (method.type === "wallet") {
      accountNumber = normalizeGambianNumber(String(walletNumber ?? "")) ?? undefined;
      if (!accountNumber) {
        return NextResponse.json(
          { error: `Enter the ${method.label} number to charge (7 digits)` },
          { status: 400 }
        );
      }
    }

    const cart = await priceCart(items);
    if (!cart.ok) return NextResponse.json({ error: cart.error }, { status: 400 });
    const { products, quantities, subtotal } = cart;

    const name = `${info.firstName!.trim()} ${info.lastName!.trim()}`;
    const email = info.email!.trim().toLowerCase();
    const phone = normalizeGambianNumber(info.phone!)!;

    // Re-check the coupon here: the discount is only ever decided on the server.
    let couponCode: string | null = null;
    let discount = 0;
    if (normalizeCouponCode(rawCouponCode)) {
      const coupon = await checkCoupon(rawCouponCode, subtotal, email);
      if (!coupon.ok) {
        return NextResponse.json({ error: coupon.error, couponError: true }, { status: 400 });
      }
      couponCode = coupon.code;
      discount = coupon.discount;
    }

    // Delivery fee for the customer's area (or free pickup), decided here.
    const delivery = await resolveDelivery(info, subtotal - Math.min(discount, subtotal));
    if (!delivery.ok) {
      return NextResponse.json(
        { error: delivery.error, fieldErrors: { [delivery.field]: delivery.error } },
        { status: 400 }
      );
    }

    const totals = calculateTotals(subtotal, discount, delivery.fee);
    const { total } = totals;
    if (total < 10) {
      return NextResponse.json(
        { error: "The order total must be at least D10.00 to pay online." },
        { status: 400 }
      );
    }

    const order = await prisma.order.create({
      data: {
        userId,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        address:
          delivery.method === "pickup"
            ? { pickup: true, pickupAddress: delivery.pickupAddress, landmark: info.landmark?.trim() || null, paymentMethod: method.id }
            : {
                address: info.address!.trim(),
                town: delivery.area,
                region: delivery.zone.region,
                zone: delivery.zone.name,
                zoneId: delivery.zone.id,
                landmark: info.landmark?.trim() || null,
                paymentMethod: method.id,
              },
        deliveryMethod: delivery.method === "pickup" ? "PICKUP" : "DELIVERY",
        shipping: totals.shipping,
        latitude: delivery.method === "delivery" ? info.latitude ?? null : null,
        longitude: delivery.method === "delivery" ? info.longitude ?? null : null,
        total,
        discount: totals.discount,
        couponCode,
        status: "PENDING_PAYMENT",
        items: {
          create: products.map((p) => ({
            productId: p.id,
            name: p.name,
            price: p.price,
            quantity: quantities.get(p.id)!,
            image: p.image,
          })),
        },
      },
    });

    const origin = new URL(request.url).origin;
    const cancelParams = new URLSearchParams({ cancelled: "1" });
    if (typeof sharedToken === "string") cancelParams.set("shared", sharedToken);

    try {
      const intent = await modempay.paymentIntents.create({
        amount: total,
        currency: "GMD",
        title: "Mariéa Hair Co. order",
        description: `Order ${order.id} · ${products.length} item(s)`,
        customer_name: name,
        // No customer_email: ModemPay emails its own receipt to that address, and
        // we send our branded receipt instead (lib/order-emails.ts).
        customer_phone: phone,
        metadata: { orderId: order.id },
        return_url: `${origin}/payment/return?orderId=${order.id}`,
        cancel_url: `${origin}/checkout?${cancelParams}`,
        ...(method.type === "wallet"
          ? { network: method.id, account_number: accountNumber }
          : { payment_methods: ["card"] }),
      });

      const data = intent.data as typeof intent.data & { payment_intent_id?: string };
      const intentId = data.payment_intent_id || data.id;

      await prisma.order.update({ where: { id: order.id }, data: { paymentRef: intentId } });

      return NextResponse.json({
        success: true,
        orderId: order.id,
        amount: total,
        paymentLink: data.payment_link,
      });
    } catch (error) {
      // Don't leave an order behind that can never be paid.
      await prisma.order.update({ where: { id: order.id }, data: { status: "CANCELED" } });
      console.error("ModemPay payment creation failed:", error);
      const reason = modemPayErrorMessage(error);
      return NextResponse.json(
        {
          error: `We couldn't start the ${method.label} payment. ${
            reason ? `${reason.replace(/\.?$/, ".")} ` : ""
          }Please try again or choose another method.`,
        },
        { status: 502 }
      );
    }
  } catch (error) {
    console.error("Order creation error:", error);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
