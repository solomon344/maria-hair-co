import { siteConfig } from "@/config/site";

// Brand palette (matches the site).
export const c = {
  brown: "#533a00",
  dark: "#3d2b1f",
  ink: "#1a120b",
  body: "#3a2a1a",
  muted: "#8a7a6a",
  gold: "#c4a35a",
  line: "#e8dfd3",
  cream: "#faf7f2",
  page: "#f5f0eb",
};

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/**
 * Public base URL for links and images in emails. Email apps fetch images from
 * the internet (Gmail through its proxy), so a localhost or relative URL shows
 * as a broken image. Falls back to the live site when the configured URL isn't
 * public — e.g. when sending from local development.
 */
export const emailBaseUrl = /^https:\/\/(?!localhost|127\.)/.test(siteConfig.url)
  ? siteConfig.url
  : "https://www.mariahairco.com";

/** Absolute URL for a path or an already-absolute URL (e.g. EdgeStore images). */
export const emailUrl = (pathOrUrl: string) =>
  /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${emailBaseUrl}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;

export const emailLogoUrl = emailUrl("/icon-512.png");

/** Admin-written text → safe HTML: escapes it, keeps line breaks, supports **bold**. */
export function formatMessage(text: string) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\r?\n/g, "<br>");
}

/** A bulletproof (table-based) button that renders in Outlook too. */
export function emailButton(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
  <tr>
    <td align="center" bgcolor="${c.brown}" style="background-color:${c.brown};">
      <a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:15px 40px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#ffffff;text-decoration:none;">${escapeHtml(label)}</a>
    </td>
  </tr>
</table>`;
}

/**
 * The shared branded shell: logo, optional eyebrow line, content, footer.
 * Table layout + inline styles so it renders the same in Gmail, Outlook and Apple Mail.
 */
export function emailLayout({
  title,
  preheader,
  eyebrow,
  content,
  footerNote,
}: {
  title: string;
  preheader?: string;
  eyebrow?: string;
  content: string;
  footerNote?: string;
}) {
  const site = emailBaseUrl.replace(/^https?:\/\//, "");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${c.page};-webkit-text-size-adjust:100%;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>` : ""}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${c.page};">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid ${c.line};">
          <tr><td style="height:4px;background-color:${c.gold};font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr>
            <td align="center" style="padding:32px 32px 4px;">
              <a href="${emailBaseUrl}" style="text-decoration:none;">
                <img src="${emailLogoUrl}" width="110" height="110" alt="${escapeHtml(siteConfig.name)}" style="display:block;width:110px;height:110px;border:0;font-family:Georgia,serif;font-size:22px;color:${c.brown};">
              </a>
            </td>
          </tr>
          ${
            eyebrow
              ? `<tr><td align="center" style="padding:6px 32px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;letter-spacing:3px;text-transform:uppercase;color:${c.gold};">${escapeHtml(eyebrow)}</td></tr>`
              : ""
          }
          ${content}
          <tr>
            <td align="center" style="padding:24px 32px;background-color:${c.cream};border-top:1px solid ${c.line};">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:13px;font-style:italic;color:${c.brown};">${escapeHtml(siteConfig.tagline)}</div>
              <div style="padding-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:${c.muted};">
                <a href="${emailBaseUrl}" style="color:${c.muted};text-decoration:underline;">${escapeHtml(site)}</a>
                &nbsp;&middot;&nbsp; &copy; ${new Date().getFullYear()} ${escapeHtml(siteConfig.name)}
              </div>
              ${
                footerNote
                  ? `<div style="padding-top:10px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:${c.muted};">${footerNote}</div>`
                  : ""
              }
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
