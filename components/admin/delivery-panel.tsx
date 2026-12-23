"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Pencil, X, MapPin, Store, Sparkles } from "lucide-react";
import { formatPrice } from "@/lib/pricing";
import { GAMBIA_REGIONS } from "@/lib/delivery-shared";

interface Zone {
  id: string;
  name: string;
  region: string;
  areas: string[];
  fee: number;
  freeOver: number | null;
  eta: string | null;
  active: boolean;
  sortOrder: number;
}

interface ZoneForm {
  id?: string;
  name: string;
  region: string;
  areas: string;
  fee: string;
  freeOver: string;
  eta: string;
  active: boolean;
  sortOrder: number;
}

interface Settings {
  pickupEnabled: boolean;
  pickupAddress: string;
  pickupHours: string;
  pickupNote: string;
}

const EMPTY: ZoneForm = { name: "", region: "", areas: "", fee: "", freeOver: "", eta: "", active: true, sortOrder: 0 };

const input =
  "w-full border border-[#e8dfd3] px-3 py-2.5 text-sm font-body text-[#1a120b] bg-white focus:outline-none focus:border-[#533a00]";
const label = "block text-xs font-body font-semibold text-[#6a5a4a] mb-1.5";
const btnPrimary =
  "px-5 py-2.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors disabled:opacity-50";
const btnGhost =
  "px-5 py-2.5 border border-[#e8dfd3] text-[#6a5a4a] text-xs uppercase tracking-wider font-semibold hover:bg-[#faf7f2] transition-colors";

