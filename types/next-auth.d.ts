import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      phone?: string | null;
      /** Set on the server from ADMIN_EMAIL; the email itself never goes to the browser. */
      isAdmin?: boolean;
    } & DefaultSession["user"];
  }
}
