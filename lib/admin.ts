// Server-only: ADMIN_EMAIL has no NEXT_PUBLIC_ prefix, so it never reaches the browser.

/** True if this email belongs to the store admin (case-insensitive). */
export function isAdminEmail(email?: string | null): boolean {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return !!admin && !!email && email.trim().toLowerCase() === admin;
}
