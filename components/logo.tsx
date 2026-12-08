import Image from "next/image";
import NextLink from "next/link";

/** Brand lockup: the leaf + oil-drop mark from the real logo, plus the wordmark. */
export const Logo = () => {
  return (
    <NextLink href="/" className="group inline-flex items-center gap-2.5" aria-label="Mariéa Hair Co. home">
      <Image
        src="/logo-mark.png"
        alt=""
        width={24}
        height={40}
        priority
        className="h-9 w-auto transition-transform duration-300 group-hover:-translate-y-0.5"
      />
      <span className="font-header text-xl md:text-2xl leading-none tracking-tight text-[#3d2b1f]">
        Mariéa <span className="italic text-[#8a6a2a]">Hair Co.</span>
      </span>
    </NextLink>
  );
};

export const FullLogo = () => <Logo />;
