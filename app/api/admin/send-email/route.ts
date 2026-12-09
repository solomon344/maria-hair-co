import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { adminFrom, smtpServer } from "@/lib/mail";
import { siteConfig } from "@/config/site";
import { newProductsEmail, newsletterEmail } from "@/lib/emails/marketing";
// @ts-ignore
import nodemailer from "nodemailer";

const NEW_PRODUCTS_SUBJECT = "New products just dropped ✨";
const NEW_PRODUCTS_MESSAGE =
  "Exciting news! We've just added new products to the collection. Here's what's new:";
const MAX_PRODUCTS = 6;

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id || !isAdminEmail(session.user.email)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { recipients, subject, message, template } = await request.json();
    const isNewProducts = template === "new-products";

    const actualSubject: string | undefined = subject || (isNewProducts ? NEW_PRODUCTS_SUBJECT : undefined);
    // Drop placeholders from the old template text; the product grid replaces them.
    const actualMessage: string | undefined = (message || (isNewProducts ? NEW_PRODUCTS_MESSAGE : ""))
      .replace(/^.*\{products\}.*$/gm, "")
      .replace(/^.*\[link\].*$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!actualSubject || !actualMessage) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    let recipientEmails: string[];
    if (recipients === "all") {
      const users = await prisma.user.findMany({
        where: isNewProducts ? { notifyNewArrivals: true } : { notifyPromotions: true },
        select: { email: true },
      });
      recipientEmails = users.map((u) => u.email);
    } else if (Array.isArray(recipients)) {
      recipientEmails = recipients.filter((e): e is string => typeof e === "string");
    } else {
      return NextResponse.json({ error: "Invalid recipients" }, { status: 400 });
    }

    if (recipientEmails.length === 0) {
      return NextResponse.json({ error: "No recipients found" }, { status: 400 });
    }

    // Admin emails go out as ADMIN_EMAIL_FROM over the shared SMTP login. See lib/mail.ts.
    if (!smtpServer || !adminFrom) {
      return NextResponse.json({ error: "Email sending is not configured" }, { status: 500 });
    }
    const transporter = nodemailer.createTransport(smtpServer);

    const users = await prisma.user.findMany({
      where: { email: { in: recipientEmails } },
      select: { email: true, name: true, lastNotifiedAt: true },
    });
    const userByEmail = new Map(users.map((u) => [u.email, u]));

    // Newest products, loaded once and filtered per recipient below.
    const latest = isNewProducts
      ? await prisma.product.findMany({
          orderBy: { createdAt: "desc" },
          take: 20,
          select: { name: true, slug: true, image: true, price: true, tagline: true, createdAt: true, category: { select: { name: true } } },
        })
      : [];

    if (isNewProducts && latest.length === 0) {
      return NextResponse.json({ error: "There are no products to announce yet" }, { status: 400 });
    }

    let sent = 0;
    const failed: string[] = [];

    for (const email of recipientEmails) {
      const user = userByEmail.get(email);
      const name = user?.name?.trim() || null;
      const personal = name ? actualMessage.replace(/\{name\}/g, name) : actualMessage.replace(/\s*\{name\}/g, "");

      let content: { html: string; text: string };
      if (isNewProducts) {
        // Products added since this customer's last "new products" email.
        // If there are none (or they've never had one), show the newest few so the email is never empty.
        const since = user?.lastNotifiedAt;
        const fresh = since ? latest.filter((p) => p.createdAt > since) : [];
        const products = (fresh.length ? fresh : latest).slice(0, MAX_PRODUCTS);
        content = newProductsEmail({ subject: actualSubject, message: personal, name, products });
      } else {
        content = newsletterEmail({ subject: actualSubject, message: personal, name });
      }

      try {
        await transporter.sendMail({
          from: `"${siteConfig.name}" <${adminFrom}>`,
          to: email,
          subject: actualSubject,
          text: content.text,
          html: content.html,
        });
        sent++;
        if (isNewProducts && user) {
          await prisma.user.update({ where: { email }, data: { lastNotifiedAt: new Date() } });
        }
      } catch (error) {
        console.error(`Email to ${email} failed:`, (error as Error).message);
        failed.push(email);
      }
    }

    if (sent === 0) {
      return NextResponse.json({ error: "No emails could be sent. Check the SMTP settings." }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
      message: `Email sent to ${sent} recipient(s)${failed.length ? `, ${failed.length} failed` : ""}`,
      failed,
    });
  } catch (error) {
    console.error("Send email error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