export function DeliveryPanel() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [settings, setSettings] = useState<Settings>({ pickupEnabled: false, pickupAddress: "", pickupHours: "", pickupNote: "" });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<ZoneForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settingsMsg, setSettingsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/delivery");
      if (res.ok) {
        const data = await res.json();
        setZones(data.zones);
        const s = data.settings;
        setSettings({
          pickupEnabled: !!s.pickupEnabled,
          pickupAddress: s.pickupAddress ?? "",
          pickupHours: s.pickupHours ?? "",
          pickupNote: s.pickupNote ?? "",
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const call = async (method: string, body?: unknown, query = "") => {
    const res = await fetch(`/api/admin/delivery${query}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Something went wrong");
    return data;
  };

  const saveZone = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      await call(form.id ? "PUT" : "POST", form);
      setForm(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (z: Zone) => {
    if (!z.active && z.fee === 0 && !confirm(`${z.name} has a D0.00 fee, so delivery there will be free. Switch it on anyway?`)) return;
    try {
      await call("PUT", { id: z.id, active: !z.active });
      setZones((prev) => prev.map((p) => (p.id === z.id ? { ...p, active: !z.active } : p)));
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const remove = async (z: Zone) => {
    if (!confirm(`Delete the ${z.name} zone? Customers there won't be able to choose delivery.`)) return;
    try {
      await call("DELETE", undefined, `?id=${encodeURIComponent(z.id)}`);
      setZones((prev) => prev.filter((p) => p.id !== z.id));
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const addSuggested = async () => {
    try {
      const { added } = await call("POST", { action: "suggested" });
      await load();
      if (!added) alert("All the suggested zones are already in your list.");
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const saveSettings = async () => {
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      await call("PUT", { settings });
      setSettingsMsg({ ok: true, text: "Saved" });
    } catch (e) {
      setSettingsMsg({ ok: false, text: (e as Error).message });
    } finally {
      setSavingSettings(false);
    }
  };

  const edit = (z: Zone) =>
    setForm({
      id: z.id,
      name: z.name,
      region: z.region,
      areas: z.areas.join("\n"),
      fee: String(z.fee),
      freeOver: z.freeOver == null ? "" : String(z.freeOver),
      eta: z.eta ?? "",
      active: z.active,
      sortOrder: z.sortOrder,
    });

  const set = (k: keyof ZoneForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => (f ? { ...f, [k]: e.target.value } : f));

  if (loading) return <p className="text-sm text-[#6a5a4a] font-body">Loading delivery settings…</p>;

  const liveCount = zones.filter((z) => z.active).length;

  return (
    <div className="space-y-10">
      {/* ── Zones ── */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <h3 className="font-header font-bold text-lg text-[#1a120b] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#c4a35a]" /> Delivery areas
            </h3>
            <p className="font-body text-sm text-[#6a5a4a] mt-1">
              Each zone has one flat fee. Customers pick their town at checkout and see the fee straight away.
            </p>
          </div>
          {!form && (
            <div className="flex gap-2 shrink-0">
              <button onClick={addSuggested} className={`${btnGhost} inline-flex items-center gap-1.5`} title="Adds Gambia's main areas, switched off, for you to price">
                <Sparkles className="w-3.5 h-3.5" /> Suggested zones
              </button>
              <button onClick={() => { setError(null); setForm({ ...EMPTY, sortOrder: zones.length }); }} className={`${btnPrimary} inline-flex items-center gap-1.5`}>
                <Plus className="w-3.5 h-3.5" /> New zone
              </button>
            </div>
          )}
        </div>

        {liveCount === 0 && !form && (
          <div className="mb-5 p-3 border border-amber-200 bg-amber-50 text-amber-800 font-body text-sm">
            No delivery zones are switched on, so customers can't choose delivery at checkout
            {settings.pickupEnabled ? " (pickup still works)" : ""}. Add zones, set their fees, then switch them on.
          </div>
        )}

        {form && (
          <div className="border border-[#e8dfd3] bg-[#faf7f2] p-5 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-header font-bold text-[#1a120b]">{form.id ? "Edit zone" : "New zone"}</h4>
              <button onClick={() => setForm(null)} className="text-[#8a7a6a] hover:text-[#533a00]" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={label}>Zone name</label>
                <input value={form.name} onChange={set("name")} placeholder="e.g. Kanifing (KMC)" className={input} />
              </div>
              <div>
                <label className={label}>Region</label>
                <select value={form.region} onChange={set("region")} className={input}>
                  <option value="">Choose region</option>
                  {GAMBIA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Towns / areas (one per line)</label>
                <textarea rows={5} value={form.areas} onChange={set("areas")} placeholder={"Serrekunda\nBakau\nKololi"} className={input} />
                <p className="text-xs text-[#8a7a6a] font-body mt-1">These are the choices customers see. Commas work too.</p>
              </div>
              <div>
                <label className={label}>Delivery fee (D)</label>
                <input type="number" min="0" step="0.01" inputMode="decimal" value={form.fee} onChange={set("fee")} placeholder="e.g. 100" className={input} />
              </div>
              <div>
                <label className={label}>Free delivery over (D) <span className="font-normal text-[#c4b5a0]">optional</span></label>
                <input type="number" min="0" step="0.01" inputMode="decimal" value={form.freeOver} onChange={set("freeOver")} placeholder="e.g. 2000" className={input} />
              </div>
              <div>
                <label className={label}>Delivery time <span className="font-normal text-[#c4b5a0]">optional</span></label>
                <input value={form.eta} onChange={set("eta")} placeholder="e.g. Same or next day" className={input} />
              </div>
              <label className="flex items-center gap-2 self-end pb-2.5 font-body text-sm text-[#1a120b]">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="w-4 h-4 accent-[#533a00]" />
                Available at checkout
              </label>
            </div>
            {error && <p className="mt-4 text-sm text-red-600 font-body">{error}</p>}
            <div className="flex gap-2 mt-5">
              <button onClick={saveZone} disabled={saving} className={btnPrimary}>{saving ? "Saving…" : "Save zone"}</button>
              <button onClick={() => setForm(null)} className={btnGhost}>Cancel</button>
            </div>
          </div>
        )}

        {zones.length === 0 ? (
          <div className="border border-dashed border-[#e8dfd3] py-12 text-center font-body text-sm text-[#6a5a4a]">
            No zones yet. Start with <button onClick={addSuggested} className="text-[#533a00] font-semibold underline">the suggested Gambia zones</button> or create your own.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {zones.map((z) => (
              <div key={z.id} className={`border p-5 bg-white ${z.active ? "border-[#e8dfd3]" : "border-dashed border-[#e8dfd3] opacity-75"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-header font-bold text-[#1a120b]">{z.name}</p>
                    <p className="font-body text-xs text-[#8a7a6a]">{z.region}{z.eta ? ` · ${z.eta}` : ""}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-header font-bold text-[#533a00]">{z.fee === 0 ? "Free" : formatPrice(z.fee)}</p>
                    {z.freeOver != null && <p className="font-body text-[11px] text-[#8a6a2a]">Free over {formatPrice(z.freeOver)}</p>}
                  </div>
                </div>
                <p className="font-body text-xs text-[#6a5a4a] mt-3 leading-relaxed line-clamp-3">{z.areas.join(" · ")}</p>
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#f0ebe5]">
                  <button
                    onClick={() => toggle(z)}
                    className={`inline-flex items-center gap-2 text-xs font-body font-semibold ${z.active ? "text-green-700" : "text-[#8a7a6a]"}`}
                    role="switch"
                    aria-checked={z.active}
                  >
                    <span className={`w-8 h-4.5 rounded-full p-0.5 transition-colors ${z.active ? "bg-green-600" : "bg-[#d9cfc2]"}`}>
                      <span className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${z.active ? "translate-x-3.5" : ""}`} />
                    </span>
                    {z.active ? "On" : "Off"}
                  </button>
                  <div className="flex gap-1">
                    <button onClick={() => { setError(null); edit(z); }} className="p-2 text-[#6a5a4a] hover:text-[#533a00]" title="Edit"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => remove(z)} className="p-2 text-[#6a5a4a] hover:text-red-600" title="Delete"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Pickup ── */}
      <section className="border border-[#e8dfd3] p-5 md:p-6 max-w-2xl">
        <h3 className="font-header font-bold text-lg text-[#1a120b] flex items-center gap-2">
          <Store className="w-4 h-4 text-[#c4a35a]" /> Pickup
        </h3>
        <p className="font-body text-sm text-[#6a5a4a] mt-1 mb-5">Let customers collect their order for free.</p>

        <label className="flex items-center gap-2 font-body text-sm text-[#1a120b] mb-4">
          <input
            type="checkbox"
            checked={settings.pickupEnabled}
            onChange={(e) => setSettings({ ...settings, pickupEnabled: e.target.checked })}
            className="w-4 h-4 accent-[#533a00]"
          />
          Offer pickup at checkout
        </label>

        <div className="space-y-4">
          <div>
            <label className={label}>Pickup address</label>
            <textarea rows={2} value={settings.pickupAddress} onChange={(e) => setSettings({ ...settings, pickupAddress: e.target.value })} placeholder="e.g. Shop 4, Kairaba Avenue, Serrekunda" className={input} />
          </div>
          <div>
            <label className={label}>Opening hours <span className="font-normal text-[#c4b5a0]">optional</span></label>
            <input value={settings.pickupHours} onChange={(e) => setSettings({ ...settings, pickupHours: e.target.value })} placeholder="e.g. Mon–Sat, 10am–6pm" className={input} />
          </div>
          <div>
            <label className={label}>Note for customers <span className="font-normal text-[#c4b5a0]">optional</span></label>
            <input value={settings.pickupNote} onChange={(e) => setSettings({ ...settings, pickupNote: e.target.value })} placeholder="e.g. We'll call you when it's ready" className={input} />
          </div>
        </div>

        <div className="flex items-center gap-3 mt-5">
          <button onClick={saveSettings} disabled={savingSettings} className={btnPrimary}>{savingSettings ? "Saving…" : "Save pickup settings"}</button>
          {settingsMsg && <span className={`font-body text-sm ${settingsMsg.ok ? "text-green-700" : "text-red-600"}`}>{settingsMsg.text}</span>}
        </div>
      </section>
    </div>
  );
}
