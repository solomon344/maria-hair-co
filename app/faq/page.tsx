import type { Metadata } from "next";
import NextLink from "next/link";
import { InfoPage } from "@/components/info-page";
import { JsonLd } from "@/components/json-ld";
import { siteConfig } from "@/config/site";
import { formatPrice } from "@/lib/pricing";
import { getDeliveryOptions } from "@/lib/delivery";
import type { DeliveryOptions } from "@/lib/delivery-shared";

const CONTACT_EMAIL = "info@mariahairco.com";

// Rebuilt when delivery settings change; hourly as a safety net.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "FAQ",
  description: `Answers to common questions about ordering, payment, delivery and accounts at ${siteConfig.name}.`,
  alternates: { canonical: "/faq" },
  openGraph: { url: "/faq", title: "Frequently Asked Questions" },
};

interface Faq {
  q: string;
  /** Plain text for search engines (FAQ structured data). */
  text: string;
  a?: React.ReactNode;
}

// Delivery answers come from the admin's Delivery settings; the page is rebuilt when they change.
function deliveryFaqs(d: DeliveryOptions | null): Faq[] {
  const zones = d?.zones ?? [];
  const pickup = d?.pickup;
  const pickupLine = pickup?.enabled
    ? ` You can also collect your order for free from ${pickup.address}${pickup.hours ? ` (${pickup.hours})` : ""}.`
    : "";

  const where = zones.length
    ? `We deliver to these areas: ${zones.map((z) => z.name).join(", ")}. Choose your town at checkout and add a landmark, or drop a pin on the map, so we can find you.${pickupLine}`
    : `Please email ${CONTACT_EMAIL} to arrange delivery.${pickupLine}`;

  const fees = zones.length
    ? `Delivery is a flat fee for your area: ${zones
        .map((z) => `${z.name} ${z.fee === 0 ? "free" : formatPrice(z.fee)}${z.freeOver != null && z.fee > 0 ? ` (free over ${formatPrice(z.freeOver)})` : ""}`)
        .join("; ")}.${pickup?.enabled ? " Pickup is free." : ""} There's no tax, and you see the full total before you pay.`
    : `The delivery fee is shown at checkout before you pay. There's no tax.${pickup?.enabled ? " Pickup is free." : ""}`;

  const times = zones.filter((z) => z.eta);
  return [
    { q: "Where do you deliver?", text: where },
    { q: "How much is delivery?", text: fees },
    ...(times.length
      ? [{ q: "How long does delivery take?", text: `Usually: ${times.map((z) => `${z.name}, ${z.eta!.charAt(0).toLowerCase()}${z.eta!.slice(1)}`).join("; ")}. We'll call you on the number you gave if the driver needs directions.` }]
      : []),
  ];
}

const buildGroups = (delivery: DeliveryOptions | null): { title: string; items: Faq[] }[] => [
  {
    title: "Ordering",
    items: [
      {
        q: "Do I need an account to order?",
        text: "Yes, sign in with your email to place an order. There's no password: we email you a sign-in link and a 6-digit code. The only exception is paying for a cart someone shared with you, which you can do without an account.",
      },
      {
        q: "Can someone else pay for my cart?",
        text: "Yes. Open your cart and choose Share. You get a link to send to anyone, for example by WhatsApp. They can view your selection and pay for it without signing in. Shared links last 30 days.",
      },
      {
        q: "How do I use a coupon code?",
        text: "Enter the code in the Coupon box in the order summary at checkout and press Apply. The discount comes off your items; the delivery fee is then added. Some codes have a minimum spend, an end date or a limit of one use per customer.",
      },
    ],
  },
  {
    title: "Payment",
    items: [
      {
        q: "How can I pay?",
        text: "Pay with Wave, Afrimoney, QMoney, APS, Yonna or a Visa or Mastercard card. Payments are processed securely by ModemPay.",
      },
      {
        q: "What happens after I choose a mobile wallet?",
        text: "We start the payment on the wallet number you enter. With Wave and Afrimoney you approve it on your phone. With QMoney, APS and Yonna you get a code by SMS and enter it on the payment page. You then come back to our site to see your receipt.",
      },
      {
        q: "My payment failed. What now?",
        text: "Nothing is charged for a failed payment, and your cart stays as it was. Check that your wallet has enough balance, then try again or choose another method.",
      },
      {
        q: "Will I get a receipt?",
        text: "Yes. As soon as your payment is confirmed we email a receipt with your items, total and delivery address. You can also print it from the payment confirmation page.",
      },
    ],
  },
  {
    title: "Delivery",
    items: [
      ...deliveryFaqs(delivery),
    ],
  },
  {
    title: "Your account",
    items: [
      {
        q: "I didn't get my sign-in email.",
        text: "Check your spam or promotions folder, then use Resend code on the sign-in page. Codes expire after 15 minutes and work once.",
      },
      {
        q: "Can I sign in on a device that doesn't have my email?",
        text: "Yes. Request a code on that device, then type the 6-digit code from the email you received on your phone or another device.",
      },
      {
        q: "How do I stop marketing emails?",
        text: "Choose which emails you get under Preferences in your account. Order receipts are always sent.",
      },
    ],
  },
];

const links: Record<string, React.ReactNode> = {
  "How do I stop marketing emails?": (
    <>
      Choose which emails you get under Preferences in your <NextLink href="/profile">account</NextLink>. Order receipts are
      always sent.
    </>
  ),
};

export default async function FaqPage() {
  const delivery = await getDeliveryOptions().catch(() => null);
  const groups = buildGroups(delivery);
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: groups.flatMap((g) =>
      g.items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.text } }))
    ),
  };

  return (
    <InfoPage
      eyebrow="Help"
      title="Frequently Asked Questions"
      breadcrumb="FAQ"
      intro="Everything you need to know about ordering, paying and delivery."
    >
      <JsonLd data={faqJsonLd} />

      {groups.map((g) => (
        <section key={g.title} id={g.title.toLowerCase().replace(/\s+/g, "-")} className="mb-12 scroll-mt-24">
          <h2 className="text-[11px] font-body font-bold uppercase tracking-[0.2em] text-[#c4a35a] mb-4">{g.title}</h2>
          <div className="border-t border-[#e8dfd3]">
            {g.items.map((f) => (
              <details key={f.q} className="group border-b border-[#e8dfd3]">
                <summary className="flex items-center justify-between gap-4 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <span className="font-header text-lg text-[#1a120b]">{f.q}</span>
                  <span
                    aria-hidden
                    className="shrink-0 w-7 h-7 rounded-full border border-[#e8dfd3] grid place-items-center text-[#533a00] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <div className="pb-6 pr-10 font-body text-[15px] leading-relaxed text-[#3a2a1a] [&_a]:text-[#8a6a2a] [&_a]:underline">
                  {links[f.q] ?? f.text}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}

      <div className="bg-[#faf7f2] border border-[#e8dfd3] p-6 md:p-8 text-center">
        <h2 className="font-header text-2xl text-[#1a120b] mb-2">Still have a question?</h2>
        <p className="font-body text-[#6a5a4a] mb-5">We&apos;re happy to help. Include your order number if it&apos;s about an order.</p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-block px-8 py-3.5 bg-[#533a00] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#3d2b1f] transition-colors"
        >
          Email us
        </a>
      </div>
    </InfoPage>
  );
}
