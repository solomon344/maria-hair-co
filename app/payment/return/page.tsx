"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useCart } from "@/context/cart-context";
import { formatPrice } from "@/lib/pricing";

function PaymentReturnContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { items, clearCart } = useCart();
  const [status, setStatus] = useState<"loading" | "pending" | "success" | "failed">("loading");
  const [orderDetails, setOrderDetails] = useState<any>(null);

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
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center max-w-md mx-auto px-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-header text-[#1a120b] mb-4">Payment Successful!</h1>
          <p className="text-[#6a5a4a] font-body mb-6">
            Thank you for your order. Your payment has been processed successfully.
          </p>
          {orderDetails && (
            <div className="bg-[#faf7f2] border border-[#e8dfd3] p-4 mb-6 text-left">
              <p className="font-body text-sm text-[#6a5a4a] mb-2">Order #{orderDetails.id}</p>
              <p className="font-body text-sm text-[#6a5a4a]">Total: {formatPrice(Number(orderDetails.total))}</p>
            </div>
          )}
          <button
            onClick={() => router.push("/")}
            className="px-8 py-3.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors"
          >
            Continue Shopping
          </button>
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