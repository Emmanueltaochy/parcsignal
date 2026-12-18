import Link from "next/link";
import { requireOwner } from "@/lib/session";
import { sitePath } from "@/domain/site/site";
import { publicUrl } from "@/lib/publicUrl";
import { saveSiteAction } from "./actions";

export const metadata = { title: "Site du garage · ParcSignal" };

export default async function SiteSettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { garage } = await requireOwner();
  const { ok, erreur } = await searchParams;
  const field = "min-h-14 rounded-2xl border-2 border-ink bg-white px-3 text-lg";
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/reglages" className="inline-flex min-h-12 items-center font-semibold underline">
        ← Réglages
      </Link>
      <h1 className="text-3xl font-extrabold">Site du garage</h1>
      <p>
        Chaque VO que vous mettez en ligne apparaît sur votre site, avec ses photos, sa vidéo et ses caractéristiques. Les visiteurs vous appellent, vous écrivent
        sur WhatsApp ou demandent à être rappelés : tout arrive dans <Link href="/prospects" className="font-semibold underline">Prospects</Link>.
      </p>
      <a href={publicUrl(sitePath(garage.slug))} target="_blank" rel="noopener" className="btn btn-accent">
        Voir mon site
      </a>
      <p className="text-center text-sm text-moss">
        Adresse à partager : <strong className="break-all">{publicUrl(sitePath(garage.slug)).replace(/^https?:\/\//, "")}</strong>
      </p>
      <Link href="/reglages/site/pages" className="btn btn-ghost">
        Pages du site (présentation, financement, contact…)
      </Link>
      {ok && <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">✓ Enregistré.</p>}
      {erreur && (
        <p role="alert" className="rounded-2xl bg-alert p-4 font-semibold text-white">
          {erreur === "whatsapp" ? "Numéro WhatsApp invalide." : "Adresse e-mail invalide."}
        </p>
      )}
      <form action={saveSiteAction} className="flex flex-col gap-4">
        <label className="flex min-h-12 items-center gap-3 text-lg font-semibold">
          <input type="checkbox" name="siteEnabled" defaultChecked={garage.siteEnabled} className="h-6 w-6" /> Site en ligne
        </label>
        <label className="flex flex-col gap-1 font-semibold">
          Numéro WhatsApp du garage
          <input name="whatsapp" type="tel" inputMode="tel" defaultValue={garage.whatsapp ?? ""} placeholder={garage.phone ?? "0692 12 34 56"} className={field} />
          <span className="text-sm font-normal text-moss">Vide : le numéro de téléphone du garage est utilisé.</span>
        </label>
        <label className="flex flex-col gap-1 font-semibold">
          E-mail qui reçoit les demandes
          <input name="publicEmail" type="email" defaultValue={garage.publicEmail ?? ""} className={field} />
        </label>
        <button className="btn btn-primary">Enregistrer</button>
      </form>
    </main>
  );
}
