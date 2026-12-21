import { siteConfig } from "@/config/site";
import { formatPrice } from "@/lib/pricing";
import type { Receipt } from "@/lib/receipt";
import { c, emailBaseUrl, emailButton, emailLayout, escapeHtml } from "./layout";
import { itemRow } from "./receipt";

const sans = "font-family:Arial,Helvetica,sans-serif;";
const serif = "font-family:Georgia,'Times New Roman',serif;";

export type StatusEmailKind = "SHIPPED" | "DELIVERED";

const COPY: Record<StatusEmailKind, {
  subject: (n: string) => string;
  eyebrow: string;
  heading: string;
  intro: (first: string) => string;
  preheader: (n: string) => string;
}> = {
  SHIPPED: {
    subject: (n) => `Your order ${n} is on its way`,
    eyebrow: "Shipped",
    heading: "Your order is on its way",
    intro: (first) =>
      `Hi ${first}, good news: your order has left us and is heading to you. We'll call the number on your order if the driver needs directions.`,
    preheader: (n) => `Order ${n} has been sent out for delivery.`,
  },
  DELIVERED: {
    subject: (n) => `Your order ${n} has been delivered`,
    eyebrow: "Delivered",
    heading: "Your order has arrived",
    intro: (first) =>
      `Hi ${first}, your order has been delivered. We hope you love it. If anything isn't right, just reply to this email and we'll sort it out.`,
    preheader: (n) => `Order ${n} has been delivered. Enjoy!`,
  },
};

/** Progress tracker: Confirmed → Shipped → Delivered. */
function tracker(kind: StatusEmailKind) {
  const reached = kind === "DELIVERED" ? 3 : 2;
  const steps = ["Confirmed", "Shipped", "Delivered"];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    ${steps
      .map((label, i) => {
        const done = i < reached;
        return `<td align="center" width="33%" style="padding:0 4px;">
        <div style="height:4px;background-color:${done ? c.gold : c.line};font-size:0;line-height:0;">&nbsp;</div>
        <div style="${sans}font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;padding-top:8px;color:${done ? c.brown : c.muted};">${done ? "&#10003; " : ""}${label}</div>
      </td>`;
      })
      .join("")}
  </tr>
</table>`;
}

/** Email sent to the customer when the shop marks an order shipped or delivered. */
export function orderStatusEmail(r: Receipt, kind: StatusEmailKind) {
  const copy = COPY[kind];
  const firstName = escapeHtml(r.customer.name.split(/\s+/)[0] || r.customer.name);
  const subject = copy.subject(r.number);

  const content = `
<tr>
  <td align="center" style="padding:10px 40px 0;${serif}font-size:26px;line-height:1.25;color:${c.ink};">${copy.heading}</td>
</tr>
<tr>
  <td align="center" style="padding:12px 48px 0;${sans}font-size:14px;line-height:1.6;color:${c.body};">${copy.intro(firstName)}</td>
</tr>
<tr>
  <td style="padding:26px 40px 0;">${tracker(kind)}</td>
</tr>

<tr>
  <td style="padding:26px 40px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${c.cream};border:1px solid ${c.line};">
      <tr>
        <td style="padding:14px 16px;${sans}font-size:13px;color:${c.body};">
          Order <strong style="color:${c.ink};">${r.number}</strong>
        </td>
        <td align="right" style="padding:14px 16px;${sans}font-size:13px;font-weight:bold;color:${c.brown};">
          ${formatPrice(r.total)}
        </td>
      </tr>
    </table>
  </td>
</tr>

<tr>
  <td style="padding:20px 40px 0;">
    <div style="${sans}font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${c.gold};padding-bottom:4px;">In this order</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${r.items.map(itemRow).join("")}
    </table>
  </td>
</tr>

<tr>
  <td style="padding:22px 40px 0;">
    <div style="${sans}font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${c.gold};padding-bottom:6px;">${kind === "DELIVERED" ? "Delivered to" : "Delivering to"}</div>
    <div style="${sans}font-size:13px;line-height:1.6;color:${c.body};">
      <strong style="color:${c.ink};">${escapeHtml(r.customer.name)}</strong><br>
      ${r.delivery.lines.map(escapeHtml).join("<br>")}
      ${r.delivery.landmark ? `<br><span style="color:${c.muted};">${escapeHtml(r.delivery.landmark)}</span>` : ""}
    </div>
  </td>
</tr>

<tr>
  <td align="center" style="padding:32px 40px 8px;">
    ${kind === "DELIVERED" ? emailButton(`${emailBaseUrl}/shop`, "Shop again") : emailButton(`${emailBaseUrl}/profile?tab=orders`, "View your orders")}
  </td>
</tr>
<tr>
  <td align="center" style="padding:12px 48px 32px;${sans}font-size:12px;line-height:1.6;color:${c.muted};">
    Questions? Reply to this email and quote <strong>${r.number}</strong>.
  </td>
</tr>`;

  const html = emailLayout({
    title: subject,
    preheader: copy.preheader(r.number),
    eyebrow: copy.eyebrow,
    content,
    footerNote: "You're receiving this because you placed an order. You can turn off order updates in your profile.",
  });

  const text = [
    copy.heading,
    "",
    copy.intro(r.customer.name.split(/\s+/)[0] || r.customer.name),
    "",
    `Order: ${r.number}`,
    ...r.items.map((i) => `${i.quantity} x ${i.name}`),
    "",
    kind === "DELIVERED" ? "Delivered to:" : "Delivering to:",
    r.customer.name,
    ...r.delivery.lines,
    ...(r.delivery.landmark ? [r.delivery.landmark] : []),
    "",
    `${siteConfig.name} · ${emailBaseUrl}`,
  ].join("\n");

  return { subject, html, text };
}
