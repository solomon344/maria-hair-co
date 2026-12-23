"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { ArrowLeft, Check, Lock, Tag, Truck, Store, MapPin, ChevronDown } from "lucide-react";
import { useCart } from "@/context/cart-context";
import { calculateTotals, formatPrice } from "@/lib/pricing";
import { findZone, zoneFee, type DeliveryOptions } from "@/lib/delivery-shared";
import type { Pin } from "@/components/location-picker";
import {
  PAYMENT_METHODS,
  validateDeliveryInfo,
  type DeliveryInfo,
  type PaymentMethodId,
} from "@/lib/payment-methods";

// The map only loads in the browser, and only if the customer opens it.
const LocationPicker = dynamic(() => import("@/components/location-picker").then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <div className="h-64 border border-[#e8dfd3] bg-[#f5f0eb] animate-pulse" />,
});

type Step = "contact" | "delivery" | "payment";
type FieldErrors = Partial<Record<keyof DeliveryInfo, string>>;

const STEPS: { key: Step; label: string }[] = [
  { key: "contact", label: "Contact" },
  { key: "delivery", label: "Delivery" },
  { key: "payment", label: "Payment" },
];

const CONTACT_FIELDS: (keyof DeliveryInfo)[] = ["firstName", "lastName", "email", "phone"];
const DELIVERY_FIELDS: (keyof DeliveryInfo)[] = ["method", "area", "address", "latitude"];

const inputClass = (error?: string) =>
  `w-full border px-4 py-3 font-body text-sm text-[#1a120b] bg-white focus:outline-none transition-colors placeholder:text-[#c4b5a0] ${
    error ? "border-red-400 focus:border-red-500" : "border-[#e8dfd3] focus:border-[#533a00]"
  }`;

