import { cookies } from "next/headers";
import { LOGIN_CODE_MINUTES } from "@/domain/auth/code";
import { LOGIN_EMAIL_COOKIE } from "../email";

export const metadata = { title: "Votre code · ParcSignal" };

const ERRORS: Record<string, string> = {
  Verification: "Code incorrect ou expiré. Vérifiez-le, ou demandez-en un nouveau.",
  Trop: "Trop d'essais. Attendez un quart d'heure, puis demandez un nouveau code.",
  Code: "Le code fait 6 chiffres.",
};

type Props = { searchParams: Promise<{ error?: string }> };

export default async function VerifierPage({ searchParams }: Props) {
  const { error } = await searchParams;
  const email = (await cookies()).get(LOGIN_EMAIL_COOKIE)?.value ?? "";

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-12">
      <header>
        <p className="text-sm font-bold tracking-widest text-moss">{"/// PARCSIGNAL"}</p>
        <h1 className="mt-2 text-3xl font-extrabold">Regardez vos e-mails</h1>
        <p className="mt-2">
          Nous venons d’envoyer un code à 6 chiffres{email ? <> à <strong>{email}</strong></> : null}. Tapez-le ici : il est valable{" "}
          {LOGIN_CODE_MINUTES} minutes.
        </p>
      </header>

      {/* Formulaire classique (pas d'action serveur) : la route de connexion pose le cookie
          de session dans cette fenêtre, donc dans la webapp installée. */}
      <form method="get" action="/api/auth/callback/nodemailer" className="flex flex-col gap-4">
        <input type="hidden" name="callbackUrl" value="/" />
        {email ? (
          <input type="hidden" name="email" value={email} />
        ) : (
          <label className="flex flex-col gap-2 font-semibold">
            Votre e-mail
            <input name="email" type="email" required autoComplete="email" inputMode="email" className="min-h-14 rounded-2xl border-2 border-ink bg-white px-4 text-lg font-normal" />
          </label>
        )}
        <label className="flex flex-col gap-2 font-semibold">
          Code reçu
          <input
            name="token"
            required
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            placeholder="123456"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "code-err" : undefined}
            className="min-h-16 rounded-2xl border-4 border-ink bg-white px-4 text-center font-mono text-3xl font-bold tracking-[0.3em]"
          />
        </label>
        {error && (
          <p id="code-err" role="alert" className="font-semibold text-alert">
            {ERRORS[error] ?? "La connexion n’a pas abouti. Demandez un nouveau code."}
          </p>
        )}
        <button type="submit" className="btn-primary">
          Me connecter
        </button>
      </form>

      <p className="text-ink/70">
        Rien reçu ? Vérifiez les indésirables, ou{" "}
        <a href="/connexion" className="font-semibold underline">
          demandez un nouveau code
        </a>
        .
      </p>
    </main>
  );
}
