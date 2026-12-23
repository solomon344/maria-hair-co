import { siteConfig } from "@/config/site";
import { formatPrice } from "@/lib/pricing";
import { formatReceiptDate, type Receipt } from "@/lib/receipt";
import { c, emailBaseUrl, emailButton, emailLayout, emailUrl, escapeHtml } from "./layout";

const sans = "font-family:Arial,Helvetica,sans-serif;";
const serif = "font-family:Georgia,'Times New Roman',serif;";

export function itemRow(i: Receipt["items"][number]) {
  return `<tr>
  <td width="64" valign="top" style="padding:14px 0;border-bottom:1px solid ${c.line};">
    ${
      i.image
        ? `<img src="${escapeHtml(emailUrl(i.image))}" width="56" height="64" alt="" style="display:block;width:56px;height:64px;object-fit:cover;border:0;background-color:${c.cream};">`
        : `<div style="width:56px;height:64px;background-color:${c.cream};"></div>`
    }
  </td>
  <td valign="top" style="padding:14px 12px;border-bottom:1px solid ${c.line};">
    <div style="${serif}font-size:15px;line-height:1.3;color:${c.ink};">${escapeHtml(i.name)}</div>
    <div style="${sans}font-size:12px;color:${c.muted};padding-top:4px;">Qty ${i.quantity} &times; ${formatPrice(i.unitPrice)}</div>
  </td>
  <td valign="top" align="right" style="padding:14px 0;border-bottom:1px solid ${c.line};${sans}font-size:14px;font-weight:bold;color:${c.ink};white-space:nowrap;">
    ${formatPrice(i.lineTotal)}
  </td>
</tr>`;
}

function totalRow(label: string, value: string, opts: { color?: string; big?: boolean } = {}) {
  const size = opts.big ? "18px" : "14px";
  const font = opts.big ? serif : sans;
  return `<tr>
  <td style="padding:5px 0;${font}font-size:${size};${opts.big ? "font-weight:bold;" : ""}color:${opts.color ?? c.body};">${label}</td>
  <td align="right" style="padding:5px 0;${font}font-size:${size};font-weight:bold;color:${opts.color ?? c.ink};white-space:nowrap;">${value}</td>
</tr>`;
}

