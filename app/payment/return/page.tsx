"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useCart } from "@/context/cart-context";
import NextLink from "next/link";
import { Check } from "lucide-react";
import { formatPrice } from "@/lib/pricing";
import type { Receipt } from "@/lib/receipt";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[10px] font-body font-bold uppercase tracking-[0.18em] text-[#c4a35a] mb-2">{children}</p>
);

/** The on-screen receipt shown after a successful payment. */
function ReceiptCard({ r }: { r: Receipt }) {
  return (
    <div className="bg-white border border-[#e8dfd3] border-t-4 border-t-[#c4a35a] text-left">
      <div className="grid grid-cols-3 divide-x divide-[#e8dfd3] bg-[#faf7f2] border-b border-[#e8dfd3] text-center">
        {[
          ["Order", r.number],
          ["Date", formatDate(r.paidAt ?? r.placedAt)],
          ["Paid with", r.paymentMethod ?? "ModemPay"],
        ].map(([k, v]) => (
          <div key={k} className="px-2 py-3">
            <p className="text-[10px] font-body font-bold uppercase tracking-[0.14em] text-[#8a7a6a]">{k}</p>
            <p className="text-xs sm:text-sm font-body font-semibold text-[#1a120b] mt-1">{v}</p>
          </div>
        ))}
      </div>

      <div className="p-5 sm:p-7">
        <Label>Items</Label>
        <ul className="divide-y divide-[#e8dfd3] border-y border-[#e8dfd3]">
          {r.items.map((i, idx) => (
            <li key={idx} className="flex items-center gap-4 py-3.5">
              <div className="w-14 h-16 shrink-0 bg-[#f5f0eb] overflow-hidden">
                {i.image && <img src={i.image} alt="" className="w-full h-full object-cover" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-header text-[15px] text-[#1a120b] leading-snug">{i.name}</p>
                <p className="font-body text-xs text-[#8a7a6a] mt-0.5">
                  Qty {i.quantity} × {formatPrice(i.unitPrice)}
                </p>
              </div>
              <p className="font-body text-sm font-semibold text-[#1a120b] whitespace-nowrap">{formatPrice(i.lineTotal)}</p>
            </li>
          ))}
        </ul>

        <dl className="mt-4 ml-auto max-w-xs space-y-2 font-body text-sm">
          <div className="flex justify-between"><dt className="text-[#6a5a4a]">Subtotal</dt><dd>{formatPrice(r.subtotal)}</dd></div>
          {r.discount > 0 && (
            <div className="flex justify-between text-[#8a6a2a]">
              <dt>Discount{r.couponCode ? ` (${r.couponCode})` : ""}</dt><dd>−{formatPrice(r.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between"><dt className="text-[#6a5a4a]">{r.shippingLabel}</dt><dd>{r.shipping === 0 ? "Free" : formatPrice(r.shipping)}</dd></div>
          {r.tax > 0 && <div className="flex justify-between"><dt className="text-[#6a5a4a]">Tax</dt><dd>{formatPrice(r.tax)}</dd></div>}
          <div className="flex justify-between items-baseline border-t-2 border-[#1a120b] pt-3 mt-1">
            <dt className="font-header font-bold text-[#1a120b]">Total paid</dt>
            <dd className="font-header font-bold text-[#533a00] text-xl">{formatPrice(r.total)}</dd>
          </div>
        </dl>

        <div className="grid sm:grid-cols-2 gap-6 mt-7 pt-6 border-t border-[#e8dfd3] font-body text-sm text-[#3a2a1a] leading-relaxed">
          <div>
            <Label>{r.delivery.method === "pickup" ? "Collect from" : "Delivering to"}</Label>
            {r.delivery.method !== "pickup" && <p className="font-semibold text-[#1a120b]">{r.customer.name}</p>}
            {r.delivery.lines.map((l) => <p key={l}>{l}</p>)}
            {r.delivery.landmark && <p className="text-[#8a7a6a]">{r.delivery.landmark}</p>}
          </div>
          <div>
            <Label>Receipt sent to</Label>
            <p className="break-words">{r.customer.email}</p>
            {r.customer.phone && <p>+220 {r.customer.phone}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function PaymentReturnContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { items, clearCart } = useCart();
  const [status, setStatus] = useState<"loading" | "pending" | "success" | "failed">("loading");
  const [orderDetails, setOrderDetails] = useState<any>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;

    const verifyPayment = async () => {
      const orderId = searchParams.get("orderId");
      const reference =
        searchParams.get("transaction_id") ||
        searchParams.get("reference") ||
        searchParams.get("intentId");

      if (!orderId && !reference) {
        setStatus("failed");
        return;
      }

      try {
        const query = orderId
          ? `orderId=${encodeURIComponent(orderId)}`
          : `transactionId=${encodeURIComponent(reference!)}`;
        const res = await fetch(`/api/payment/verify?${query}`);
        const data = await res.json();
        if (cancelled) return;

        if (res.ok && data.success) {
          setStatus("success");
          setOrderDetails(data.order);
          setReceipt(data.receipt ?? null);
          clearCart();
        } else if (res.ok && data.pending && attempts < 20) {
          // Wallet approvals can take a moment — keep checking for ~1 minute.
          attempts++;
          setStatus("pending");
          timer = setTimeout(verifyPayment, 3000);
        } else {
          setStatus(data.pending ? "pending" : "failed");
        }
      } catch (error) {
        if (!cancelled) setStatus("failed");
      }
    };

    verifyPayment();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [searchParams, clearCart]);

  if (status === "loading" || status === "pending") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center max-w-sm px-6">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#533a00] mx-auto mb-4"></div>
          <p className="text-[#1a120b] font-body font-semibold mb-1">
            {status === "pending" ? "Waiting for your payment…" : "Verifying your payment…"}
          </p>
          {status === "pending" && (
            <p className="text-[#6a5a4a] font-body text-sm">
              If you haven't yet, approve the payment on your phone. This page updates on its own.
            </p>
          )}
          {status === "pending" && (
            <button
              onClick={() => window.location.reload()}
              className="mt-6 px-6 py-3 border border-[#e8dfd3] text-[#533a00] text-xs uppercase tracking-wider font-semibold hover:bg-[#faf7f2] transition-colors"
            >
              Check again
            </button>
          )}
        </div>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="min-h-screen bg-[#faf7f2] py-12 px-4 sm:px-6 print:min-h-0 print:bg-white print:p-0">
        {/* Print only the receipt: hide the site chrome (announcement, navbar,
            footer) and drop the page margin so the browser doesn't add its own
            URL/date header and footer. */}
        <style>{`
          @media print {
            @page { size: A4; margin: 0; }
            body * { visibility: hidden !important; }
            #print-receipt, #print-receipt * { visibility: visible !important; }
            #print-receipt { position: absolute; inset: 0 auto auto 0; width: 100%; padding: 14mm 16mm; background: #fff; }
            #print-receipt * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            #print-receipt li { break-inside: avoid; }
          }
        `}</style>
        <div id="print-receipt" className="max-w-2xl mx-auto print:max-w-none">
          {/* Brand header, only on paper (the site navbar is hidden when printing). */}
          <div className="hidden print:flex items-center justify-between border-b border-[#e8dfd3] pb-5 mb-6">
            <div className="flex items-center gap-3">
              <img src="/icon-512.png" alt="" className="w-14 h-14" />
              <div>
                <p className="font-header text-xl text-[#1a120b]">Mariéa <em className="text-[#8a6a2a]">Hair Co.</em></p>
                <p className="font-body text-xs text-[#8a7a6a]">info@mariahairco.com</p>
              </div>
            </div>
            <p className="font-header text-2xl text-[#1a120b]">Receipt</p>
          </div>

          <div className="text-center mb-8 print:hidden">
            <div className="w-14 h-14 bg-[#533a00] rounded-full flex items-center justify-center mx-auto mb-5">
              <Check className="w-7 h-7 text-white" strokeWidth={2.5} />
            </div>
            <p className="text-[11px] font-body font-bold uppercase tracking-[0.2em] text-[#c4a35a] mb-2">Payment successful</p>
            <h1 className="text-3xl md:text-4xl font-header text-[#1a120b] mb-3">Thank you for your order</h1>
            <p className="text-[#6a5a4a] font-body">
              {receipt
                ? <>We've emailed your receipt to <strong className="text-[#1a120b]">{receipt.customer.email}</strong> and we're getting your order ready.</>
                : "Your payment has been processed and we're getting your order ready."}
            </p>
          </div>

          {receipt ? (
            <ReceiptCard r={receipt} />
          ) : (
            orderDetails && (
              <div className="bg-white border border-[#e8dfd3] p-5 text-center font-body text-sm text-[#6a5a4a]">
                Total paid: <strong className="text-[#1a120b]">{formatPrice(Number(orderDetails.total))}</strong>
              </div>
            )
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8 print:hidden">
            <NextLink
              href="/shop"
              className="px-8 py-3.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors"
            >
              Continue Shopping
            </NextLink>
            <button
              onClick={() => window.print()}
              className="px-8 py-3.5 border border-[#e8dfd3] bg-white text-[#533a00] text-xs uppercase tracking-wider font-semibold hover:border-[#533a00] transition-colors"
            >
              Print receipt
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="text-center max-w-md mx-auto px-6">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <h1 className="text-2xl font-header text-[#1a120b] mb-4">Payment Failed</h1>
        <p className="text-[#6a5a4a] font-body mb-6">
          There was an issue verifying your payment. Please try again or contact support.
        </p>
        <button
          onClick={() => router.push("/checkout")}
          className="px-8 py-3.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}

export default function PaymentReturnPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#533a00] mx-auto mb-4"></div>
          <p className="text-[#6a5a4a] font-body">Loading...</p>
        </div>
      </div>
    }>
      <PaymentReturnContent />
    </Suspense>
  );
}