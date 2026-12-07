import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

const providers: NextAuthConfig["providers"] = [];

// Lien magique par e-mail. Sans SMTP, le lien est écrit dans la console du serveur (mode démo).
providers.push(
  Nodemailer({
    server: env.EMAIL_SERVER ?? { jsonTransport: true },
    from: env.EMAIL_FROM,
    maxAge: 30 * 60,
    ...(env.EMAIL_SERVER
      ? {}
      : {
          async sendVerificationRequest({ identifier, url }) {
            console.info(`\n[démo] Lien de connexion pour ${identifier} :\n${url}\n`);
          },
        }),
  }),
);

if (env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) {
  providers.push(Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET }));
}

export const googleEnabled = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  providers,
  secret: env.AUTH_SECRET ?? (env.NODE_ENV === "production" ? undefined : "dev-only-insecure-secret"),
  session: { strategy: "database", maxAge: 90 * 24 * 3600 }, // un marchand reste connecté sur son téléphone
  pages: { signIn: "/connexion", verifyRequest: "/connexion/verifier" },
  trustHost: true,
});
