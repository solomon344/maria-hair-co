import { prisma } from "@/lib/prisma";
import { AnnouncementStrip, type StripAnnouncement } from "./announcement-strip";

/**
 * Loads live announcements for the strip above the navbar. Scheduled ones are
 * sent too and shown/hidden in the browser by their dates, so a scheduled
 * announcement appears on time without a rebuild. Saving one in the admin
 * rebuilds the pages (see app/api/admin/announcements).
 */
export async function AnnouncementBar() {
  let items: StripAnnouncement[] = [];
  try {
    const rows = await prisma.announcement.findMany({
      where: { active: true, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    items = rows.map((a) => ({
      id: a.id,
      message: a.message,
      linkUrl: a.linkUrl,
      linkLabel: a.linkLabel,
      startsAt: a.startsAt?.toISOString() ?? null,
      endsAt: a.endsAt?.toISOString() ?? null,
    }));
  } catch (error) {
    // Never let the strip take the site down (e.g. database unreachable during a build).
    console.warn("Announcements unavailable:", (error as Error).message);
  }

  return items.length ? <AnnouncementStrip items={items} /> : null;
}
