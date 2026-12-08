import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "@/lib/prisma"
import Nodemailer from "next-auth/providers/nodemailer"
import { smtpServer, systemFrom } from "@/lib/mail"
import { isAdminEmail } from "@/lib/admin"

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    Nodemailer({
      server: smtpServer,
      from: systemFrom,
    }),
    // OAuth providers will be added here soon
  ],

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