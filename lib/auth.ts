import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "@/lib/prisma"
import Nodemailer from "next-auth/providers/nodemailer"
import { authFrom, smtpServer } from "@/lib/mail"
import { isAdminEmail } from "@/lib/admin"
import { signInEmail } from "@/lib/emails/sign-in"
import { SIGN_IN_CODE_MINUTES, generateSignInCode, resetSignInAttempts } from "@/lib/sign-in-codes"
import { siteConfig } from "@/config/site"
// @ts-ignore -- nodemailer ships no types (same as app/api/admin/send-email)
import { createTransport } from "nodemailer"

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    Nodemailer({
      server: smtpServer,
      from: authFrom,
      // The token is a 6-digit code: the email's link carries it, and it can also
      // be typed on /login (e.g. on a device that doesn't have the mailbox).
      maxAge: SIGN_IN_CODE_MINUTES * 60,
      generateVerificationToken: generateSignInCode,
      // Branded email instead of Auth.js's default "Sign in to <host>" message.
      async sendVerificationRequest({ identifier, url, token, provider }) {
        await resetSignInAttempts(identifier)
        const { subject, html, text } = signInEmail({
          url,
          code: token,
          email: identifier,
          expiresInMinutes: SIGN_IN_CODE_MINUTES,
        })
        const result = await createTransport(provider.server).sendMail({
          to: identifier,
          from: `"${siteConfig.name}" <${provider.from}>`,
          subject,
          html,
          text,
        })
        const failed = [...(result.rejected || []), ...((result as any).pending || [])].filter(Boolean)
        if (failed.length) throw new Error(`Sign-in email to ${failed.join(", ")} could not be sent`)
      },
    }),
    // OAuth providers will be added here soon
  ],

  // Bad/expired links and codes come back to /login with ?error=… instead of Auth.js's page.
  pages: { error: "/login" },

  callbacks:{
    session: async ({ session, user }: any) => {
      if (session.user) {
        session.user.id = user.id
        const muser = prisma.user.findUnique({
          where: { id: user.id },
          select: {
            name: true,
            email: true,
            image: true,
            phone: true,
          },
        })
        session.user.name = (await muser)?.name || null
        session.user.email = (await muser)?.email || null
        session.user.image = (await muser)?.image || null
        session.user.phone = (await muser)?.phone || null
        session.user.isAdmin = isAdminEmail(session.user.email)
      }
      return session
    },
  }
})