function Field({
  label,
  error,
  optional,
  children,
}: {
  label: string;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-body text-[#6a5a4a] mb-1.5">
        {label}
        {optional && <span className="text-[#c4b5a0]"> (optional)</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600 font-body">{error}</p>}
    </div>
  );
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sharedToken = searchParams.get("shared");
  const wasCancelled = searchParams.get("cancelled") === "1";
  const { data: session } = useSession();
  const { items, subtotal, loadCart, setSharedCart } = useCart();

  const [step, setStep] = useState<Step>("contact");
  const [loadingShared, setLoadingShared] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(
    wasCancelled ? "Payment was cancelled. Your cart is still here — choose a method to try again." : null
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [info, setInfo] = useState<DeliveryInfo>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    method: "delivery",
    zoneId: "",
    area: "",
    address: "",
    landmark: "",
    latitude: null,
    longitude: null,
  });
  const [deliveryOptions, setDeliveryOptions] = useState<DeliveryOptions | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [availableMethods, setAvailableMethods] = useState<PaymentMethodId[]>(
    PAYMENT_METHODS.map((m) => m.id)
  );
  const [method, setMethod] = useState<PaymentMethodId | null>(null);
  const [walletNumber, setWalletNumber] = useState("");
  const [walletTouched, setWalletTouched] = useState(false);
  const hasLoadedShared = useRef(false);
  const hasPrefilled = useRef(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; label: string; description: string | null; discount: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  // Prefill name and email for signed-in customers.
  useEffect(() => {
    if (hasPrefilled.current || !session?.user) return;
    hasPrefilled.current = true;
    const [first = "", ...rest] = (session.user.name || "").trim().split(/\s+/);
    setInfo((prev) => ({
      ...prev,
      firstName: prev.firstName || first,
      lastName: prev.lastName || rest.join(" "),
      email: prev.email || session.user?.email || "",
      phone: prev.phone || (session.user as { phone?: string }).phone || "",
    }));
  }, [session]);

  // Only offer methods switched on for the ModemPay account.
  useEffect(() => {
    fetch("/api/payment/methods")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.methods) && d.methods.length) setAvailableMethods(d.methods);
      })
      .catch(() => {});
  }, []);

  // Delivery areas and fees set in the admin.
  useEffect(() => {
    fetch("/api/delivery/options")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: DeliveryOptions | null) => {
        if (!d) return;
        setDeliveryOptions(d);
        // No delivery areas switched on: pickup is the only choice.
        if (!d.zones.length && d.pickup.enabled) setInfo((prev) => ({ ...prev, method: "pickup" }));
      })
      .catch(() => {});
  }, []);

  // Load shared cart if token present and cart is empty
  useEffect(() => {
    const loadShared = async () => {
      if (!sharedToken || items.length > 0 || hasLoadedShared.current) return;
      hasLoadedShared.current = true;
      setLoadingShared(true);
      setSharedCart(true);
      try {
        const res = await fetch(`/api/cart/share/${sharedToken}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.items) loadCart(data.items);
      } catch {
        // ignore
      } finally {
        setLoadingShared(false);
      }
    };
    loadShared();
  }, [sharedToken, items.length]);

  const cartPayload = items.map((item) => ({ productId: item.id, quantity: item.quantity }));
  const cartKey = JSON.stringify(cartPayload);

  const applyCoupon = async (code: string) => {
    if (!code.trim()) return;
    setApplyingCoupon(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, items: cartPayload, email: info.email || undefined }),
      });
      const data = await res.json();
      if (data.ok) {
        setCoupon({ code: data.code, label: data.label, description: data.description, discount: data.discount });
        setCouponInput("");
      } else {
        setCoupon(null);
        setCouponError(data.error || "That code isn't valid");
      }
    } catch {
      setCouponError("Couldn't check that code. Try again.");
    } finally {
      setApplyingCoupon(false);
    }
  };

  // The discount depends on the cart, so re-check the code when the cart changes.
  const lastCartKey = useRef(cartKey);
  useEffect(() => {
    if (lastCartKey.current === cartKey) return;
    lastCartKey.current = cartKey;
    if (coupon && items.length) applyCoupon(coupon.code);
  }, [cartKey]);

  // Delivery fee for the chosen area (the server works it out again before charging).
  const couponDiscount = Math.min(coupon?.discount ?? 0, subtotal);
  const chosen = deliveryOptions ? findZone(deliveryOptions.zones, info.zoneId, info.area) : null;
  const isPickup = info.method === "pickup";
  const deliveryFee: number | null = isPickup ? 0 : chosen ? zoneFee(chosen.zone, subtotal - couponDiscount) : null;
  const { shipping, total, discount } = calculateTotals(subtotal, couponDiscount, deliveryFee ?? 0);
  const pickup = deliveryOptions?.pickup;
  const zones = deliveryOptions?.zones ?? [];
  const noDeliveryOptions = !!deliveryOptions && !zones.length && !pickup?.enabled;
  const selected = PAYMENT_METHODS.find((m) => m.id === method);
  const methods = PAYMENT_METHODS.filter((m) => availableMethods.includes(m.id));

  const setPin = (pin: Pin | null) => {
    setInfo((prev) => ({ ...prev, latitude: pin?.lat ?? null, longitude: pin?.lng ?? null }));
    if (errors.latitude) setErrors((prev) => ({ ...prev, latitude: undefined }));
  };

  const chooseMethod = (method: DeliveryInfo["method"]) => {
    setInfo((prev) => ({ ...prev, method }));
    setErrors((prev) => ({ ...prev, method: undefined, area: undefined, address: undefined }));
  };

  const update = (field: keyof DeliveryInfo) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const value = e.target.value;
    setInfo((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const checkFields = (fields: (keyof DeliveryInfo)[]) => {
    const all = validateDeliveryInfo(info);
    const found: FieldErrors = {};
    for (const f of fields) if (all[f]) found[f] = all[f];
    setErrors((prev) => ({ ...prev, ...found }));
    return Object.keys(found).length === 0;
  };

  const contactDone = Object.keys(validateDeliveryInfo(info)).every((k) => !CONTACT_FIELDS.includes(k as keyof DeliveryInfo));
  const deliveryDone = contactDone && Object.keys(validateDeliveryInfo(info)).length === 0;
  const canOpen = (s: Step) => s === "contact" || (s === "delivery" && contactDone) || (s === "payment" && deliveryDone);

  const goToDelivery = () => {
    if (!checkFields(CONTACT_FIELDS)) return;
    setStep("delivery");
  };

  const goToPayment = () => {
    if (!checkFields(DELIVERY_FIELDS)) return;
    if (!isPickup && !chosen) {
      setErrors((prev) => ({ ...prev, area: "Choose your area from the list" }));
      return;
    }
    if (!walletTouched) setWalletNumber(info.phone);
    setStep("payment");
  };

  const handlePlaceOrder = async () => {
    if (!selected) {
      setPaymentError("Choose how you'd like to pay.");
      return;
    }
    setPlacingOrder(true);
    setPaymentError(null);
    try {
      const res = await fetch("/api/payment/create-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cartPayload,
          couponCode: coupon?.code,
          customerInfo: info,
          paymentMethod: selected.id,
          walletNumber: selected.type === "wallet" ? walletNumber : undefined,
          sharedToken: sharedToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.paymentLink) {
        if (data.fieldErrors) {
          setErrors(data.fieldErrors);
          const firstBad = Object.keys(data.fieldErrors)[0] as keyof DeliveryInfo;
          setStep(CONTACT_FIELDS.includes(firstBad) ? "contact" : "delivery");
        }
        if (data.couponError) {
          // e.g. used up or expired since it was applied, or already used by this email.
          setCoupon(null);
          setCouponError(data.error);
        }
        setPaymentError(data.error || "We couldn't start the payment. Please try again.");
        setPlacingOrder(false);
        return;
      }
      // ModemPay's page shows the approval / SMS code step, then returns to /payment/return.
      window.location.href = data.paymentLink;
    } catch {
      setPaymentError("Something went wrong. Please check your connection and try again.");
      setPlacingOrder(false);
    }
  };

  const stepIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-6xl mx-auto px-6 md:px-8 py-8">
        <div className="flex items-center gap-3 mb-8">
          <button
            onClick={() => router.push("/shop")}
            className="flex items-center gap-1.5 text-[#6a5a4a] hover:text-[#533a00] transition-colors font-body text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Continue Shopping
          </button>
          <span className="text-[#e8dfd3]">/</span>
          <span className="text-[#533a00] font-body text-sm font-semibold">Checkout</span>
        </div>

        {loadingShared && (
          <div className="mb-6 p-3 text-sm bg-[#faf7f2] border border-[#e8dfd3] text-[#533a00]">
            Loading shared cart...
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
          {/* ─── Left: Checkout Form ─── */}
          <div className="lg:col-span-3">
            {/* Step indicators */}
            <ol className="flex items-center mb-10 border-b border-[#e8dfd3] pb-4">
              {STEPS.map((s, i) => {
                const done = i < stepIndex;
                const active = s.key === step;
                return (
                  <li key={s.key} className="flex items-center">
                    <button
                      onClick={() => canOpen(s.key) && setStep(s.key)}
                      disabled={!canOpen(s.key)}
                      className={`flex items-center gap-2 font-body text-sm transition-colors disabled:cursor-not-allowed ${
                        active ? "text-[#533a00] font-semibold" : done ? "text-[#6a5a4a] hover:text-[#533a00]" : "text-[#c4b5a0]"
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full grid place-items-center text-xs border ${
                          active ? "bg-[#533a00] border-[#533a00] text-white" : done ? "bg-[#c4a35a] border-[#c4a35a] text-white" : "border-[#e8dfd3]"
                        }`}
                      >
                        {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                      </span>
                      {s.label}
                    </button>
                    {i < STEPS.length - 1 && <span className="mx-3 sm:mx-5 w-6 sm:w-10 h-px bg-[#e8dfd3]" />}
                  </li>
                );
              })}
            </ol>

            {/* Step: Contact */}
            {step === "contact" && (
              <div className="space-y-5">
                <h2 className="font-header font-bold text-[#1a120b] text-xl">Contact details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="First name" error={errors.firstName}>
                    <input autoComplete="given-name" value={info.firstName} onChange={update("firstName")} className={inputClass(errors.firstName)} />
                  </Field>
                  <Field label="Last name" error={errors.lastName}>
                    <input autoComplete="family-name" value={info.lastName} onChange={update("lastName")} className={inputClass(errors.lastName)} />
                  </Field>
                </div>
                <Field label="Email" error={errors.email}>
                  <input
                    type="email"
                    autoComplete="email"
                    value={info.email}
                    onChange={update("email")}
                    placeholder="you@example.com"
                    className={inputClass(errors.email)}
                  />
                  {!errors.email && <p className="mt-1 text-xs text-[#8a7a6a] font-body">We'll send your receipt here.</p>}
                </Field>
                <Field label="Phone" error={errors.phone}>
                  <div className="flex">
                    <span className="px-3 grid place-items-center border border-r-0 border-[#e8dfd3] bg-[#faf7f2] text-sm text-[#6a5a4a] font-body">+220</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      value={info.phone}
                      onChange={update("phone")}
                      placeholder="7000000"
                      className={inputClass(errors.phone)}
                    />
                  </div>
                  {!errors.phone && <p className="mt-1 text-xs text-[#8a7a6a] font-body">For delivery updates.</p>}
                </Field>
                <button
                  onClick={goToDelivery}
                  className="w-full sm:w-auto px-8 py-3.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors"
                >
                  Continue to Delivery
                </button>
              </div>
            )}

            {/* Step: Delivery */}
            {step === "delivery" && (
              <div className="space-y-5">
                <h2 className="font-header font-bold text-[#1a120b] text-xl">Delivery</h2>

                {!deliveryOptions && <div className="h-24 border border-[#e8dfd3] bg-[#faf7f2] animate-pulse" />}

                {noDeliveryOptions && (
                  <div className="p-4 border border-amber-200 bg-amber-50 text-amber-800 font-body text-sm">
                    We're not taking online orders for delivery or pickup right now. Please email{" "}
                    <a href="mailto:info@mariahairco.com" className="underline">info@mariahairco.com</a> and we'll help you order.
                  </div>
                )}

                {/* Delivery or pickup */}
                {deliveryOptions && pickup?.enabled && zones.length > 0 && (
                  <div role="radiogroup" aria-label="Delivery method" className="grid grid-cols-2 gap-3">
                    {([
                      { key: "delivery", label: "Delivery", sub: "To your door", icon: Truck },
                      { key: "pickup", label: "Pickup", sub: "Free · collect from us", icon: Store },
                    ] as const).map((o) => {
                      const active = info.method === o.key;
                      return (
                        <button
                          key={o.key}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => chooseMethod(o.key)}
                          className={`relative flex items-center gap-3 p-4 border text-left transition-all ${
                            active ? "border-[#533a00] bg-[#faf7f2] ring-1 ring-[#533a00]" : "border-[#e8dfd3] hover:border-[#c4a35a]"
                          }`}
                        >
                          <o.icon className={`w-5 h-5 shrink-0 ${active ? "text-[#533a00]" : "text-[#8a7a6a]"}`} />
                          <span>
                            <span className="block font-body text-sm font-semibold text-[#1a120b]">{o.label}</span>
                            <span className="block font-body text-xs text-[#8a7a6a]">{o.sub}</span>
                          </span>
                          {active && (
                            <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#533a00] grid place-items-center">
                              <Check className="w-3 h-3 text-white" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors.method && <p className="text-xs text-red-600 font-body">{errors.method}</p>}

                {/* Pickup details */}
                {deliveryOptions && isPickup && pickup?.enabled && (
                  <div className="border border-[#e8dfd3] bg-[#faf7f2] p-5 font-body text-sm text-[#3a2a1a] space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c4a35a] mb-2">Collect from</p>
                    <p className="text-[#1a120b] font-semibold whitespace-pre-line">{pickup.address}</p>
                    {pickup.hours && <p>{pickup.hours}</p>}
                    {pickup.note && <p className="text-[#8a7a6a]">{pickup.note}</p>}
                  </div>
                )}

                {/* Delivery address */}
                {deliveryOptions && !isPickup && zones.length > 0 && (
                  <>
                    <Field label="Area" error={errors.area}>
                      <select
                        value={info.zoneId && info.area ? `${info.zoneId}::${info.area}` : ""}
                        onChange={(e) => {
                          const [zoneId = "", area = ""] = e.target.value.split("::");
                          setInfo((prev) => ({ ...prev, zoneId, area }));
                          setErrors((prev) => ({ ...prev, area: undefined }));
                        }}
                        className={inputClass(errors.area)}
                      >
                        <option value="">Select your town or area</option>
                        {zones.map((z) => (
                          <optgroup key={z.id} label={`${z.name} · ${z.fee === 0 ? "free delivery" : formatPrice(z.fee)}`}>
                            {z.areas.map((a) => (
                              <option key={a} value={`${z.id}::${a}`}>{a}</option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      {chosen && !errors.area && (
                        <p className="mt-1.5 text-xs text-[#6a5a4a] font-body">
                          Delivery to {chosen.area}:{" "}
                          <strong className="text-[#1a120b]">{deliveryFee === 0 ? "Free" : formatPrice(deliveryFee ?? 0)}</strong>
                          {chosen.zone.eta && <> · {chosen.zone.eta}</>}
                          {chosen.zone.freeOver != null && deliveryFee !== 0 && (
                            <> · free on orders over {formatPrice(chosen.zone.freeOver)}</>
                          )}
                        </p>
                      )}
                      {!chosen && !errors.area && (
                        <p className="mt-1.5 text-xs text-[#8a7a6a] font-body">
                          Not listed? Choose the nearest area and add directions below{pickup?.enabled ? ", or pick up from us" : ""}.
                        </p>
                      )}
                    </Field>

                    <Field label="Street, compound or house" error={errors.address}>
                      <input
                        autoComplete="street-address"
                        value={info.address}
                        onChange={update("address")}
                        placeholder="e.g. Kairaba Avenue, the yellow compound after the bakery"
                        className={inputClass(errors.address)}
                      />
                    </Field>
                    <Field label="Landmark or directions" optional>
                      <textarea
                        rows={2}
                        value={info.landmark}
                        onChange={update("landmark")}
                        placeholder="e.g. Opposite the mosque, blue gate"
                        className={inputClass()}
                      />
                    </Field>

                    {/* Optional map pin */}
                    <div className="border border-[#e8dfd3]">
                      <button
                        type="button"
                        onClick={() => setShowMap((v) => !v)}
                        className="w-full flex items-center justify-between gap-3 p-4 text-left"
                        aria-expanded={showMap}
                      >
                        <span className="flex items-center gap-3">
                          <MapPin className={`w-5 h-5 ${info.latitude != null ? "text-[#533a00]" : "text-[#8a7a6a]"}`} />
                          <span>
                            <span className="block font-body text-sm font-semibold text-[#1a120b]">
                              {info.latitude != null ? "Location pinned" : "Pin your location on a map"}
                              <span className="font-normal text-[#c4b5a0]"> (optional)</span>
                            </span>
                            <span className="block font-body text-xs text-[#8a7a6a]">Helps our driver find you faster.</span>
                          </span>
                        </span>
                        <ChevronDown className={`w-4 h-4 text-[#8a7a6a] transition-transform ${showMap ? "rotate-180" : ""}`} />
                      </button>
                      {showMap && (
                        <div className="px-4 pb-4">
                          <LocationPicker
                            value={info.latitude != null && info.longitude != null ? { lat: info.latitude, lng: info.longitude } : null}
                            onChange={setPin}
                          />
                        </div>
                      )}
                      {errors.latitude && <p className="px-4 pb-3 text-xs text-red-600 font-body">{errors.latitude}</p>}
                    </div>
                  </>
                )}

                {deliveryOptions && isPickup && (
                  <Field label="Note for us" optional>
                    <textarea
                      rows={2}
                      value={info.landmark}
                      onChange={update("landmark")}
                      placeholder="e.g. My sister will collect it"
                      className={inputClass()}
                    />
                  </Field>
                )}

                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setStep("contact")}
                    className="px-6 py-3 border border-[#e8dfd3] text-[#6a5a4a] text-xs uppercase tracking-wider font-semibold hover:bg-[#faf7f2] transition-colors"
                  >
                    Back
                  </button>
                  <button
                    onClick={goToPayment}
                    disabled={!deliveryOptions || noDeliveryOptions}
                    className="px-8 py-3.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors disabled:opacity-50"
                  >
                    Continue to Payment
                  </button>
                </div>
              </div>
            )}

            {/* Step: Payment */}
            {step === "payment" && (
              <div className="space-y-6">
                {/* Delivery summary */}
                <div className="border border-[#e8dfd3] divide-y divide-[#e8dfd3] text-sm font-body">
                  <div className="flex gap-4 p-4">
                    <span className="w-20 shrink-0 text-[#8a7a6a]">Contact</span>
                    <span className="flex-1 text-[#1a120b] break-words">
                      {info.firstName} {info.lastName} · {info.email} · +220 {info.phone}
                    </span>
                    <button onClick={() => setStep("contact")} className="text-[#8a6a2a] underline underline-offset-2">Edit</button>
                  </div>
                  <div className="flex gap-4 p-4">
                    <span className="w-20 shrink-0 text-[#8a7a6a]">{isPickup ? "Pickup" : "Deliver to"}</span>
                    <span className="flex-1 text-[#1a120b] break-words">
                      {isPickup ? (
                        <>
                          {pickup?.address}
                          {pickup?.hours && <span className="block text-[#8a7a6a]">{pickup.hours}</span>}
                        </>
                      ) : (
                        <>
                          {info.address}, {info.area}
                          {chosen?.zone.eta && <span className="block text-[#8a7a6a]">{chosen.zone.eta}</span>}
                          {info.latitude != null && <span className="block text-[#8a7a6a]">Map pin added</span>}
                        </>
                      )}
                      {info.landmark && <span className="block text-[#8a7a6a]">{info.landmark}</span>}
                    </span>
                    <button onClick={() => setStep("delivery")} className="text-[#8a6a2a] underline underline-offset-2">Edit</button>
                  </div>
                </div>

                <div>
                  <h2 className="font-header font-bold text-[#1a120b] text-xl mb-1">Payment method</h2>
                  <p className="font-body text-sm text-[#6a5a4a] mb-4">Choose how you'd like to pay.</p>

                  <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {methods.map((m) => {
                      const isSelected = method === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => {
                            setMethod(m.id);
                            setPaymentError(null);
                          }}
                          className={`relative flex flex-col items-center justify-center gap-2.5 p-4 border transition-all ${
                            isSelected
                              ? "border-[#533a00] bg-[#faf7f2] ring-1 ring-[#533a00]"
                              : "border-[#e8dfd3] hover:border-[#c4a35a]"
                          }`}
                        >
                          {isSelected && (
                            <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#533a00] grid place-items-center">
                              <Check className="w-3 h-3 text-white" />
                            </span>
                          )}
                          <span className="flex gap-1.5">
                            {m.logos.map((src) => (
                              <Image
                                key={src}
                                src={src}
                                alt=""
                                width={44}
                                height={44}
                                className="w-11 h-11 rounded-lg border border-[#e8dfd3] object-contain"
                              />
                            ))}
                          </span>
                          <span className="font-body text-sm font-semibold text-[#1a120b]">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selected && (
                  <div className="bg-[#faf7f2] border border-[#e8dfd3] p-5 space-y-3">
                    {selected.type === "wallet" ? (
                      <Field label={`${selected.label} number to charge`}>
                        <div className="flex">
                          <span className="px-3 grid place-items-center border border-r-0 border-[#e8dfd3] bg-white text-sm text-[#6a5a4a] font-body">+220</span>
                          <input
                            type="tel"
                            inputMode="numeric"
                            value={walletNumber}
                            onChange={(e) => {
                              setWalletTouched(true);
                              setWalletNumber(e.target.value);
                            }}
                            placeholder="7000000"
                            className={inputClass()}
                          />
                        </div>
                      </Field>
                    ) : null}
                    <p className="font-body text-sm text-[#6a5a4a]">{selected.hint}</p>
                  </div>
                )}

                {paymentError && (
                  <div className="p-3 text-sm bg-red-50 border border-red-200 text-red-700 font-body">{paymentError}</div>
                )}

                <button
                  onClick={handlePlaceOrder}
                  disabled={placingOrder || !items.length}
                  className="w-full py-4 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {placingOrder
                    ? "Starting payment…"
                    : `Pay ${formatPrice(total)}${selected ? ` with ${selected.label}` : ""}`}
                </button>
                <p className="text-center text-xs text-[#8a7a6a] font-body">
                  Payments are processed securely by ModemPay.
                </p>
              </div>
            )}
          </div>

          {/* ─── Right: Order Summary ─── */}
          <div className="lg:col-span-2">
            <div className="bg-[#faf7f2] border border-[#e8dfd3] p-6 md:p-8 sticky top-28">
              <h2 className="font-header font-bold text-[#1a120b] text-lg mb-6">Order Summary</h2>

              <div className="space-y-4 mb-6 max-h-64 overflow-y-auto">
                {items.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <div className="w-16 h-20 shrink-0 bg-[#f5f0eb] overflow-hidden">
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-header font-bold text-[#1a120b] text-sm">{item.name}</h3>
                        <p className="text-[#8a7a6a] text-xs font-body">Qty: {item.quantity}</p>
                      </div>
                      <p className="font-header font-bold text-[#533a00] text-sm shrink-0">
                        {formatPrice(item.price * item.quantity)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon */}
              <div className="border-t border-[#e8dfd3] pt-5 mb-5">
                {coupon ? (
                  <div className="flex items-start justify-between gap-3 bg-white border border-dashed border-[#c4a35a] px-3 py-2.5">
                    <div className="flex items-start gap-2 min-w-0">
                      <Tag className="w-4 h-4 mt-0.5 text-[#8a6a2a] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-body text-sm font-semibold text-[#1a120b] tracking-wider">{coupon.code}</p>
                        <p className="font-body text-xs text-[#6a5a4a]">
                          {coupon.description ? `${coupon.description} · ` : ""}
                          {coupon.label}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setCoupon(null)}
                      className="text-xs text-[#8a6a2a] underline underline-offset-2 shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      applyCoupon(couponInput);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        setCouponError(null);
                      }}
                      placeholder="Coupon code"
                      aria-label="Coupon code"
                      className="flex-1 min-w-0 border border-[#e8dfd3] bg-white px-3 py-2.5 font-body text-sm uppercase tracking-wider text-[#1a120b] placeholder:normal-case placeholder:tracking-normal placeholder:text-[#c4b5a0] focus:outline-none focus:border-[#533a00]"
                    />
                    <button
                      type="submit"
                      disabled={applyingCoupon || !couponInput.trim() || !items.length}
                      className="px-4 border border-[#533a00] text-[#533a00] text-xs uppercase tracking-wider font-semibold hover:bg-[#533a00] hover:text-white transition-colors disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[#533a00]"
                    >
                      {applyingCoupon ? "…" : "Apply"}
                    </button>
                  </form>
                )}
                {couponError && <p className="mt-1.5 text-xs text-red-600 font-body">{couponError}</p>}
              </div>

              <div className="space-y-3 border-t border-[#e8dfd3] pt-5">
                <div className="flex items-center justify-between">
                  <span className="font-body text-sm text-[#6a5a4a]">Subtotal</span>
                  <span className="font-body text-sm text-[#1a120b]">{formatPrice(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="font-body text-sm text-[#8a6a2a]">Discount ({coupon?.code})</span>
                    <span className="font-body text-sm text-[#8a6a2a]">−{formatPrice(discount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <span className="font-body text-sm text-[#6a5a4a]">
                    {isPickup ? "Pickup" : chosen ? `Delivery (${chosen.zone.name})` : "Delivery"}
                  </span>
                  <span className="font-body text-sm text-[#1a120b] text-right">
                    {deliveryFee == null ? (
                      <span className="text-[#8a7a6a] text-xs">Choose your area</span>
                    ) : shipping === 0 ? (
                      <span className="text-green-600 font-semibold">FREE</span>
                    ) : (
                      formatPrice(shipping)
                    )}
                  </span>
                </div>
                <div className="border-t border-[#e8dfd3] pt-3 flex items-center justify-between">
                  <span className="font-header font-bold text-[#1a120b]">Total</span>
                  <span className="font-header font-bold text-[#533a00] text-xl">{formatPrice(total)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// useSearchParams() needs a Suspense boundary or `next build` fails to prerender this page.
export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#533a00]"></div>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
