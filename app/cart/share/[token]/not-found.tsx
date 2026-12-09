import Link from "next/link";

// Shown when a shared-cart link is unknown or older than 30 days.
export default function SharedCartNotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-white px-6">
      <div className="text-center max-w-md">
        <h1 className="text-3xl font-header text-[#1a120b] mb-3">This cart link has expired</h1>
        <p className="text-[#6a5a4a] font-body mb-8">
          Shared carts last 30 days. Ask for a fresh link, or browse the range and pick your favourites.
        </p>
        <Link
          href="/shop"
          className="inline-block px-8 py-3.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors"
        >
          Shop the Range
        </Link>
      </div>
    </div>
  );
}
