"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Pencil, X } from "lucide-react";

interface Announcement {
  id: string;
  message: string;
  linkUrl: string | null;
  linkLabel: string | null;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

interface AnnouncementForm {
  id?: string;
  message: string;
  linkUrl: string;
  linkLabel: string;
  active: boolean;
  startsAt: string;
  endsAt: string;
}

const EMPTY: AnnouncementForm = { message: "", linkUrl: "", linkLabel: "", active: true, startsAt: "", endsAt: "" };

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : "");

const input =
  "w-full border border-[#e8dfd3] px-3 py-2.5 text-sm font-body text-[#1a120b] bg-white focus:outline-none focus:border-[#533a00]";
const label = "block text-xs font-body font-semibold text-[#6a5a4a] mb-1.5";

function status(a: Announcement) {
  const now = Date.now();
  if (!a.active) return { text: "Off", cls: "bg-gray-100 text-gray-600" };
  if (a.endsAt && Date.parse(a.endsAt) < now) return { text: "Ended", cls: "bg-red-50 text-red-700" };
  if (a.startsAt && Date.parse(a.startsAt) > now) return { text: "Scheduled", cls: "bg-blue-50 text-blue-700" };
  return { text: "Showing", cls: "bg-green-50 text-green-700" };
}

/** What the strip will look like on the site. */
function Preview({ message, linkUrl, linkLabel }: { message: string; linkUrl: string; linkLabel: string }) {
  return (
    <div className="bg-[#3d2b1f] text-[#faf7f2] px-10 py-2.5 text-center font-body text-[13px] tracking-wide">
      {message || <span className="opacity-60">Your announcement text</span>}
      {linkUrl && (
        <span className="font-semibold text-[#c4a35a] underline underline-offset-2 whitespace-nowrap">
          {" "}
          {linkLabel || "Shop now"} →
        </span>
      )}
    </div>
  );
}

export function AnnouncementsPanel() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<AnnouncementForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/announcements");
    if (res.ok) setItems((await res.json()).announcements);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    const res = await fetch("/api/admin/announcements", {
      method: form.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, startsAt: fromLocalInput(form.startsAt), endsAt: fromLocalInput(form.endsAt) }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(data.error || "Couldn't save the announcement");
    setForm(null);
    load();
  };

  const toggle = async (a: Announcement) => {
    await fetch("/api/admin/announcements", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: a.id, active: !a.active }),
    });
    load();
  };

  const remove = async (a: Announcement) => {
    if (!confirm("Delete this announcement?")) return;
    await fetch(`/api/admin/announcements?id=${a.id}`, { method: "DELETE" });
    load();
  };

  const set = <K extends keyof AnnouncementForm>(k: K, v: AnnouncementForm[K]) =>
    setForm((f) => (f ? { ...f, [k]: v } : f));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-header font-bold text-[#1a120b]">Announcements</h2>
          <p className="text-sm text-[#6a5a4a] font-body mt-1">
            A strip above the navbar on every page. Several live ones take turns.
          </p>
        </div>
        {!form && (
          <button
            onClick={() => {
              setError(null);
              setForm({ ...EMPTY });
            }}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f]"
          >
            <Plus className="w-4 h-4" /> New announcement
          </button>
        )}
      </div>

      {form && (
        <div className="border border-[#e8dfd3] bg-[#faf7f2] p-6 mb-8 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-header font-bold text-[#1a120b]">{form.id ? "Edit announcement" : "New announcement"}</h3>
            <button onClick={() => setForm(null)} aria-label="Close" className="text-[#6a5a4a] hover:text-[#533a00]">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label className={label}>Message ({form.message.length}/160)</label>
            <input
              className={input}
              maxLength={160}
              value={form.message}
              onChange={(e) => set("message", e.target.value)}
              placeholder="e.g. New: Chebe Growth Oil is here — use code GLOW10 for 10% off"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>Link (optional)</label>
              <input
                className={input}
                value={form.linkUrl}
                onChange={(e) => set("linkUrl", e.target.value)}
                placeholder="/shop or /shop/chebe-growth-oil"
              />
            </div>
            <div>
              <label className={label}>Link text</label>
              <input
                className={input}
                value={form.linkLabel}
                onChange={(e) => set("linkLabel", e.target.value)}
                placeholder="Shop now"
                disabled={!form.linkUrl}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>Show from (optional)</label>
              <input className={input} type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
            </div>
            <div>
              <label className={label}>Hide after (optional)</label>
              <input className={input} type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-body text-[#1a120b]">
            <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} />
            Active
          </label>

          <div>
            <p className={label}>Preview</p>
            <Preview message={form.message} linkUrl={form.linkUrl} linkLabel={form.linkLabel} />
          </div>

          {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 p-3">{error}</p>}

          <div className="flex gap-3">
            <button
              onClick={save}
              disabled={saving}
              className="px-6 py-3 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save announcement"}
            </button>
            <button
              onClick={() => setForm(null)}
              className="px-6 py-3 border border-[#e8dfd3] text-[#6a5a4a] text-xs uppercase tracking-wider font-semibold hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-[#6a5a4a]">Loading announcements…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-[#6a5a4a]">No announcements yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((a) => {
            const s = status(a);
            return (
              <div key={a.id} className="border border-[#e8dfd3] p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1.5">
                    <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold ${s.cls}`}>{s.text}</span>
                    {(a.startsAt || a.endsAt) && (
                      <span className="text-xs text-[#8a7a6a] font-body">
                        {a.startsAt && `from ${new Date(a.startsAt).toLocaleString()}`}
                        {a.startsAt && a.endsAt && " · "}
                        {a.endsAt && `until ${new Date(a.endsAt).toLocaleString()}`}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#1a120b] font-body">{a.message}</p>
                  {a.linkUrl && (
                    <p className="text-xs text-[#8a6a2a] font-body mt-1">
                      {a.linkLabel || "Shop now"} → {a.linkUrl}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggle(a)}
                    className="px-3 py-1.5 border border-[#e8dfd3] text-xs font-semibold text-[#6a5a4a] hover:border-[#533a00] hover:text-[#533a00]"
                  >
                    {a.active ? "Turn off" : "Turn on"}
                  </button>
                  <button
                    onClick={() =>
                      setForm({
                        id: a.id,
                        message: a.message,
                        linkUrl: a.linkUrl ?? "",
                        linkLabel: a.linkLabel ?? "",
                        active: a.active,
                        startsAt: toLocalInput(a.startsAt),
                        endsAt: toLocalInput(a.endsAt),
                      })
                    }
                    className="p-2 text-[#6a5a4a] hover:text-[#533a00]"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => remove(a)} className="p-2 text-[#6a5a4a] hover:text-red-600" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
