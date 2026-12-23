"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Printer, Search, X, Package, MapPin, Store } from "lucide-react";
import { formatPrice } from "@/lib/pricing";
import type { Receipt } from "@/lib/receipt";

export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELED";

const STATUS: Record<OrderStatus, { label: string; customerLabel: string; badge: string }> = {
  PENDING_PAYMENT: { label: "Awaiting payment", customerLabel: "Payment not completed", badge: "bg-[#fff4e0] text-[#8a5a00]" },
  PAID: { label: "Paid · to ship", customerLabel: "Confirmed", badge: "bg-[#faf3e3] text-[#8a6a2a]" },
  SHIPPED: { label: "Shipped", customerLabel: "On its way", badge: "bg-[#e8f0fb] text-[#1d4f91]" },
  DELIVERED: { label: "Delivered", customerLabel: "Delivered", badge: "bg-[#e9f5ec] text-[#1f6b35]" },
  CANCELED: { label: "Cancelled", customerLabel: "Cancelled", badge: "bg-[#fdecec] text-[#9b1c1c]" },
};
const STATUS_ORDER: OrderStatus[] = ["PENDING_PAYMENT", "PAID", "SHIPPED", "DELIVERED", "CANCELED"];

const PERIODS = [
  { key: "all", label: "Any time", days: 0 },
  { key: "7", label: "Last 7 days", days: 7 },
  { key: "30", label: "Last 30 days", days: 30 },
  { key: "90", label: "Last 3 months", days: 90 },
  { key: "365", label: "Last year", days: 365 },
] as const;

const SORTS = [
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
  { key: "highest", label: "Highest total" },
  { key: "lowest", label: "Lowest total" },
] as const;

const PAGE = 15;

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Banjul" });
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Banjul" });

const selectCls =
  "border border-[#e8dfd3] bg-white px-3 py-2.5 font-body text-sm text-[#1a120b] focus:outline-none focus:border-[#533a00]";

interface Props {
  orders: Receipt[];
  loading?: boolean;
  /** Admin view: customer details, status changes and the printable receipt. */
  admin?: boolean;
  onStatusChange?: (id: string, status: OrderStatus) => Promise<void>;
  emptyText?: string;
}

