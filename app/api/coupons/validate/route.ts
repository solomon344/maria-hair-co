import { NextResponse } from "next/server";
import { priceCart } from "@/lib/cart-pricing";
import { checkCoupon } from "@/lib/coupons";

/**
 * Checkout's "Apply" button. Prices the cart from the database and returns the
 * discount (checkout adds the delivery fee itself). The order API checks the code again before charging.
 */
export async function POST(request: Request) {
  try {
    const { code, items, email } = await request.json();

    const cart = await priceCart(items);
    if (!cart.ok) return NextResponse.json({ ok: false, error: cart.error }, { status: 400 });

    const coupon = await checkCoupon(code, cart.subtotal, typeof email === "string" ? email : null);
    if (!coupon.ok) return NextResponse.json({ ok: false, error: coupon.error }, { status: 400 });

    return NextResponse.json({
      ok: true,
      code: coupon.code,
      label: coupon.label,
      description: coupon.description,
      subtotal: cart.subtotal,
      discount: coupon.discount,
    });
  } catch (error) {
    console.error("Coupon check error:", error);
    return NextResponse.json({ ok: false, error: "Couldn't check that code. Try again." }, { status: 500 });
  }
}
