"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Pencil, X } from "lucide-react";
import { formatPrice } from "@/lib/pricing";

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  type: "PERCENT" | "FIXED";
  value: string | number;
  minSubtotal: string | number | null;
  maxUses: number | null;
  usedCount: number;
  oncePerCustomer: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  active: boolean;
}

interface CouponForm {
  id?: string;
  code: string;
  description: string;
  type: "PERCENT" | "FIXED";
  value: string;
  minSubtotal: string;
  maxUses: string;
  oncePerCustomer: boolean;
  startsAt: string;
  expiresAt: string;
  active: boolean;
}

const EMPTY: CouponForm = {
  code: "",
  description: "",
  type: "PERCENT",
  value: "",
  minSubtotal: "",
  maxUses: "",
  oncePerCustomer: false,
  startsAt: "",
  expiresAt: "",
  active: true,
};

// <input type="datetime-local"> works in local time without a zone.
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : "");

const input =
  "w-full border border-[#e8dfd3] px-3 py-2.5 text-sm font-body text-[#1a120b] bg-white focus:outline-none focus:border-[#533a00]";
const label = "block text-xs font-body font-semibold text-[#6a5a4a] mb-1.5";

function status(c: Coupon) {
  const now = Date.now();
  if (!c.active) return { text: "Off", cls: "bg-gray-100 text-gray-600" };
  if (c.expiresAt && Date.parse(c.expiresAt) < now) return { text: "Expired", cls: "bg-red-50 text-red-700" };
  if (c.maxUses != null && c.usedCount >= c.maxUses) return { text: "Used up", cls: "bg-red-50 text-red-700" };
  if (c.startsAt && Date.parse(c.startsAt) > now) return { text: "Scheduled", cls: "bg-blue-50 text-blue-700" };
  return { text: "Live", cls: "bg-green-50 text-green-700" };
}