export function OrderList({ orders, loading, admin = false, onStatusChange, emptyText = "No orders yet." }: Props) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["key"]>("all");
  const [sort, setSort] = useState<(typeof SORTS)[number]["key"]>("newest");
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [updating, setUpdating] = useState<string | null>(null);

  const statusLabel = (s: string) => {
    const info = STATUS[s as OrderStatus];
    return info ? (admin ? info.label : info.customerLabel) : s;
  };

  // Counts per status, within the current search and date range.
  const { filtered, counts } = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    const days = PERIODS.find((p) => p.key === period)?.days ?? 0;
    const since = days ? Date.now() - days * 86_400_000 : 0;

    const base = orders.filter((o) => {
      if (since && new Date(o.placedAt).getTime() < since) return false;
      if (!q) return true;
      const haystack = [
        o.number,
        o.id,
        o.couponCode,
        o.delivery.zone,
        o.delivery.method === "pickup" ? "pickup" : "delivery",
        o.paymentMethod,
        ...o.items.map((i) => i.name),
        ...(admin ? [o.customer.name, o.customer.email, o.customer.phone, ...o.delivery.lines] : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const counts = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<OrderStatus, number>;
    for (const o of base) counts[o.status as OrderStatus] = (counts[o.status as OrderStatus] ?? 0) + 1;

    const list = (status === "all" ? base : base.filter((o) => o.status === status)).slice();
    list.sort((a, b) => {
      switch (sort) {
        case "oldest": return a.placedAt.localeCompare(b.placedAt);
        case "highest": return b.total - a.total;
        case "lowest": return a.total - b.total;
        default: return b.placedAt.localeCompare(a.placedAt);
      }
    });
    return { filtered: list, counts: { ...counts, all: base.length } };
  }, [orders, query, status, period, sort, admin]);

  const revenue = useMemo(
    () => filtered.filter((o) => o.paidAt && o.status !== "CANCELED").reduce((s, o) => s + o.total, 0),
    [filtered]
  );

  const filtersActive = query || status !== "all" || period !== "all";
  const resetFilters = () => {
    setQuery("");
    setStatus("all");
    setPeriod("all");
    setShown(PAGE);
  };

  const changeStatus = async (id: string, next: OrderStatus) => {
    if (!onStatusChange) return;
    if (next === "CANCELED" && !confirm("Cancel this order? The customer won't be notified automatically.")) return;
    if ((next === "SHIPPED" || next === "DELIVERED") &&
      !confirm(`Mark as ${STATUS[next].label.toLowerCase()}? The customer will get an email (unless they've turned off order updates).`)) return;
    setUpdating(id);
    try {
      await onStatusChange(id, next);
    } finally {
      setUpdating(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-20 border border-[#e8dfd3] bg-[#faf7f2] animate-pulse" />)}
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="border border-dashed border-[#e8dfd3] py-14 text-center">
        <Package className="w-8 h-8 text-[#c4a35a] mx-auto mb-3" />
        <p className="font-body text-sm text-[#6a5a4a]">{emptyText}</p>
      </div>
    );
  }

  // Status chips: customers only see the statuses they actually have.
  const chips = STATUS_ORDER.filter((s) => admin || counts[s] > 0);

  return (
    <div>
      {/* Filters */}
      <div className="space-y-3 mb-5">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8a7a6a] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
              placeholder={admin ? "Search order no., customer, email, phone or product" : "Search by order number or product"}
              className="w-full border border-[#e8dfd3] bg-white pl-9 pr-9 py-2.5 font-body text-sm text-[#1a120b] focus:outline-none focus:border-[#533a00] placeholder:text-[#b5a590]"
            />
            {query && (
              <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8a7a6a] hover:text-[#533a00]" aria-label="Clear search">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <select value={period} onChange={(e) => { setPeriod(e.target.value as typeof period); setShown(PAGE); }} className={`${selectCls} flex-1 md:flex-none`} aria-label="Date range">
              {PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={`${selectCls} flex-1 md:flex-none`} aria-label="Sort">
              {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {(["all", ...chips] as const).map((s) => {
            const active = status === s;
            return (
              <button
                key={s}
                onClick={() => { setStatus(s); setShown(PAGE); }}
                className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-1.5 border text-xs font-body font-semibold transition-colors ${
                  active ? "bg-[#533a00] border-[#533a00] text-white" : "bg-white border-[#e8dfd3] text-[#6a5a4a] hover:border-[#533a00] hover:text-[#533a00]"
                }`}
              >
                {s === "all" ? "All" : statusLabel(s)}
                <span className={`text-[10px] px-1.5 py-px ${active ? "bg-white/20" : "bg-[#f5f0eb] text-[#8a7a6a]"}`}>
                  {counts[s]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between font-body text-xs text-[#8a7a6a]">
          <span>
            {filtered.length} {filtered.length === 1 ? "order" : "orders"}
            {admin && revenue > 0 && <> · <span className="text-[#533a00] font-semibold">{formatPrice(revenue)}</span> paid</>}
          </span>
          {filtersActive && (
            <button onClick={resetFilters} className="text-[#533a00] font-semibold hover:underline">Clear filters</button>
          )}
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-[#e8dfd3] py-12 text-center font-body text-sm text-[#6a5a4a]">
          No orders match these filters.{" "}
          <button onClick={resetFilters} className="text-[#533a00] font-semibold hover:underline">Clear filters</button>
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.slice(0, shown).map((o) => {
            const isOpen = open === o.id;
            const itemCount = o.items.reduce((s, i) => s + i.quantity, 0);
            return (
              <li key={o.id} className={`border bg-white transition-colors ${isOpen ? "border-[#c4a35a]" : "border-[#e8dfd3] hover:border-[#d4c4ae]"}`}>
                {/* Summary row */}
                <button
                  onClick={() => setOpen(isOpen ? null : o.id)}
                  className="w-full text-left p-4 sm:p-5 flex items-center gap-4"
                  aria-expanded={isOpen}
                >
                  <div className="flex -space-x-3 shrink-0">
                    {o.items.slice(0, 3).map((i, idx) => (
                      <div key={idx} className="w-11 h-12 sm:w-12 sm:h-14 bg-[#f5f0eb] border-2 border-white overflow-hidden">
                        {i.image && <img src={i.image} alt="" className="w-full h-full object-cover" />}
                      </div>
                    ))}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-body font-bold text-sm text-[#1a120b] tracking-wide">{o.number}</span>
                      <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider font-bold ${STATUS[o.status as OrderStatus]?.badge ?? "bg-[#f5f0eb] text-[#6a5a4a]"}`}>
                        {o.delivery.method === "pickup" && o.status === "SHIPPED"
                          ? "Ready for pickup"
                          : o.delivery.method === "pickup" && o.status === "DELIVERED"
                            ? "Collected"
                            : statusLabel(o.status)}
                      </span>
                      {o.delivery.method === "pickup" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] uppercase tracking-wider font-bold bg-[#f5f0eb] text-[#533a00]">
                          <Store className="w-3 h-3" /> Pickup
                        </span>
                      )}
                    </div>
                    <p className="font-body text-xs text-[#8a7a6a] mt-1 truncate">
                      {fmtDate(o.placedAt)}
                      {admin && <> · <span className="text-[#3a2a1a]">{o.customer.name}</span></>}
                      {" · "}{itemCount} {itemCount === 1 ? "item" : "items"}
                    </p>
                    <p className="font-body text-xs text-[#6a5a4a] mt-0.5 truncate">
                      {o.items.map((i) => i.name).join(", ")}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-header font-bold text-[#533a00]">{formatPrice(o.total)}</p>
                    {o.paymentMethod && <p className="font-body text-[11px] text-[#8a7a6a] mt-0.5 hidden sm:block">{o.paymentMethod}</p>}
                  </div>
                  <ChevronDown className={`w-4 h-4 text-[#8a7a6a] shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>

                {/* Details */}
                {isOpen && (
                  <div className="border-t border-[#e8dfd3] p-4 sm:p-5 bg-[#fdfbf8]">
                    <div className="grid lg:grid-cols-[1fr_280px] gap-6">
                      <div>
                        <p className="text-[10px] font-body font-bold uppercase tracking-[0.18em] text-[#c4a35a] mb-2">Items</p>
                        <ul className="divide-y divide-[#e8dfd3] border-y border-[#e8dfd3]">
                          {o.items.map((i, idx) => (
                            <li key={idx} className="flex items-center gap-3 py-3">
                              <div className="w-12 h-14 bg-[#f5f0eb] overflow-hidden shrink-0">
                                {i.image && <img src={i.image} alt="" className="w-full h-full object-cover" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-header text-sm text-[#1a120b]">{i.name}</p>
                                <p className="font-body text-xs text-[#8a7a6a]">Qty {i.quantity} × {formatPrice(i.unitPrice)}</p>
                              </div>
                              <p className="font-body text-sm font-semibold text-[#1a120b]">{formatPrice(i.lineTotal)}</p>
                            </li>
                          ))}
                        </ul>

                        <dl className="mt-3 ml-auto max-w-xs space-y-1.5 font-body text-sm">
                          <div className="flex justify-between"><dt className="text-[#6a5a4a]">Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
                          {o.discount > 0 && (
                            <div className="flex justify-between text-[#8a6a2a]">
                              <dt>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</dt><dd>−{formatPrice(o.discount)}</dd>
                            </div>
                          )}
                          <div className="flex justify-between"><dt className="text-[#6a5a4a]">{o.shippingLabel}</dt><dd>{o.shipping === 0 ? "Free" : formatPrice(o.shipping)}</dd></div>
                          {o.tax > 0 && <div className="flex justify-between"><dt className="text-[#6a5a4a]">Tax</dt><dd>{formatPrice(o.tax)}</dd></div>}
                          <div className="flex justify-between border-t border-[#1a120b] pt-2 font-semibold">
                            <dt className="text-[#1a120b]">Total</dt><dd className="text-[#533a00]">{formatPrice(o.total)}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="space-y-5 font-body text-sm text-[#3a2a1a]">
                        {admin && (
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c4a35a] mb-2">Customer</p>
                            <p className="font-semibold text-[#1a120b]">{o.customer.name}</p>
                            <a href={`mailto:${o.customer.email}`} className="block break-words hover:text-[#533a00]">{o.customer.email}</a>
                            {o.customer.phone && <a href={`tel:+220${o.customer.phone}`} className="block hover:text-[#533a00]">+220 {o.customer.phone}</a>}
                          </div>
                        )}
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c4a35a] mb-2">
                            {o.delivery.method === "pickup" ? "Pickup from" : o.delivery.zone ? `Delivery · ${o.delivery.zone}` : "Delivery"}
                          </p>
                          {!admin && o.delivery.method !== "pickup" && <p className="font-semibold text-[#1a120b]">{o.customer.name}</p>}
                          {o.delivery.lines.length ? o.delivery.lines.map((l) => <p key={l}>{l}</p>) : <p className="text-[#8a7a6a]">No address</p>}
                          {o.delivery.landmark && <p className="text-[#8a7a6a] mt-1">{o.delivery.landmark}</p>}
                          {admin && o.delivery.mapUrl && (
                            <a href={o.delivery.mapUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-2 text-[#533a00] font-semibold hover:underline">
                              <MapPin className="w-3.5 h-3.5" /> Open pin in Google Maps
                            </a>
                          )}
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c4a35a] mb-2">Details</p>
                          <p>Placed {fmtDate(o.placedAt)}, {fmtTime(o.placedAt)}</p>
                          {o.paymentMethod && <p>Paid with {o.paymentMethod}</p>}
                          {admin && <p className="text-[#8a7a6a] text-xs mt-1 break-all">ID {o.id}</p>}
                        </div>

                        {admin && (
                          <div className="space-y-2 pt-1">
                            <label className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[#c4a35a]">Status</label>
                            <select
                              value={o.status}
                              disabled={updating === o.id}
                              onChange={(e) => changeStatus(o.id, e.target.value as OrderStatus)}
                              className={`${selectCls} w-full disabled:opacity-60`}
                            >
                              {STATUS_ORDER.filter((s) =>
                                o.status === "PENDING_PAYMENT"
                                  ? s === "PENDING_PAYMENT" || s === "CANCELED"
                                  : s !== "PENDING_PAYMENT"
                              ).map((s) => (
                                <option key={s} value={s}>
                                  {o.delivery.method === "pickup" && s === "SHIPPED"
                                    ? "Ready for pickup"
                                    : o.delivery.method === "pickup" && s === "DELIVERED"
                                      ? "Collected"
                                      : STATUS[s].label}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => window.open(`/api/admin/orders/${o.id}/print`, "_blank")}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#533a00] text-[#533a00] text-xs uppercase tracking-wider font-semibold hover:bg-[#533a00] hover:text-white transition-colors"
                            >
                              <Printer className="w-4 h-4" /> Print receipt
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > shown && (
        <div className="text-center mt-6">
          <button
            onClick={() => setShown((n) => n + PAGE)}
            className="px-6 py-3 border border-[#e8dfd3] bg-white text-[#533a00] text-xs uppercase tracking-wider font-semibold hover:border-[#533a00] transition-colors"
          >
            Show more ({filtered.length - shown} left)
          </button>
        </div>
      )}
    </div>
  );
}
