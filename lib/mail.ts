// One SMTP login (Zoho Mail for mariahairco.com) shared by every sender.
// Senders differ only by their "from" address, which must be the login
// mailbox itself or an alias of it.

const port = Number(process.env.SMTP_PORT || 465);
const user = process.env.SMTP_USER || process.env.EMAIL_FROM;
const pass = process.env.SMTP_PASSWORD;

export const smtpServer =
  user && pass
    ? {
        // smtp.zoho.com: this account's Zoho plan rejects smtppro.zoho.com (554 Access Restricted).
        host: process.env.SMTP_HOST || "smtp.zoho.com",
        port,
        secure: port === 465, // 465 = SSL; 587 = STARTTLS
        auth: { user, pass },
      }
    : undefined;

/** info@ — general system emails. */
export const systemFrom = process.env.EMAIL_FROM;

/** no-reply@ — sign-in links and codes. Falls back to the system address. */
export const authFrom = process.env.AUTH_EMAIL_FROM || process.env.EMAIL_FROM;

/** fatima@ — emails sent from the admin page. Falls back to the system address. */
export const adminFrom = process.env.ADMIN_EMAIL_FROM || process.env.EMAIL_FROM;
