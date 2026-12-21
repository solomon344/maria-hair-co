import { siteConfig } from "@/config/site";
import { smtpServer, systemFrom } from "@/lib/mail";
import { getReceipt } from "@/lib/receipt";
import { receiptEmail } from "@/lib/emails/receipt";
import { orderStatusEmail, type StatusEmailKind } from "@/lib/emails/order-status";
import { prisma } from "@/lib/prisma";
// @ts-ignore
import nodemailer from "nodemailer";

/**
 * Emails the customer their receipt and the shop a "new order" copy, once an
 * order is paid. Failures are logged and never undo the payment.
 */
export async function sendOrderEmails(orderId: string) {
  if (!smtpServer || !systemFrom) {
    console.warn("Order emails skipped: SMTP is not configured");
    return;
  }
  try {
    const receipt = await getReceipt(orderId);
    if (!receipt) return;

    const transporter = nodemailer.createTransport(smtpServer);
    const from = `"${siteConfig.name}" <${systemFrom}>`;
    const jobs: Promise<unknown>[] = [];

    if (receipt.customer.email) {
      const mail = receiptEmail(receipt);
      // Replies go to info@, so customers can answer the receipt with questions.
      jobs.push(transporter.sendMail({ from, replyTo: systemFrom, to: receipt.customer.email, ...mail }));
    }

    const shop = process.env.ADMIN_EMAIL?.trim();
    if (shop) {
      const mail = receiptEmail(receipt, { forAdmin: true });
      jobs.push(transporter.sendMail({ from, replyTo: receipt.customer.email || undefined, to: shop, ...mail }));
    }

    const results = await Promise.allSettled(jobs);
    for (const r of results) {
      if (r.status === "rejected") console.error(`Order email for ${orderId} failed:`, r.reason?.message ?? r.reason);
    }
  } catch (error) {
    console.error(`Order emails for ${orderId} failed:`, (error as Error).message);
  }
}

export type StatusEmailResult = "sent" | "opted-out" | "not-configured" | "failed";

/**
 * Tells the customer their order was shipped or delivered. Skipped when the
 * customer has turned off "Order updates" in their profile (guest orders,
 * with no account, always get it). Never throws.
 */
export async function sendOrderStatusEmail(orderId: string, kind: StatusEmailKind): Promise<StatusEmailResult> {
  if (!smtpServer || !systemFrom) {
    console.warn("Order status email skipped: SMTP is not configured");
    return "not-configured";
  }
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { user: { select: { notifyOrderUpdates: true } } },
    });
    if (order?.user && order.user.notifyOrderUpdates === false) return "opted-out";

    const receipt = await getReceipt(orderId);
    if (!receipt?.customer.email) return "failed";

    const transporter = nodemailer.createTransport(smtpServer);
    await transporter.sendMail({
      from: `"${siteConfig.name}" <${systemFrom}>`,
      replyTo: systemFrom,
      to: receipt.customer.email,
      ...orderStatusEmail(receipt, kind),
    });
    return "sent";
  } catch (error) {
    console.error(`${kind} email for ${orderId} failed:`, (error as Error).message);
    return "failed";
  }
}
