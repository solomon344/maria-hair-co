import type { Metadata } from "next";
import NextLink from "next/link";
import { InfoPage, InfoSection } from "@/components/info-page";
import { siteConfig } from "@/config/site";

const CONTACT_EMAIL = "info@mariahairco.com";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${siteConfig.name} collects, uses and protects your personal information.`,
  alternates: { canonical: "/privacy" },
  openGraph: { url: "/privacy", title: "Privacy Policy" },
};

// Written to match what the site actually does. If you change how data is
// collected or who processes it, update this page too.
export default function PrivacyPage() {
  return (
    <InfoPage
      eyebrow="Your data"
      title="Privacy Policy"
      breadcrumb="Privacy Policy"
      updated="9 December 2026"
      intro={`This policy explains what personal information ${siteConfig.name} collects when you use our website, why we collect it, and the choices you have.`}
    >
      <InfoSection title="Who we are">
        <p>
          {siteConfig.name} sells natural hair care products online in The Gambia through{" "}
          <NextLink href="/">mariahairco.com</NextLink>. For any privacy question or request, email us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </InfoSection>

      <InfoSection title="What we collect">
        <ul>
          <li>
            <strong>Account details:</strong> your email address, and the name and phone number you add to your
            profile. We don't use passwords; you sign in with a link or code sent to your email.
          </li>
          <li>
            <strong>Order details:</strong> your name, email, phone number and delivery address (street, town, region
            and any landmark notes), the products you buy, any coupon used, and the payment method you chose.
          </li>
          <li>
            <strong>Payment information:</strong> payments are handled by our payment provider, ModemPay. We never see
            or store your card details or wallet PIN. We keep a payment reference and the payment status so we can
            confirm your order.
          </li>
          <li>
            <strong>Shared carts:</strong> when you share your cart, we store the items and your name so the person you
            send it to can see who it's from.
          </li>
          <li>
            <strong>Preferences:</strong> which emails you want from us (order updates, new arrivals, promotions, hair
            care tips), plus your wishlist and saved addresses.
          </li>
        </ul>
      </InfoSection>

      <InfoSection title="How we use it">
        <ul>
          <li>To process your order, take payment and deliver your products.</li>
          <li>To send your receipt and updates about your order.</li>
          <li>To sign you in securely.</li>
          <li>To send newsletters, new-arrival announcements and hair care tips, only if you've opted in.</li>
          <li>To answer your questions and keep our records accurate.</li>
        </ul>
        <p>We do not sell or rent your personal information to anyone.</p>
      </InfoSection>

      <InfoSection title="Who we share it with">
        <p>We share only what's needed with the services that help us run the shop:</p>
        <ul>
          <li><strong>ModemPay</strong>, to process payments (Wave, Afrimoney, QMoney, APS, Yonna and cards).</li>
          <li><strong>Zoho Mail</strong>, to send our emails, including sign-in codes and receipts.</li>
          <li><strong>Vercel</strong>, which hosts our website.</li>
          <li><strong>EdgeStore</strong>, which stores product images.</li>
          <li>Whoever delivers your order, who receives your name, phone number and delivery address.</li>
        </ul>
        <p>We may also disclose information if the law requires it.</p>
      </InfoSection>

      <InfoSection title="Cookies and local storage">
        <p>
          We use one essential cookie to keep you signed in. Your cart and dismissed announcements are saved in your
          browser&apos;s local storage so they&apos;re still there when you come back. We don&apos;t use advertising cookies.
        </p>
      </InfoSection>

      <InfoSection title="How long we keep it">
        <p>
          We keep order records for as long as we need them for accounting and customer service. Shared cart links
          expire after 30 days, and sign-in codes after 15 minutes. You can ask us to delete your account at any time.
        </p>
      </InfoSection>

      <InfoSection title="Your choices">
        <ul>
          <li>
            Change which emails you get in your <NextLink href="/profile">account preferences</NextLink>.
          </li>
          <li>Update your name, phone number and saved addresses in your profile.</li>
          <li>
            Ask for a copy of your information, a correction, or deletion of your account by emailing{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </li>
        </ul>
      </InfoSection>

      <InfoSection title="Security">
        <p>
          The site uses encrypted connections (HTTPS), sign-in links and codes that expire and can only be used once,
          and limits on repeated sign-in attempts. Payments are confirmed directly with ModemPay before an order is
          marked as paid.
        </p>
      </InfoSection>

      <InfoSection title="Changes to this policy">
        <p>
          If we change how we handle your information, we&apos;ll update this page and the date at the top.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
