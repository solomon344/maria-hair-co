"use client";

import "@/app/style.css";
import { CTA } from "@/components/CTA";
import { Reveal, StaggerContainer, StaggerItem } from "@/components/reveal";
import Image from "next/image";
import { Leaf, Sparkles, Recycle, Star } from "lucide-react";

const benefits = [
  {
    icon: Leaf,
    title: "100% Botanical Ingredients",
    description: "Cold-pressed oils, organic extracts, and sustainably harvested botanicals in every formula."
  },
  {
    icon: Sparkles,
    title: "Science-Backed Formulas",
    description: "Developed with trichologists to deliver measurable results for all hair types and textures."
  },
  {
    icon: Recycle,
    title: "Zero-Waste Commitment",
    description: "Refillable packaging, biodegradable materials, and a carbon-neutral supply chain."
  }
];

const bestsellers = [
  {
    name: "Hydrating Shampoo",
    tagline: "Weightless moisture for parched strands",
    image: "/shampoo.jpeg",
    price: "D34.00"
  },
  {
    name: "Repair Mask",
    tagline: "Deep recovery for damaged hair",
    image: "/repair-mask.jpeg",
    price: "D42.00"
  },
  {
    name: "Nourishing Oil",
    tagline: "Daily shine and split-end seal",
    image: "/nourishing.jpeg",
    price: "D28.00"
  },
  {
    name: "Hydrating Conditioner",
    tagline: "Detangles and seals with botanicals",
    image: "/hydrating.jpeg",
    price: "D36.00"
  }
];

const testimonials = [
  {
    name: "Amara K.",
    text: "My 4C hair has never felt this hydrated. After one wash day with the Hydrating Shampoo, my curls were defined and soft without any crunch. This is my forever brand.",
    rating: 5,
    title: "Verified Buyer"
  },
  {
    name: "Jasmine T.",
    text: "The Repair Mask saved my chemically damaged hair. I've tried everything — Olaplex, K18 — nothing compares. My stylist asked what I changed. I told her Mariéa.",
    rating: 5,
    title: "Verified Buyer"
  },
  {
    name: "Elena R.",
    text: "Finally, a brand that takes sustainability seriously without compromising quality. The refill program is seamless and the Nourishing Oil smells like heaven.",
    rating: 5,
    title: "Verified Buyer"
  }
];

