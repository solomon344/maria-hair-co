import { NextResponse, type NextRequest } from "next/server"
import { handlers } from "@/lib/auth"
import { recordSignInAttempt } from "@/lib/sign-in-codes"

export const { POST } = handlers

// Sign-in links and typed-in codes both arrive at /api/auth/callback/nodemailer.
// Count each try so a 6-digit code can't be brute-forced.
export async function GET(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl
  const email = searchParams.get("email")

  if (pathname.endsWith("/callback/nodemailer") && email) {
    if (!(await recordSignInAttempt(email))) {
      return NextResponse.redirect(new URL("/login?error=TooManyAttempts", req.url))
    }
  }

  return handlers.GET(req)
}
