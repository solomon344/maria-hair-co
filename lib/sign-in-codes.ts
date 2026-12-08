import { randomInt } from "crypto";
import { prisma } from "@/lib/prisma";

/** How long an emailed sign-in link/code stays valid. */
export const SIGN_IN_CODE_MINUTES = 15;

/** Wrong codes allowed per email before the code is thrown away. */
const MAX_ATTEMPTS = 5;

/** A 6-digit code. It is also the token inside the magic link, so either one works. */
export const generateSignInCode = () => randomInt(0, 1_000_000).toString().padStart(6, "0");

/** Same normalisation Auth.js applies to the email before storing the token. */
export function normalizeEmail(email: string) {
  const [local, domain = ""] = email.toLowerCase().trim().split("@");
  return `${local}@${domain.split(",")[0]}`;
}

/** Called when a new code is emailed: clears earlier failed attempts. */
export async function resetSignInAttempts(email: string) {
  const identifier = normalizeEmail(email);
  await prisma.signInAttempt.upsert({
    where: { identifier },
    create: { identifier, count: 0 },
    update: { count: 0 },
  });
}

/**
 * Counts one use of a sign-in link/code. Returns false once the limit is hit,
 * and deletes the outstanding code so it can no longer be guessed; the customer
 * then has to request a new one.
 */
export async function recordSignInAttempt(email: string): Promise<boolean> {
  const identifier = normalizeEmail(email);
  const { count } = await prisma.signInAttempt.upsert({
    where: { identifier },
    create: { identifier, count: 1 },
    update: { count: { increment: 1 } },
  });

  if (count > MAX_ATTEMPTS) {
    await prisma.verificationToken.deleteMany({ where: { identifier } });
    return false;
  }
  return true;
}