export function CouponsPanel() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<CouponForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/coupons");
    if (res.ok) setCoupons((await res.json()).coupons);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const edit = (c: Coupon) =>
    setForm({
      id: c.id,
      code: c.code,
      description: c.description ?? "",
      type: c.type,
      value: String(Number(c.value)),
      minSubtotal: c.minSubtotal == null ? "" : String(Number(c.minSubtotal)),
      maxUses: c.maxUses == null ? "" : String(c.maxUses),
      oncePerCustomer: c.oncePerCustomer,
      startsAt: toLocalInput(c.startsAt),
      expiresAt: toLocalInput(c.expiresAt),
      active: c.active,
    });

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    const res = await fetch("/api/admin/coupons", {
      method: form.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        startsAt: fromLocalInput(form.startsAt),
        expiresAt: fromLocalInput(form.expiresAt),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(data.error || "Couldn't save the coupon");
    setForm(null);
    load();
  };

  const toggle = async (c: Coupon) => {
    await fetch("/api/admin/coupons", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, active: !c.active }),
    });
    load();
  };

  const remove = async (c: Coupon) => {
    if (!confirm(`Delete coupon ${c.code}? Past orders keep their discount.`)) return;
    await fetch(`/api/admin/coupons?id=${c.id}`, { method: "DELETE" });
    load();
  };

  const set = <K extends keyof CouponForm>(k: K, v: CouponForm[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-header font-bold text-[#1a120b]">Coupons</h2>
          <p className="text-sm text-[#6a5a4a] font-body mt-1">Codes customers enter at checkout for a discount.</p>
        </div>
        {!form && (
          <button
            onClick={() => {
              setError(null);
              setForm({ ...EMPTY });
            }}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f]"
          >
            <Plus className="w-4 h-4" /> New coupon
          </button>
        )}
      </div>

      {form && (
        <div className="border border-[#e8dfd3] bg-[#faf7f2] p-6 mb-8 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-header font-bold text-[#1a120b]">{form.id ? `Edit ${form.code}` : "New coupon"}</h3>
            <button onClick={() => setForm(null)} aria-label="Close" className="text-[#6a5a4a] hover:text-[#533a00]">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>Code</label>
              <input
                className={`${input} uppercase tracking-wider`}
                value={form.code}
                onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s+/g, ""))}
                placeholder="e.g. WELCOME10"
              />
            </div>
            <div>
              <label className={label}>Note (shown to the customer)</label>
              <input
                className={input}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="e.g. Welcome discount"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={label}>Discount type</label>
              <select className={input} value={form.type} onChange={(e) => set("type", e.target.value as CouponForm["type"])}>
                <option value="PERCENT">Percentage off</option>
                <option value="FIXED">Fixed amount off (D)</option>
              </select>
            </div>
            <div>
              <label className={label}>{form.type === "PERCENT" ? "Percent off" : "Amount off (D)"}</label>
              <input
                className={input}
                type="number"
                min="0"
                step={form.type === "PERCENT" ? "1" : "0.01"}
                value={form.value}
                onChange={(e) => set("value", e.target.value)}
                placeholder={form.type === "PERCENT" ? "10" : "100"}
              />
            </div>
            <div>
              <label className={label}>Minimum spend (D, optional)</label>
              <input
                className={input}
                type="number"
                min="0"
                step="0.01"
                value={form.minSubtotal}
                onChange={(e) => set("minSubtotal", e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={label}>Total uses allowed (optional)</label>
              <input
                className={input}
                type="number"
                min="1"
                step="1"
                value={form.maxUses}
                onChange={(e) => set("maxUses", e.target.value)}
                placeholder="Unlimited"
              />
            </div>
            <div>
              <label className={label}>Starts (optional)</label>
              <input className={input} type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
            </div>
            <div>
              <label className={label}>Ends (optional)</label>
              <input className={input} type="datetime-local" value={form.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm font-body text-[#1a120b]">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.oncePerCustomer} onChange={(e) => set("oncePerCustomer", e.target.checked)} />
              One use per customer (by email)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} />
              Active
            </label>
          </div>

          {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 p-3">{error}</p>}

          <div className="flex gap-3">
            <button
              onClick={save}
              disabled={saving}
              className="px-6 py-3 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save coupon"}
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
        <p className="text-sm text-[#6a5a4a]">Loading coupons…</p>
      ) : coupons.length === 0 ? (
        <p className="text-sm text-[#6a5a4a]">No coupons yet.</p>
      ) : (
        <div className="space-y-3">
          {coupons.map((c) => {
            const s = status(c);
            const value = Number(c.value);
            return (
              <div key={c.id} className="border border-[#e8dfd3] p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono font-bold text-[#1a120b] tracking-wider">{c.code}</span>
                    <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold ${s.cls}`}>{s.text}</span>
                    <span className="text-sm font-semibold text-[#533a00]">
                      {c.type === "PERCENT" ? `${value}% off` : `${formatPrice(value)} off`}
                    </span>
                  </div>
                  <p className="text-xs text-[#8a7a6a] font-body mt-1.5">
                    {[
                      c.description,
                      c.minSubtotal != null && `min. spend ${formatPrice(Number(c.minSubtotal))}`,
                      `${c.usedCount}${c.maxUses != null ? ` / ${c.maxUses}` : ""} used`,
                      c.oncePerCustomer && "once per customer",
                      c.startsAt && `from ${new Date(c.startsAt).toLocaleDateString()}`,
                      c.expiresAt && `until ${new Date(c.expiresAt).toLocaleDateString()}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggle(c)}
                    className="px-3 py-1.5 border border-[#e8dfd3] text-xs font-semibold text-[#6a5a4a] hover:border-[#533a00] hover:text-[#533a00]"
                  >
                    {c.active ? "Turn off" : "Turn on"}
                  </button>
                  <button onClick={() => edit(c)} className="p-2 text-[#6a5a4a] hover:text-[#533a00]" title="Edit">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => remove(c)} className="p-2 text-[#6a5a4a] hover:text-red-600" title="Delete">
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
