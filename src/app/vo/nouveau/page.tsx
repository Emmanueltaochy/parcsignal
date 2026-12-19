import Link from "next/link";
import { PlateForm } from "./PlateForm";
import { createManual } from "../actions";
import { requirePermission } from "@/lib/session";

export const metadata = { title: "Nouveau VO · ParcSignal" };

export default async function NouveauVoPage() {
  await requirePermission("scan");
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-8">
      <header>
        <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">
          ← Mon parc
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold">Nouveau VO</h1>
        <p className="mt-1 text-ink/80">La plaque remplit la fiche. Vous complétez ensuite le kilométrage et le prix.</p>
      </header>
      <PlateForm />
      <form action={createManual}>
        <button className="min-h-14 w-full font-semibold underline">Pas de plaque ? Remplir la fiche à la main</button>
      </form>
    </main>
  );
}
