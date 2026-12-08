import NextLink from "next/link";
import { ArrowRight } from "lucide-react";

export const CTA = () => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
      <NextLink
        href="/shop"
        className="inline-flex items-center justify-center px-8 py-4 bg-[#533a00] text-white text-xs font-body font-semibold uppercase tracking-[0.2em] hover:bg-[#3d2b1f] transition-colors"
      >
        Shop the Range
      </NextLink>
      <NextLink
        href="/haircare"
        className="group inline-flex items-center justify-center sm:justify-start gap-2 py-2 text-sm font-body font-semibold text-[#533a00] hover:text-[#3d2b1f]"
      >
        Hair care guides
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
      </NextLink>
    </div>
  );
};
