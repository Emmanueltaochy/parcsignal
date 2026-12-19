import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { createTransport } from "nodemailer";
import { generateLoginCode, LOGIN_CODE_MINUTES } from "@/domain/auth/code";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

const providers: NextAuthConfig["providers"] = [];

// Connexion par e-mail : un code à 6 chiffres (à taper dans la webapp installée) et le lien équivalent.
// Sans SMTP, le code et le lien sont écrits dans la console du serveur (mode démo).
providers.push(
  Nodemailer({
    server: env.EMAIL_SERVER ?? { jsonTransport: true },
    from: env.EMAIL_FROM,
    maxAge: LOGIN_CODE_MINUTES * 60,
    generateVerificationToken: generateLoginCode,
    async sendVerificationRequest({ identifier, url, token }) {
      if (!env.EMAIL_SERVER) {
        console.info(`\n[démo] Lien de connexion pour ${identifier} (code ${token}) :\n${url}\n`);
        return;
      }
      const spaced = `${token.slice(0, 3)} ${token.slice(3)}`;
      await createTransport(env.EMAIL_SERVER).sendMail({
        to: identifier,
        from: env.EMAIL_FROM,
        subject: `${spaced} : votre code ParcSignal`,
        text: `Votre code de connexion ParcSignal : ${spaced}\n\nTapez-le dans l'application. Il est valable ${LOGIN_CODE_MINUTES} minutes.\n\nSur ordinateur, vous pouvez aussi ouvrir ce lien :\n${url}\n\nVous n'avez rien demandé ? Ignorez ce message.`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px;color:#0f1a14">
<p style="font-weight:700;letter-spacing:.15em;color:#3d6b4f;font-size:12px">/// PARCSIGNAL</p>
<p style="font-size:18px">Votre code de connexion :</p>
<p style="font-size:40px;font-weight:800;letter-spacing:.2em;margin:8px 0 16px">${spaced}</p>
<p>Tapez-le dans l'application. Il est valable ${LOGIN_CODE_MINUTES} minutes.</p>
<p style="margin-top:24px;color:#555">Sur ordinateur, vous pouvez aussi <a href="${url}">vous connecter avec ce lien</a>.</p>
<p style="color:#888;font-size:13px">Vous n'avez rien demandé ? Ignorez ce message.</p></div>`,
      });
    },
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
  pages: { signIn: "/connexion", verifyRequest: "/connexion/verifier", error: "/connexion/verifier" },
  trustHost: true,
});
