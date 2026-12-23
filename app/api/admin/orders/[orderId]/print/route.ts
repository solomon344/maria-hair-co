import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { siteConfig } from "@/config/site";
import { formatPrice } from "@/lib/pricing";
import { formatReceiptDate, getReceipt } from "@/lib/receipt";

// Customer-entered text goes into HTML, so escape it.
const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAID: "Paid",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELED: "Cancelled",
};

/** Printable receipt / packing slip for one order (admin only). */
export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await auth();
    if (!session?.user?.id || !isAdminEmail(session.user.email)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orderId } = await params;
    const r = await getReceipt(orderId);
    if (!r) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const paid = !!r.paidAt;
    const site = siteConfig.url.replace(/^https?:\/\//, "");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Receipt ${esc(r.number)} · ${esc(siteConfig.name)}</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Manrope:wght@400;600;700&display=swap");
    :root { --brown:#533a00; --ink:#1a120b; --body:#3a2a1a; --muted:#8a7a6a; --gold:#c4a35a; --line:#e8dfd3; --cream:#faf7f2; }
    * { box-sizing: border-box; }
    body { margin:0; background:#f5f0eb; color:var(--body); font-family:Manrope, Arial, sans-serif; font-size:13px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    .toolbar { max-width:794px; margin:24px auto 0; display:flex; justify-content:flex-end; gap:8px; }
    .toolbar button { font:600 12px Manrope, Arial, sans-serif; letter-spacing:.12em; text-transform:uppercase; padding:11px 22px; border:1px solid var(--brown); background:var(--brown); color:#fff; cursor:pointer; }
    .toolbar button.ghost { background:transparent; color:var(--brown); }
    .sheet { max-width:794px; margin:16px auto 40px; background:#fff; border-top:4px solid var(--gold); padding:48px 56px; box-shadow:0 1px 3px rgba(0,0,0,.06); }
    .serif { font-family:"Libre Caslon Text", Georgia, serif; }
    header { display:flex; justify-content:space-between; align-items:flex-start; gap:24px; padding-bottom:28px; border-bottom:1px solid var(--line); }
    .brand { display:flex; align-items:center; gap:14px; }
    .brand img { width:72px; height:72px; }
    .brand .name { font-size:22px; color:var(--ink); }
    .brand .name em { color:#8a6a2a; }
    .brand .tag { font-size:12px; color:var(--muted); font-style:italic; margin-top:2px; }
    .doc { text-align:right; }
    .doc h1 { margin:0; font-size:28px; font-weight:400; color:var(--ink); letter-spacing:.02em; }
    .doc .num { margin-top:6px; font-weight:700; color:var(--ink); letter-spacing:.08em; }
    .badge { display:inline-block; margin-top:10px; padding:5px 12px; font-size:10px; font-weight:700; letter-spacing:.16em; text-transform:uppercase; }
    .badge.paid { background:#e9f5ec; color:#1f6b35; }
    .badge.unpaid { background:#fff4e0; color:#8a5a00; }
    .badge.cancel { background:#fdecec; color:#9b1c1c; }
    .meta { display:grid; grid-template-columns:repeat(3, 1fr); gap:24px; padding:26px 0; border-bottom:1px solid var(--line); }
    .label { font-size:10px; font-weight:700; letter-spacing:.18em; text-transform:uppercase; color:var(--gold); margin-bottom:8px; }
    .meta p { margin:0; line-height:1.65; }
    .meta strong { color:var(--ink); }
    .muted { color:var(--muted); }
    a.map { color:var(--brown); font-weight:600; text-decoration:none; word-break:break-all; }
    table.items { width:100%; border-collapse:collapse; margin-top:26px; }
    table.items th { text-align:left; font-size:10px; font-weight:700; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); padding:0 0 10px; border-bottom:1px solid var(--ink); }
    table.items th.num, table.items td.num { text-align:right; white-space:nowrap; }
    table.items td { padding:14px 0; border-bottom:1px solid var(--line); vertical-align:middle; }
    .product { display:flex; align-items:center; gap:14px; }
    .product img, .product .ph { width:52px; height:62px; object-fit:cover; background:var(--cream); flex:none; }
    .product .pname { font-size:15px; color:var(--ink); }
    .totals { margin-left:auto; width:300px; margin-top:20px; }
    .totals .row { display:flex; justify-content:space-between; padding:6px 0; }
    .totals .row.discount { color:#8a6a2a; }
    .totals .row.grand { margin-top:8px; padding-top:12px; border-top:2px solid var(--ink); font-size:20px; color:var(--brown); }
    .totals .row.grand span:first-child { color:var(--ink); }
    footer { margin-top:44px; padding-top:22px; border-top:1px solid var(--line); display:flex; justify-content:space-between; gap:24px; font-size:12px; color:var(--muted); }
    footer .thanks { font-size:16px; color:var(--brown); font-style:italic; }
    /* margin:0 stops the browser adding its own header/footer (URL, date, title);
       the sheet's padding provides the real margin instead. */
    @page { size:A4; margin:0; }
    @media print {
      body { background:#fff; }
      .toolbar { display:none; }
      .sheet { margin:0; max-width:none; box-shadow:none; padding:14mm 16mm; border-top:none; }
      tr, .product { break-inside:avoid; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="ghost" onclick="window.close()">Close</button>
    <button onclick="window.print()">Print receipt</button>
  </div>

  <main class="sheet">
    <header>
      <div class="brand">
        <img src="/icon-512.png" alt="">
        <div>
          <div class="name serif">Mariéa <em>Hair Co.</em></div>
          <div class="tag serif">${esc(siteConfig.tagline)}</div>
        </div>
      </div>
      <div class="doc">
        <h1 class="serif">Receipt</h1>
        <div class="num">${esc(r.number)}</div>
        <span class="badge ${paid ? "paid" : r.status === "CANCELED" ? "cancel" : "unpaid"}">${esc(STATUS_LABEL[r.status] ?? r.status)}</span>
      </div>
    </header>

    <section class="meta">
      <div>
        <div class="label">Billed to</div>
        <p><strong>${esc(r.customer.name)}</strong><br>${esc(r.customer.email)}${r.customer.phone ? `<br>+220 ${esc(r.customer.phone)}` : ""}</p>
      </div>
      <div>
        <div class="label">${r.delivery.method === "pickup" ? "Pickup" : "Deliver to"}</div>
        <p>${r.delivery.lines.length ? r.delivery.lines.map(esc).join("<br>") : '<span class="muted">No address given</span>'}${
          (r.delivery.landmark ? `<br><span class="muted">${esc(r.delivery.landmark)}</span>` : "") +
          (r.delivery.mapUrl ? `<br><a href="${esc(r.delivery.mapUrl)}" class="map">Pin: ${esc(r.delivery.mapUrl.replace(/^https:\/\/www\./, ""))}</a>` : "")
        }</p>
      </div>
      <div>
        <div class="label">Details</div>
        <p>
          Placed: <strong>${formatReceiptDate(r.placedAt)}</strong><br>
          ${r.paidAt ? `Paid: <strong>${formatReceiptDate(r.paidAt)}</strong><br>` : ""}
          ${r.paymentMethod ? `Method: <strong>${esc(r.paymentMethod)}</strong>` : ""}
        </p>
      </div>
    </section>

    <table class="items">
      <thead>
        <tr><th>Product</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr>
      </thead>
      <tbody>
        ${r.items
          .map(
            (i) => `<tr>
          <td><div class="product">${i.image ? `<img src="${esc(i.image)}" alt="">` : '<div class="ph"></div>'}<span class="pname serif">${esc(i.name)}</span></div></td>
          <td class="num">${i.quantity}</td>
          <td class="num">${formatPrice(i.unitPrice)}</td>
          <td class="num"><strong>${formatPrice(i.lineTotal)}</strong></td>
        </tr>`
          )
          .join("")}
      </tbody>
    </table>

    <div class="totals">
      <div class="row"><span>Subtotal</span><span>${formatPrice(r.subtotal)}</span></div>
      ${r.discount > 0 ? `<div class="row discount"><span>Discount${r.couponCode ? ` (${esc(r.couponCode)})` : ""}</span><span>&minus;${formatPrice(r.discount)}</span></div>` : ""}
      <div class="row"><span>${esc(r.shippingLabel)}</span><span>${r.shipping === 0 ? "Free" : formatPrice(r.shipping)}</span></div>
      ${r.tax > 0 ? `<div class="row"><span>Tax</span><span>${formatPrice(r.tax)}</span></div>` : ""}
      <div class="row grand serif"><span>${paid ? "Total paid" : "Total due"}</span><strong>${formatPrice(r.total)}</strong></div>
    </div>

    <footer>
      <div class="thanks serif">Thank you for choosing natural.</div>
      <div style="text-align:right">${esc(siteConfig.name)} · ${esc(site)}<br>Questions? Quote ${esc(r.number)} when you contact us.</div>
    </footer>
  </main>
</body>
</html>`;

    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  } catch (error) {
    console.error("Print order error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
