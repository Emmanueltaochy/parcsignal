import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { REFERRAL } from "@/domain/referral/referral";
import { TRIAL_DAYS } from "@/domain/billing/plans";
import { referrerByCode } from "@/server/referral";
import { REFERRAL_COOKIE } from "./cookie";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Créer mon garage · ParcSignal" };

export default async function BienvenuePage() {
  const code = (await cookies()).get(REFERRAL_COOKIE)?.value ?? null;
  const referrer = await referrerByCode(code);
  const session = await auth();

  if (session?.user?.id && (await db.membership.findFirst({ where: { userId: session.user.id }, select: { id: true } }))) redirect("/");

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-10">
      <header>
        <p className="text-sm font-bold tracking-widest text-moss">{"/// PARCSIGNAL"}</p>
        <h1 className="mt-2 text-3xl font-extrabold">Créer mon garage</h1>
        <p className="mt-2">
          {TRIAL_DAYS} jours d’essai gratuit, sans carte bancaire. Vos VO publiés partout, votre site en ligne.
        </p>
      </header>

      {referrer && (
        <p role="status" className="rounded-2xl bg-lime/40 p-4 font-semibold">
          Parrainé par {referrer.name} ({referrer.city}) : −{REFERRAL.refereeDiscountPercent} % sur votre abonnement pendant{" "}
          {REFERRAL.refereeDiscountMonths} mois.
        </p>
      )}

      {session?.user?.id ? (
        <SignupForm referralCode={referrer ? code : null} />
      ) : (
        <div className="flex flex-col gap-3">
          <p>Commencez par vous identifier avec votre e-mail : vous recevrez un code de connexion.</p>
          <a href="/connexion" className="btn-primary text-center">
            Continuer avec mon e-mail
          </a>
        </div>
      )}
    </main>
  );
}
