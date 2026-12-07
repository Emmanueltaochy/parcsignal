import { redirect } from "next/navigation";
import { auth, googleEnabled, signIn } from "@/auth";

export const metadata = { title: "Connexion · ParcSignal" };

export default async function ConnexionPage() {
  if (await auth()) redirect("/");

  async function emailSignIn(formData: FormData) {
    "use server";
    await signIn("nodemailer", { email: String(formData.get("email") ?? ""), redirectTo: "/" });
  }

  async function googleSignIn() {
    "use server";
    await signIn("google", { redirectTo: "/" });
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-8 px-5 py-12">
      <header>
        <p className="text-sm font-bold tracking-widest text-moss">{"/// PARCSIGNAL"}</p>
        <h1 className="mt-2 text-3xl font-extrabold">Connexion</h1>
        <p className="mt-2 text-ink/80">Recevez un lien par e-mail. Pas de mot de passe.</p>
      </header>

      <form action={emailSignIn} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 font-semibold">
          Votre e-mail
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder="vous@garage.re"
            className="min-h-14 rounded-2xl border-2 border-ink bg-white px-4 text-lg font-normal"
          />
        </label>
        <button type="submit" className="btn-primary">
          Recevoir mon lien
        </button>
      </form>

      {googleEnabled && (
        <form action={googleSignIn}>
          <button type="submit" className="btn-ghost">
            Continuer avec Google
          </button>
        </form>
      )}
    </main>
  );
}
