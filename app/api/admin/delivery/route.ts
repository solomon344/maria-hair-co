import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { GAMBIA_REGIONS, SUGGESTED_ZONES } from "@/lib/delivery-shared";

async function requireAdmin() {
  const session = await auth();
  return !!session?.user?.id && isAdminEmail(session.user.email);
}

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const money = (v: unknown) => {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
};
// The FAQ shows delivery fees, so rebuild it when they change.
const refresh = () => revalidatePath("/faq");

const serialize = (z: { fee: unknown; freeOver: unknown } & Record<string, unknown>) => ({
  ...z,
  fee: Number(z.fee),
  freeOver: z.freeOver == null ? null : Number(z.freeOver),
});

function parseZone(body: any) {
  const name = text(body?.name);
  if (!name) return { error: "Give the zone a name" } as const;
  const region = text(body?.region);
  if (!region || !GAMBIA_REGIONS.includes(region as (typeof GAMBIA_REGIONS)[number])) return { error: "Choose a region" } as const;

  // One area per line or comma-separated; tidy and de-duplicate.
  const raw: string[] = Array.isArray(body?.areas) ? body.areas : String(body?.areas ?? "").split(/[\n,]/);
  const seen = new Set<string>();
  const areas = raw
    .map((a) => String(a).trim().replace(/\s+/g, " "))
    .filter((a) => a && !seen.has(a.toLowerCase()) && seen.add(a.toLowerCase()));
  if (!areas.length) return { error: "Add at least one town or area" } as const;

  const fee = money(body?.fee);
  if (fee == null || Number.isNaN(fee)) return { error: "Enter the delivery fee (0 for free delivery)" } as const;
  const freeOver = money(body?.freeOver);
  if (Number.isNaN(freeOver)) return { error: "The free-delivery amount must be a number" } as const;

  return {
    data: {
      name,
      region,
      areas,
      fee,
      freeOver,
      eta: text(body?.eta),
      active: body?.active !== false,
      sortOrder: Number.isInteger(body?.sortOrder) ? body.sortOrder : 0,
    },
  } as const;
}

export async function GET() {
  if (!(await requireAdmin())) return unauthorized();
  const [zones, settings] = await Promise.all([
    prisma.deliveryZone.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.storeSettings.findUnique({ where: { id: "default" } }),
  ]);
  return NextResponse.json({
    zones: zones.map(serialize),
    settings: settings ?? { pickupEnabled: false, pickupAddress: null, pickupHours: null, pickupNote: null },
  });
}

/**
 * Create a zone, or with { action: "suggested" } add the suggested Gambia zones
 * (switched off, fee 0) so the shop only has to fill in prices.
 */
export async function POST(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const body = await request.json();

  if (body?.action === "suggested") {
    const existing = new Set((await prisma.deliveryZone.findMany({ select: { name: true } })).map((z) => z.name.toLowerCase()));
    const toAdd = SUGGESTED_ZONES.filter((z) => !existing.has(z.name.toLowerCase()));
    await prisma.deliveryZone.createMany({
      data: toAdd.map((z, i) => ({ ...z, fee: 0, active: false, sortOrder: i })),
    });
    return NextResponse.json({ added: toAdd.length }, { status: 201 });
  }

  const parsed = parseZone(body);
  if ("error" in parsed) return bad(parsed.error ?? "Check the zone details");
  const zone = await prisma.deliveryZone.create({ data: parsed.data });
  refresh();
  return NextResponse.json({ zone: serialize(zone) }, { status: 201 });
}

/** Update a zone ({ id, ...fields }), toggle it ({ id, active }), or save pickup settings ({ settings }). */
export async function PUT(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const body = await request.json();

  if (body?.settings) {
    const s = body.settings;
    const pickupEnabled = !!s.pickupEnabled;
    const pickupAddress = text(s.pickupAddress);
    if (pickupEnabled && !pickupAddress) return bad("Add the pickup address so customers know where to collect");
    const data = { pickupEnabled, pickupAddress, pickupHours: text(s.pickupHours), pickupNote: text(s.pickupNote) };
    const settings = await prisma.storeSettings.upsert({ where: { id: "default" }, create: { id: "default", ...data }, update: data });
    refresh();
    return NextResponse.json({ settings });
  }

  const id = text(body?.id);
  if (!id) return bad("Missing zone");

  if (Object.keys(body).length === 2 && typeof body.active === "boolean") {
    const zone = await prisma.deliveryZone.update({ where: { id }, data: { active: body.active } });
    refresh();
    return NextResponse.json({ zone: serialize(zone) });
  }

  const parsed = parseZone(body);
  if ("error" in parsed) return bad(parsed.error ?? "Check the zone details");
  const zone = await prisma.deliveryZone.update({ where: { id }, data: parsed.data });
  refresh();
  return NextResponse.json({ zone: serialize(zone) });
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return bad("Missing zone");
  await prisma.deliveryZone.delete({ where: { id } });
  refresh();
  return NextResponse.json({ ok: true });
}
