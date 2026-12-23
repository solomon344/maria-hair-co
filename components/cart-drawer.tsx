"use client";

import { useState } from "react";
import { useCart } from "@/context/cart-context";
import { X, Minus, Plus, Trash2, ShoppingBag, Copy, Check } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export function CartDrawer() {
  const { items, isOpen, closeCart, subtotal, itemCount, removeItem, updateQuantity, isSharedCart } = useCart();
  const router = useRouter();
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDivElement>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if we're on a shared cart page
  const isSharedCartPage = pathname.startsWith("/cart/share");
  const shouldHideShareButton = isSharedCart || isSharedCartPage;

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    if (isOpen) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, closeCart]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const handleCheckout = () => {
    closeCart();
    router.push("/checkout");
  };

  const handleShare = async () => {
    setError(null);
    setShareUrl(null);
    setCopied(false);
    try {
      const res = await fetch("/api/cart/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        return;
      }
      setShareUrl(data.token ? `${window.location.origin}/cart/share/${data.token}` : data.url);
    } catch {
      setError("Something went wrong. Please try again.");
    }
  };

  const copyToClipboard = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Overlay */}
      <div
        className={`fixed inset-0 bg-black/40 z-40 transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={closeCart}
      />

      {/* Drawer */}
      <div
        ref={drawerRef}
        className={`fixed top-0 right-0 h-full w-full sm:w-[420px] bg-white z-50 flex flex-col transition-transform duration-300 ease-in-out ${
          // Shadow only when open, otherwise it bleeds onto the page's right edge.
          isOpen ? "translate-x-0 shadow-2xl" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#e8dfd3]">
          <div className="flex items-center gap-3">
            <ShoppingBag className="w-5 h-5 text-[#533a00]" />
            <h2 className="font-header font-bold text-[#1a120b] text-lg">Cart ({itemCount})</h2>
          </div>
          <button
            onClick={closeCart}
            className="p-1.5 text-[#6a5a4a] hover:text-[#1a120b] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <ShoppingBag className="w-12 h-12 text-[#e8dfd3] mb-4" />
            <p className="text-[#6a5a4a] font-body text-lg mb-1">Your cart is empty</p>
            <p className="text-[#8a7a6a] font-body text-sm mb-6">
              Looks like you haven't added anything yet.
            </p>
            <button
              onClick={() => { closeCart(); router.push("/shop"); }}
              className="px-6 py-3 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors"
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
              {items.map((item) => (
                <div key={item.id} className="flex gap-4 pb-5 border-b border-[#f0ebe5] last:border-b-0">
                  <div className="w-20 h-24 shrink-0 bg-[#f5f0eb] overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-header font-bold text-[#1a120b] text-sm">{item.name}</h3>
                        <p className="text-[#8a7a6a] text-xs font-body mt-0.5">{item.tagline}</p>
                      </div>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="p-1 text-[#c4b5a0] hover:text-red-500 transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center border border-[#e8dfd3]">
                        <button
                          onClick={() => {
                            if (item.quantity <= 1) {
                              removeItem(item.id);
                            } else {
                              updateQuantity(item.id, item.quantity - 1);
                            }
                          }}
                          className="p-1.5 text-[#6a5a4a] hover:text-[#1a120b] transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-3 text-sm font-body text-[#1a120b] min-w-[24px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="p-1.5 text-[#6a5a4a] hover:text-[#1a120b] transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="font-header font-bold text-[#533a00] text-sm">
                        D{(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="border-t border-[#e8dfd3] px-6 py-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-body text-sm text-[#6a5a4a]">Subtotal</span>
                <span className="font-header font-bold text-[#1a120b] text-lg">
                  D{subtotal.toFixed(2)}
                </span>
              </div>
              <p className="text-[#8a7a6a] text-xs font-body">
                Delivery fee for your area shown at checkout
              </p>
              <button
                onClick={handleCheckout}
                className="w-full py-3.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors"
              >
                Checkout — D{subtotal.toFixed(2)}
              </button>
              {!shouldHideShareButton && (
                <button
                  onClick={handleShare}
                  className="w-full py-3 border border-[#533a00] text-[#533a00] text-xs uppercase tracking-wider font-semibold hover:bg-[#533a00] hover:text-white transition-colors flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4" />
                  Share My Cart
                </button>
              )}
              <button
                onClick={closeCart}
                className="w-full text-center text-[#6a5a4a] text-sm font-body hover:text-[#533a00] transition-colors"
              >
                Continue Shopping
              </button>

              {shareUrl && (
                <div className="p-3 bg-[#faf7f2] border border-[#e8dfd3] flex items-center gap-2">
                  <input
                    readOnly
                    value={shareUrl}
                    className="flex-1 bg-transparent text-xs text-[#1a120b] outline-none"
                  />
                  <button onClick={copyToClipboard} className="text-[#533a00] text-xs font-semibold flex items-center gap-1">
                    {copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
                  </button>
                </div>
              )}
              {error && <p className="text-xs text-red-500 font-body">{error}</p>}
            </div>
          </>
        )}
      </div>
    </>
  );
}