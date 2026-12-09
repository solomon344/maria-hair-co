import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  const session = await auth();
  return !!session?.user?.id && isAdminEmail(session.user.email);
}

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const optionalDate = (v: unknown) => (typeof v === "string" && v ? new Date(v) : null);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

// The strip is rendered into every (statically built) page, so rebuild them on change.
const refreshSite = () => revalidatePath("/", "layout");

function parseAnnouncement(body: any) {
  const message = text(body?.message);
  if (!message) return { error: "Write the announcement text" } as const;
  if (message.length > 160) return { error: "Keep it under 160 characters so it fits on one line" } as const;

  const linkUrl = text(body?.linkUrl);
  if (linkUrl && !/^(\/|https?:\/\/)/.test(linkUrl)) {
    return { error: "Links must start with / (a page on this site) or https://" } as const;
  }

  const startsAt = optionalDate(body?.startsAt);
  const endsAt = optionalDate(body?.endsAt);
  if ((startsAt && isNaN(+startsAt)) || (endsAt && isNaN(+endsAt))) return { error: "Check the dates" } as const;
  if (startsAt && endsAt && endsAt <= startsAt) {
    return { error: "The end date must be after the start date" } as const;
  }

  return {
    data: {
      message,
      linkUrl,
      linkLabel: linkUrl ? text(body?.linkLabel) : null,
      startsAt,
      endsAt,
      active: body?.active !== false,
    },
  } as const;
}

export async function GET() {
  if (!(await requireAdmin())) return unauthorized();
  const announcements = await prisma.announcement.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ announcements });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const parsed = parseAnnouncement(await request.json());
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const announcement = await prisma.announcement.create({ data: parsed.data });
  refreshSite();
  return NextResponse.json({ announcement }, { status: 201 });
}

export async function PUT(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const body = await request.json();
  if (typeof body?.id !== "string") return NextResponse.json({ error: "Missing announcement id" }, { status: 400 });

  if (Object.keys(body).length === 2 && typeof body.active === "boolean") {
    const announcement = await prisma.announcement.update({ where: { id: body.id }, data: { active: body.active } });
    refreshSite();
    return NextResponse.json({ announcement });
  }

  const parsed = parseAnnouncement(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const announcement = await prisma.announcement.update({ where: { id: body.id }, data: parsed.data });
  refreshSite();
  return NextResponse.json({ announcement });
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) return unauthorized();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing announcement id" }, { status: 400 });
  await prisma.announcement.delete({ where: { id } }).catch(() => null);
  refreshSite();
  return NextResponse.json({ ok: true });
}
