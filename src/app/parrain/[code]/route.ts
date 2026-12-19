import { cookies } from "next/headers";
import { cleanReferralCode, REFERRAL } from "@/domain/referral/referral";
import { REFERRAL_COOKIE } from "@/app/bienvenue/cookie";

/** Lien de parrainage : retient le code (60 jours), puis envoie vers l'inscription. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = cleanReferralCode((await params).code);
  if (code) {
    (await cookies()).set(REFERRAL_COOKIE, code, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: REFERRAL.cookieDays * 86_400,
      path: "/",
    });
  }
  return Response.redirect(new URL("/bienvenue", req.url), 303);
}
