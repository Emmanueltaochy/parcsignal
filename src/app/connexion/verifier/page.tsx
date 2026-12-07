export const metadata = { title: "Vérifiez vos e-mails · ParcSignal" };

export default function VerifierPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-5 py-12">
      <h1 className="text-3xl font-extrabold">Regardez vos e-mails</h1>
      <p>Nous venons d’envoyer un lien de connexion. Touchez-le depuis ce téléphone.</p>
      <p className="text-ink/70">Rien reçu ? Vérifiez les indésirables, ou recommencez dans une minute.</p>
    </main>
  );
}
