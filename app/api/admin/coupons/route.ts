import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { normalizeCouponCode } from "@/lib/coupons";

async function requireAdmin() {
  const session = await auth();
  return !!session?.user?.id && isAdminEmail(session.user.email);
}

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

const optionalDate = (v: unknown) => (typeof v === "string" && v ? new Date(v) : null);
const optionalNumber = (v: unknown) => (v === "" || v == null ? null : Number(v));

/** Turns the admin form into coupon data, or an error message. */
function parseCoupon(body: any) {
  const code = normalizeCouponCode(body?.code);
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    return { error: "Code must be 3–30 letters, numbers, - or _" } as const;
  }
  const type = body?.type === "FIXED" ? "FIXED" : "PERCENT";
  const value = Number(body?.value);
  if (!Number.isFinite(value) || value <= 0) return { error: "Enter a discount above 0" } as const;
  if (type === "PERCENT" && value > 100) return { error: "A percentage can't be more than 100" } as const;

  const minSubtotal = optionalNumber(body?.minSubtotal);
  const maxUses = optionalNumber(body?.maxUses);
  if (minSubtotal != null && (!Number.isFinite(minSubtotal) || minSubtotal < 0)) {
    return { error: "Minimum spend must be 0 or more" } as const;
  }
  if (maxUses != null && (!Number.isInteger(maxUses) || maxUses < 1)) {
    return { error: "Usage limit must be a whole number of at least 1" } as const;
  }

  const startsAt = optionalDate(body?.startsAt);
  const expiresAt = optionalDate(body?.expiresAt);
  if ((startsAt && isNaN(+startsAt)) || (expiresAt && isNaN(+expiresAt))) {
    return { error: "Check the dates" } as const;
  }
  if (startsAt && expiresAt && expiresAt <= startsAt) {
    return { error: "The end date must be after the start date" } as const;
  }

  return {
    data: {
      code,
      description: typeof body?.description === "string" && body.description.trim() ? body.description.trim() : null,
      type,
      value,
      minSubtotal,
      maxUses,
      oncePerCustomer: !!body?.oncePerCustomer,
      startsAt,
      expiresAt,
      active: body?.active !== false,
    },
  } as const;
}

const duplicate = (error: unknown) => (error as { code?: string })?.code === "P2002";

export async function GET() {
  if (!(await requireAdmin())) return unauthorized();
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ coupons });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const parsed = parseCoupon(await request.json());
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const coupon = await prisma.coupon.create({ data: parsed.data });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (error) {
    if (duplicate(error)) return NextResponse.json({ error: "That code already exists" }, { status: 409 });
    console.error("Create coupon error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const body = await request.json();
  if (typeof body?.id !== "string") return NextResponse.json({ error: "Missing coupon id" }, { status: 400 });

  // Quick on/off toggle from the list.
  if (Object.keys(body).length === 2 && typeof body.active === "boolean") {
    const coupon = await prisma.coupon.update({ where: { id: body.id }, data: { active: body.active } });
    return NextResponse.json({ coupon });
  }

  const parsed = parseCoupon(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const coupon = await prisma.coupon.update({ where: { id: body.id }, data: parsed.data });
    return NextResponse.json({ coupon });
  } catch (error) {
    if (duplicate(error)) return NextResponse.json({ error: "That code already exists" }, { status: 409 });
    console.error("Update coupon error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing coupon id" }, { status: 400 });
  // Past orders keep the code as text, so deleting a coupon doesn't touch them.
  await prisma.coupon.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