/** Receipt sent when an order is paid. `forAdmin` swaps the wording for the shop's copy. */
export function receiptEmail(r: Receipt, { forAdmin = false } = {}) {
  const firstName = r.customer.name.split(/\s+/)[0] || r.customer.name;
  const subject = forAdmin
    ? `New order ${r.number} — ${formatPrice(r.total)} from ${r.customer.name}`
    : `Your ${siteConfig.name} receipt · Order ${r.number}`;
  const heading = forAdmin ? "New order received" : "Thank you for your order";
  const intro = forAdmin
    ? `${escapeHtml(r.customer.name)} just paid for order ${r.number}. The delivery details are below.`
    : `Hi ${escapeHtml(firstName)}, your payment was successful and we're getting your order ready. Here's your receipt.`;

  const meta = [
    ["Order", r.number],
    ["Date", formatReceiptDate(r.paidAt ?? r.placedAt)],
    ...(r.paymentMethod ? [["Paid with", r.paymentMethod]] : []),
  ];

  const content = `
<tr>
  <td align="center" style="padding:10px 40px 0;${serif}font-size:26px;line-height:1.25;color:${c.ink};">${heading}</td>
</tr>
<tr>
  <td align="center" style="padding:12px 48px 0;${sans}font-size:14px;line-height:1.6;color:${c.body};">${intro}</td>
</tr>

<!-- Order meta -->
<tr>
  <td style="padding:24px 40px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${c.cream};border:1px solid ${c.line};">
      <tr>
        ${meta
          .map(
            ([k, v]) => `<td align="center" style="padding:14px 8px;">
          <div style="${sans}font-size:10px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:${c.muted};">${k}</div>
          <div style="${sans}font-size:13px;font-weight:bold;color:${c.ink};padding-top:4px;">${escapeHtml(v)}</div>
        </td>`
          )
          .join("")}
      </tr>
    </table>
  </td>
</tr>

<!-- Items -->
<tr>
  <td style="padding:24px 40px 0;">
    <div style="${sans}font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${c.gold};padding-bottom:4px;">Items</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${r.items.map(itemRow).join("")}
    </table>
  </td>
</tr>

<!-- Totals -->
<tr>
  <td style="padding:14px 40px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${totalRow("Subtotal", formatPrice(r.subtotal))}
      ${r.discount > 0 ? totalRow(`Discount${r.couponCode ? ` (${escapeHtml(r.couponCode)})` : ""}`, `&minus;${formatPrice(r.discount)}`, { color: "#8a6a2a" }) : ""}
      ${totalRow(escapeHtml(r.shippingLabel), r.shipping === 0 ? "Free" : formatPrice(r.shipping))}
      ${r.tax > 0 ? totalRow("Tax", formatPrice(r.tax)) : ""}
      <tr><td colspan="2" style="padding-top:8px;border-bottom:2px solid ${c.ink};font-size:0;line-height:0;">&nbsp;</td></tr>
      ${totalRow(forAdmin ? "Total paid" : "Total paid", formatPrice(r.total), { big: true, color: c.brown })}
    </table>
  </td>
</tr>

<!-- Delivery -->
<tr>
  <td style="padding:24px 40px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="top" width="50%" style="padding-right:12px;">
          <div style="${sans}font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${c.gold};padding-bottom:6px;">${r.delivery.method === "pickup" ? "Collect from" : "Delivering to"}</div>
          <div style="${sans}font-size:13px;line-height:1.6;color:${c.body};">
            ${r.delivery.method === "pickup" ? "" : `<strong style="color:${c.ink};">${escapeHtml(r.customer.name)}</strong><br>`}
            ${r.delivery.lines.map(escapeHtml).join("<br>")}
            ${r.delivery.landmark ? `<br><span style="color:${c.muted};">${escapeHtml(r.delivery.landmark)}</span>` : ""}
            ${forAdmin && r.delivery.mapUrl ? `<br><a href="${r.delivery.mapUrl}" style="color:${c.brown};font-weight:bold;">Open pin in Google Maps</a>` : ""}
          </div>
        </td>
        <td valign="top" width="50%" style="padding-left:12px;">
          <div style="${sans}font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${c.gold};padding-bottom:6px;">Contact</div>
          <div style="${sans}font-size:13px;line-height:1.6;color:${c.body};">
            ${escapeHtml(r.customer.email)}
            ${r.customer.phone ? `<br>+220 ${escapeHtml(r.customer.phone)}` : ""}
          </div>
        </td>
      </tr>
    </table>
  </td>
</tr>

<tr>
  <td align="center" style="padding:32px 40px 8px;">
    ${forAdmin ? emailButton(`${emailBaseUrl}/admin`, "Open admin") : emailButton(`${emailBaseUrl}/shop`, "Continue shopping")}
  </td>
</tr>
<tr>
  <td align="center" style="padding:12px 48px 32px;${sans}font-size:12px;line-height:1.6;color:${c.muted};">
    ${
      forAdmin
        ? "Print a packing slip from the Orders tab in the admin."
        : `Questions about your order? Just reply to this email and quote <strong>${r.number}</strong>.`
    }
  </td>
</tr>`;

  const html = emailLayout({
    title: subject,
    preheader: forAdmin
      ? `${r.items.length} item(s), ${formatPrice(r.total)}. ${r.delivery.method === "pickup" ? "Pickup order." : `Deliver to ${r.delivery.lines.join(", ")}.`}`
      : `Payment received: ${formatPrice(r.total)} for order ${r.number}.`,
    eyebrow: forAdmin ? "New order" : "Receipt",
    content,
  });

  const text = [
    heading,
    "",
    forAdmin ? `${r.customer.name} paid for order ${r.number}.` : `Hi ${firstName}, your payment was successful.`,
    "",
    `Order: ${r.number}`,
    `Date: ${formatReceiptDate(r.paidAt ?? r.placedAt)}`,
    ...(r.paymentMethod ? [`Paid with: ${r.paymentMethod}`] : []),
    "",
    ...r.items.map((i) => `${i.quantity} x ${i.name}  ${formatPrice(i.lineTotal)}`),
    "",
    `Subtotal: ${formatPrice(r.subtotal)}`,
    ...(r.discount > 0 ? [`Discount${r.couponCode ? ` (${r.couponCode})` : ""}: -${formatPrice(r.discount)}`] : []),
    `${r.shippingLabel}: ${r.shipping === 0 ? "Free" : formatPrice(r.shipping)}`,
    ...(r.tax > 0 ? [`Tax: ${formatPrice(r.tax)}`] : []),
    `Total paid: ${formatPrice(r.total)}`,
    "",
    r.delivery.method === "pickup" ? "Collect from:" : "Delivering to:",
    ...(r.delivery.method === "pickup" ? [] : [r.customer.name]),
    ...r.delivery.lines,
    ...(r.delivery.landmark ? [r.delivery.landmark] : []),
    "",
    emailBaseUrl,
  ].join("\n");

  return { subject, html, text };
}
