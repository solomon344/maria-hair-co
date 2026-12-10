import NextLink from "next/link";

/** Shared layout for simple text pages (privacy policy, FAQ). */
export function InfoPage({
  eyebrow,
  title,
  intro,
  updated,
  breadcrumb,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: React.ReactNode;
  updated?: string;
  breadcrumb: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-[#e8dfd3]">
        <div className="max-w-7xl mx-auto px-6 md:px-8 py-3">
          <nav className="flex items-center gap-2 text-xs font-body text-[#8a7a6a]">
            <NextLink href="/" className="hover:text-[#533a00] transition-colors">Home</NextLink>
            <span>/</span>
            <span className="text-[#533a00] font-semibold">{breadcrumb}</span>
          </nav>
        </div>
      </div>

      <header className="bg-[#faf7f2] border-b border-[#e8dfd3]">
        <div className="max-w-3xl mx-auto px-6 md:px-8 py-14 md:py-20 text-center">
          <p className="text-[11px] font-body font-bold uppercase tracking-[0.2em] text-[#c4a35a] mb-3">{eyebrow}</p>
          <h1 className="text-4xl md:text-5xl font-header text-[#1a120b]">{title}</h1>
          {intro && <p className="mt-5 text-[#6a5a4a] font-body text-base md:text-lg leading-relaxed">{intro}</p>}
          {updated && <p className="mt-4 text-xs font-body text-[#8a7a6a]">Last updated {updated}</p>}
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 md:px-8 py-12 md:py-16">{children}</div>
    </div>
  );
}

/** A titled block of body text with consistent typography. */
export function InfoSection({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-10 scroll-mt-24">
      <h2 className="text-xl md:text-2xl font-header text-[#1a120b] mb-4">{title}</h2>
      <div className="space-y-4 font-body text-[15px] leading-relaxed text-[#3a2a1a] [&_a]:text-[#8a6a2a] [&_a]:underline [&_a]:underline-offset-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_strong]:text-[#1a120b]">
        {children}
      </div>
    </section>
  );
}
