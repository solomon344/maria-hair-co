"use client";

import { useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";

export interface StripAnnouncement {
  id: string;
  message: string;
  linkUrl: string | null;
  linkLabel: string | null;
  startsAt: string | null;
  endsAt: string | null;
}

const DISMISSED_KEY = "mariea-dismissed-announcements";
const ROTATE_MS = 6000;

export function AnnouncementStrip({ items }: { items: StripAnnouncement[] }) {
  const pathname = usePathname();
  const [now, setNow] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    try {
      setDismissed(JSON.parse(localStorage.getItem(DISMISSED_KEY) || "[]"));
    } catch {
      // ignore
    }
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const visible = useMemo(
    () =>
      items.filter(
        (a) =>
          !dismissed.includes(a.id) &&
          (!a.startsAt || Date.parse(a.startsAt) <= now) &&
          (!a.endsAt || Date.parse(a.endsAt) > now)
      ),
    [items, dismissed, now]
  );

  useEffect(() => {
    if (visible.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % visible.length), ROTATE_MS);
    return () => clearInterval(t);
  }, [visible.length]);

  if (pathname.startsWith("/admin") || visible.length === 0) return null;

  const current = visible[index % visible.length];
  const external = current.linkUrl?.startsWith("http");

  const dismiss = () => {
    const next = Array.from(new Set([...dismissed, ...visible.map((a) => a.id)]));
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative bg-[#3d2b1f] text-[#faf7f2]" role="region" aria-label="Announcements">
      <div className="max-w-6xl mx-auto px-10 py-2.5 text-center font-body text-xs sm:text-[13px] tracking-wide">
        <p key={current.id} className="hero-fade">
          {current.message}
          {current.linkUrl && (
            <>
              {" "}
              <NextLink
                href={current.linkUrl}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="font-semibold text-[#c4a35a] underline underline-offset-2 hover:text-[#e8dfd3] whitespace-nowrap"
              >
                {current.linkLabel || "Shop now"} →
              </NextLink>
            </>
          )}
        </p>
      </div>
      <button
        onClick={dismiss}
        aria-label="Dismiss announcements"
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#e8dfd3]/70 hover:text-white transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
