import { siteConfig } from "@/config/site";
import { formatPrice } from "@/lib/pricing";
import { c, emailBaseUrl, emailButton, emailLayout, emailUrl, escapeHtml, formatMessage } from "./layout";

export interface EmailProduct {
  name: string;
  slug: string;
  image: string;
  price: unknown;
  tagline: string | null;
  category?: { name: string } | null;
}

const FOOTER_NOTE = `You're receiving this because you signed up for updates from ${escapeHtml(siteConfig.name)} You can change which emails you get in your <a href="${emailBaseUrl}/profile" style="color:${c.muted};text-decoration:underline;">account preferences</a>.`;

/** One product cell. Fixed-size image so the grid lines up in every email app. */
function productCell(p: EmailProduct) {
  const href = `${emailBaseUrl}/shop/${encodeURIComponent(p.slug)}`;
  return `<td width="50%" valign="top" style="padding:8px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${c.line};background-color:#ffffff;">
    <tr>
      <td>
        <a href="${href}" style="text-decoration:none;">
          <img src="${escapeHtml(emailUrl(p.image))}" width="250" alt="${escapeHtml(p.name)}" style="display:block;width:100%;max-width:250px;height:auto;border:0;background-color:${c.cream};">
        </a>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 14px 16px;">
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:${c.muted};">${escapeHtml(p.category?.name || "New arrival")}</div>
        <a href="${href}" style="display:block;padding-top:6px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.3;color:${c.ink};text-decoration:none;">${escapeHtml(p.name)}</a>
        ${p.tagline ? `<div style="padding-top:4px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:${c.body};">${escapeHtml(p.tagline)}</div>` : ""}
        <div style="padding-top:10px;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:bold;color:${c.brown};">${formatPrice(Number(p.price))}</div>
        <a href="${href}" style="display:inline-block;padding-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:bold;color:${c.brown};text-decoration:underline;">Shop now &rarr;</a>
      </td>
    </tr>
  </table>
</td>`;
}

/** Two-column product grid built from tables (CSS grid/flex don't work in email). */
function productGrid(products: EmailProduct[]) {
  const rows: string[] = [];
  for (let i = 0; i < products.length; i += 2) {
    const pair = products.slice(i, i + 2);
    rows.push(`<tr>${pair.map(productCell).join("")}${pair.length === 1 ? '<td width="50%" style="padding:8px;">&nbsp;</td>' : ""}</tr>`);
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join("")}</table>`;
}

function greetingRow(name?: string | null) {
  return `<tr>
  <td style="padding:24px 40px 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:${c.ink};">
    ${name ? `Hi ${escapeHtml(name)},` : "Hello,"}
  </td>
</tr>`;
}

function messageRow(message: string) {
  return `<tr>
  <td style="padding:14px 40px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:${c.body};">
    ${formatMessage(message)}
  </td>
</tr>`;
}

function buttonRow(href: string, label: string) {
  return `<tr><td align="center" style="padding:30px 40px 36px;">${emailButton(href, label)}</td></tr>`;
}

/** General newsletters and hair tips written in the admin. */
export function newsletterEmail({ subject, message, name }: { subject: string; message: string; name?: string | null }) {
  const html = emailLayout({
    title: subject,
    preheader: message.replace(/\s+/g, " ").slice(0, 120),
    content: greetingRow(name) + messageRow(message) + buttonRow(emailBaseUrl + "/shop", "Shop now"),
    footerNote: FOOTER_NOTE,
  });
  const text = `${name ? `Hi ${name},` : "Hello,"}\n\n${message}\n\nShop now: ${emailBaseUrl}/shop`;
  return { html, text };
}

/** "New products" announcement with a grid of product cards. */
export function newProductsEmail({
  subject,
  message,
  name,
  products,
}: {
  subject: string;
  message: string;
  name?: string | null;
  products: EmailProduct[];
}) {
  const grid = products.length
    ? `<tr>
  <td align="center" style="padding:30px 40px 6px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:${c.ink};">New arrivals</td>
</tr>
<tr><td style="padding:10px 24px 0;">${productGrid(products)}</td></tr>`
    : "";

  const html = emailLayout({
    title: subject,
    preheader: products.length ? `Just in: ${products.map((p) => p.name).slice(0, 3).join(", ")}` : message.slice(0, 120),
    eyebrow: "Just launched",
    content: greetingRow(name) + messageRow(message) + grid + buttonRow(emailBaseUrl + "/shop", "Shop the range"),
    footerNote: FOOTER_NOTE,
  });

  const text = [
    name ? `Hi ${name},` : "Hello,",
    "",
    message,
    "",
    ...products.map((p) => `- ${p.name} (${formatPrice(Number(p.price))}): ${emailBaseUrl}/shop/${p.slug}`),
    "",
    `Shop the range: ${emailBaseUrl}/shop`,
  ].join("\n");

  return { html, text };
}
