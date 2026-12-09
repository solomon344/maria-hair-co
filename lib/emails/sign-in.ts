import { siteConfig } from "@/config/site";
import { emailBaseUrl, emailLogoUrl } from "./layout";

// Brand palette (matches the site).
const c = {
  brown: "#533a00",
  ink: "#1a120b",
  body: "#3a2a1a",
  muted: "#8a7a6a",
  gold: "#c4a35a",
  line: "#e8dfd3",
  cream: "#faf7f2",
  page: "#f5f0eb",
};

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/**
 * The magic-link sign-in email. Table layout + inline styles so it renders the
 * same in Gmail, Outlook and Apple Mail.
 */
export function signInEmail({
  url,
  code,
  email,
  expiresInMinutes,
}: {
  url: string;
  code: string;
  email: string;
  expiresInMinutes: number;
}) {
  const heading = `Sign in to ${siteConfig.name}`;
  const subject = heading;
  const preheader = `Your sign-in code is ${code}. It expires in ${expiresInMinutes} minutes.`;
  const safeUrl = escape(url);
  const safeEmail = escape(email);
  const logo = emailLogoUrl;
  const site = emailBaseUrl.replace(/^https?:\/\//, "");
  const year = new Date().getFullYear();

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${c.page};-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escape(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${c.page};">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background-color:#ffffff;border:1px solid ${c.line};">
          <!-- Gold top rule -->
          <tr><td style="height:4px;background-color:${c.gold};font-size:0;line-height:0;">&nbsp;</td></tr>

          <!-- Logo -->
          <tr>
            <td align="center" style="padding:36px 32px 8px;">
              <a href="${emailBaseUrl}" style="text-decoration:none;">
                <img src="${logo}" width="132" height="132" alt="${escape(siteConfig.name)}" style="display:block;width:132px;height:132px;border:0;font-family:Georgia,serif;font-size:22px;color:${c.brown};">
              </a>
            </td>
          </tr>

          <!-- Heading -->
          <tr>
            <td align="center" style="padding:8px 40px 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.25;color:${c.ink};">
              ${escape(heading)}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:14px 40px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${c.body};">
              Tap the button to sign in on this device as<br>
              <strong style="color:${c.ink};">${safeEmail}</strong>
            </td>
          </tr>

          <!-- Button -->
          <tr>
            <td align="center" style="padding:28px 40px 8px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" bgcolor="${c.brown}" style="background-color:${c.brown};">
                    <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:15px 40px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#ffffff;text-decoration:none;">Sign in</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Code for signing in on another device -->
          <tr>
            <td align="center" style="padding:28px 40px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:${c.body};">
              Signing in on another device? Enter this code:
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:12px 40px 0;">
              <div style="display:inline-block;padding:14px 28px;background-color:${c.cream};border:1px dashed ${c.gold};font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:bold;letter-spacing:10px;color:${c.ink};">${escape(code)}</div>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:14px 40px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:${c.muted};">
              The link and code expire in ${expiresInMinutes} minutes and work once.
            </td>
          </tr>

          <!-- Divider -->
          <tr><td style="padding:28px 40px 0;"><div style="height:1px;background-color:${c.line};font-size:0;line-height:0;">&nbsp;</div></td></tr>

          <!-- Fallback link + security note -->
          <tr>
            <td style="padding:20px 40px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:${c.muted};">
              Button not working? Copy and paste this link into your browser:<br>
              <a href="${safeUrl}" style="color:${c.brown};word-break:break-all;">${safeUrl}</a>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 40px 32px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:${c.muted};">
              Didn't ask to sign in? You can safely ignore this email &mdash; no one can access your account without this link or code. Never share the code with anyone.
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding:24px 32px;background-color:${c.cream};border-top:1px solid ${c.line};">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:13px;font-style:italic;color:${c.brown};">${escape(siteConfig.tagline)}</div>
              <div style="padding-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:${c.muted};">
                <a href="${emailBaseUrl}" style="color:${c.muted};text-decoration:underline;">${escape(site)}</a>
                &nbsp;&middot;&nbsp; &copy; ${year} ${escape(siteConfig.name)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${heading}

Sign in as ${email} by opening this link:
${url}

Signing in on another device? Enter this code: ${code}

The link and code expire in ${expiresInMinutes} minutes and work once.

Didn't ask to sign in? You can safely ignore this email - no one can access your account without this link or code. Never share the code with anyone.

${siteConfig.tagline}
${emailBaseUrl}`;

  return { subject, html, text };
}