export function HomeContent() {
  return (
    <div className="flex flex-col min-h-screen">

      {/* ──────────── HERO ──────────── */}
      {/* Cream split layout: dark text on light for contrast, product photo shown in full colour. */}
      <section className="w-full bg-[#faf7f2] border-b border-[#e8dfd3]">
        <div className="max-w-7xl mx-auto px-6 md:px-8 pt-6 pb-14 md:py-20 lg:py-24 grid grid-cols-1 md:grid-cols-[1fr_1.1fr] items-center gap-10 lg:gap-16">
          <div className="order-2 md:order-1 flex flex-col gap-6 hero-fade">
            <p className="flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-[#8a6a2a] font-body font-semibold">
              <span className="w-8 h-px bg-[#c4a35a]" />
              Botanical Hair Care
            </p>
            <h1 className="font-header text-[#1a120b] text-[2.5rem] leading-[1.1] sm:text-5xl lg:text-6xl">
              Naturally Rooted.
              <span className="block italic text-[#533a00]">Beautifully You.</span>
            </h1>
            <p className="text-[#5a4a3a] font-body text-base md:text-lg leading-relaxed max-w-md">
              Shea butter, herbal mists and growth oils made with natural ingredients to
              nourish, strengthen and grow every curl and coil.
            </p>
            <CTA />
          </div>

          <div className="order-1 md:order-2 relative">
            {/* Gold offset frame behind the photo */}
            <div className="hidden md:block absolute -bottom-4 -right-4 w-full h-full border border-[#c4a35a]" aria-hidden />
            <div className="relative aspect-[4/3] overflow-hidden bg-[#f5f0eb] shadow-[0_20px_60px_-25px_rgba(61,43,31,0.45)]">
              <Image
                src="/banner.jpeg"
                alt="Mariéa Hair Co. shea butter, herbal hair mist, hair growth oil and edge growth oil"
                fill
                priority
                sizes="(min-width: 768px) 55vw, 100vw"
                // object-top crops off the tagline printed along the bottom of the photo
                className="object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ──────────── SHOP BY CATEGORY ──────────── */}
      <section className="px-6 md:px-8 py-16 md:py-20 max-w-7xl mx-auto w-full">
        <Reveal direction="up">
          <div className="flex flex-col gap-3 mb-10">
            <p className="text-sm uppercase tracking-[0.2em] text-[#533a00] font-body font-semibold">The Essentials</p>
            <h2 className="text-3xl md:text-4xl font-header text-[#1a120b]">Shop by Category</h2>
          </div>
        </Reveal>

        <Reveal direction="up" delay={0.15}>
          <div className="h-[40dvh] md:h-[50dvh] w-full grid grid-cols-2 gap-3 md:gap-4">

            <a href="/shop?category=Shampoo" className="h-full overflow-hidden group cursor-pointer relative block">
              <img src="/shampoo.jpeg" alt="Shampoo" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-end p-4 md:p-6">
                <span className="text-white font-header font-bold text-lg md:text-xl tracking-wide">Shampoo</span>
              </div>
            </a>

            <div className="grid grid-cols-1 h-full gap-3 md:gap-4">
              <div className="grid grid-cols-2 gap-3 md:gap-4">
                <a href="/shop?category=Treatments" className="overflow-hidden group cursor-pointer relative block">
                  <img src="/repair-mask.jpeg" alt="Treatments" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-end p-3 md:p-4">
                    <span className="text-white font-header font-bold text-sm md:text-lg">Treatments</span>
                  </div>
                </a>
                <a href="/shop?category=Styling" className="overflow-hidden group cursor-pointer relative block">
                  <img src="/nourishing.jpeg" alt="Styling" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-end p-3 md:p-4">
                    <span className="text-white font-header font-bold text-sm md:text-lg">Styling</span>
                  </div>
                </a>
              </div>

              <a href="/shop?category=Conditioner" className="overflow-hidden group cursor-pointer h-full relative block">
                <img src="/hydrating.jpeg" alt="Conditioner" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-end p-4 md:p-6">
                  <span className="text-white font-header font-bold text-lg md:text-xl">Conditioner</span>
                </div>
              </a>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ──────────── WHY MARIÉA ──────────── */}
      <section className="bg-[#faf7f2] w-full">
        <div className="px-6 md:px-8 py-20 max-w-7xl mx-auto">
          <Reveal direction="up">
            <div className="text-center mb-14">
              <p className="text-sm uppercase tracking-[0.2em] text-[#533a00] font-body font-semibold mb-3">Why Mariéa</p>
              <h2 className="text-3xl md:text-4xl font-header text-[#1a120b]">Rooted in Nature. Proven by Science.</h2>
            </div>
          </Reveal>

          <StaggerContainer>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-14">
              {benefits.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <StaggerItem key={benefit.title}>
                    <div className="text-center flex flex-col items-center gap-4">
                      <div className="w-14 h-14 rounded-full bg-[#e8dfd3] flex items-center justify-center text-[#533a00]">
                        <Icon className="w-6 h-6" />
                      </div>
                      <h3 className="text-xl font-header font-bold text-[#1a120b]">{benefit.title}</h3>
                      <p className="text-[#5a4a3a] font-body leading-relaxed">{benefit.description}</p>
                    </div>
                  </StaggerItem>
                );
              })}
            </div>
          </StaggerContainer>
        </div>
      </section>

      {/* ──────────── BESTSELLERS ──────────── */}
      <section className="px-6 md:px-8 py-20 max-w-7xl mx-auto w-full">
        <Reveal direction="up">
          <div className="flex flex-col gap-3 mb-12">
            <p className="text-sm uppercase tracking-[0.2em] text-[#533a00] font-body font-semibold">The Collection</p>
            <h2 className="text-3xl md:text-4xl font-header text-[#1a120b]">Bestsellers</h2>
          </div>
        </Reveal>

        <StaggerContainer>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {bestsellers.map((product) => (
              <StaggerItem key={product.name}>
                <div className="group cursor-pointer">
                  <div className="aspect-[3/4] overflow-hidden bg-[#f5f0eb] mb-4">
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </div>
                  <h3 className="font-header font-bold text-[#1a120b] text-lg">{product.name}</h3>
                  <p className="text-[#6a5a4a] text-sm font-body mt-1">{product.tagline}</p>
                  <p className="text-[#533a00] font-semibold mt-2">{product.price}</p>
                </div>
              </StaggerItem>
            ))}
          </div>
        </StaggerContainer>
      </section>

      {/* ──────────── BRAND QUOTE ──────────── */}
      <section className="w-full bg-[#3d2b1f]">
        <div className="max-w-4xl mx-auto px-6 md:px-8 py-20 md:py-24 text-center">
          <Reveal direction="up">
            <p className="text-[#c4a35a] text-xs uppercase tracking-[0.3em] font-body font-semibold mb-6">The Mariéa Difference</p>
          </Reveal>
          <Reveal direction="up" delay={0.15}>
            <p className="text-[#faf7f2] text-2xl md:text-4xl font-header italic leading-snug">
              &ldquo;Every strand tells a story. We&rsquo;re here to make yours beautiful.&rdquo;
            </p>
          </Reveal>
        </div>
      </section>

      {/* ──────────── TESTIMONIALS ──────────── */}
      <section className="bg-[#faf7f2] w-full">
        <div className="px-6 md:px-8 py-20 max-w-7xl mx-auto">
          <Reveal direction="up">
            <div className="text-center mb-14">
              <p className="text-sm uppercase tracking-[0.2em] text-[#533a00] font-body font-semibold mb-3">Real Talk</p>
              <h2 className="text-3xl md:text-4xl font-header text-[#1a120b]">Loved by Thousands</h2>
            </div>
          </Reveal>

          <StaggerContainer>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {testimonials.map((t) => (
                <StaggerItem key={t.name}>
                  <div className="bg-white p-8 rounded-sm shadow-sm border border-[#e8dfd3] flex flex-col gap-4">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: t.rating }).map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-[#c4a35a] text-[#c4a35a]" />
                      ))}
                    </div>
                    <p className="text-[#3a2a1a] font-body leading-relaxed italic">&ldquo;{t.text}&rdquo;</p>
                    <div className="mt-auto pt-2">
                      <p className="font-header font-bold text-[#1a120b]">{t.name}</p>
                      <p className="text-[#8a7a6a] text-sm">{t.title}</p>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </div>
          </StaggerContainer>
        </div>
      </section>

      {/* ──────────── NEWSLETTER ──────────── */}
      <section className="w-full bg-gradient-to-br from-[#3d2b1f] to-[#1a120b]">
        <div className="px-6 md:px-8 py-20 max-w-2xl mx-auto text-center">
          <Reveal direction="up">
            <p className="text-[#c4a35a] text-sm uppercase tracking-[0.2em] font-body font-semibold mb-3">Stay Connected</p>
          </Reveal>
          <Reveal direction="up" delay={0.15}>
            <p className="text-white text-3xl md:text-4xl font-header mb-4">Join the Inner Circle</p>
          </Reveal>
          <Reveal direction="up" delay={0.3}>
            <p className="text-[#c4b5a0] font-body mb-8 leading-relaxed">
              Be the first to access new drops, exclusive discounts, and hair care tips from our team of trichologists.
            </p>
          </Reveal>
          <Reveal direction="up" delay={0.45}>
            <div className="flex flex-col sm:flex-row items-stretch gap-3 max-w-lg mx-auto">
              <input
                type="email"
                placeholder="Enter your email"
                className="flex-1 px-5 py-4 bg-white/10 border border-white/20 text-white placeholder:text-[#8a7a6a] font-body focus:outline-none focus:border-[#c4a35a] transition-colors"
              />
              <button className="px-8 py-4 bg-[#c4a35a] text-[#1a120b] font-header font-bold uppercase tracking-wider hover:bg-[#d4b36a] transition-colors">
                Subscribe
              </button>
            </div>
          </Reveal>
        </div>
      </section>

    </div>
  );
}