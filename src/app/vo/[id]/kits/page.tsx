import Link from "next/link";
import { db } from "@/lib/db";
import { requireVehicle } from "@/server/vehicle";
import { listAssets } from "@/server/assets";
import { CopyButton, SharePhotos } from "./CopyButton";

export const metadata = { title: "Kit annonce · ParcSignal" };

const CHANNELS = {
  leboncoin: { name: "Leboncoin", url: "https://www.leboncoin.fr/deposer-une-annonce", photos: 10 },
  marketplace: { name: "Facebook Marketplace", url: "https://www.facebook.com/marketplace/create/vehicle", photos: 10 },
} as const;

/**
 * Kit de copie : ParcSignal ne publie pas sur Leboncoin ni Marketplace (pas d'API ouverte,
 * automatisation interdite par leurs conditions). Le vendeur copie-colle titre et texte.
 */
export default async function KitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ canal?: string }> }) {
  const { id } = await params;
  const { canal } = await searchParams;
  const c = CHANNELS[canal === "marketplace" ? "marketplace" : "leboncoin"];
  const { vehicle } = await requireVehicle(id, "publish");
  const listing = await db.listingText.findUnique({ where: { vehicleId: vehicle.id } });
  const slug = (vehicle.plate ?? vehicle.model).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const photos = (await listAssets(vehicle.id, slug)).filter((a) => (a.kind === "BANNER" || a.kind === "CAROUSEL_ITEM") && a.url).slice(0, c.photos);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-6">
      <Link href={`/vo/${vehicle.id}/studio`} className="inline-flex min-h-12 items-center font-semibold underline">
        ← Vérification
      </Link>
      <h1 className="text-3xl font-extrabold">Kit {c.name}</h1>
      <p className="text-moss">ParcSignal ne publie pas sur {c.name} : copiez le titre et le texte, puis ajoutez les photos dans l’appli.</p>
      {!listing?.marketTitle ? (
        <p>Créez d’abord les supports.</p>
      ) : (
        <>
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-line bg-white p-4">
            <h2 className="font-bold">1. Titre ({listing.marketTitle.length} caractères)</h2>
            <p className="text-lg font-semibold">{listing.marketTitle}</p>
            <CopyButton text={listing.marketTitle} label="Copier le titre" />
          </section>
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-line bg-white p-4">
            <h2 className="font-bold">2. Description</h2>
            <pre className="whitespace-pre-wrap font-sans">{listing.marketBody}</pre>
            <CopyButton text={listing.marketBody ?? ""} label="Copier la description" />
          </section>
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-line bg-white p-4">
            <h2 className="font-bold">3. Photos ({photos.length})</h2>
            <SharePhotos urls={photos.map((p) => p.url!)} names={photos.map((p) => p.downloadName)} />
            <a href={`/api/vo/${vehicle.id}/zip`} className="btn btn-ghost">
              Tout télécharger (ZIP)
            </a>
          </section>
          <a href={c.url} target="_blank" rel="noopener" className="btn btn-accent text-lg">
            Ouvrir {c.name}
          </a>
        </>
      )}
    </main>
  );
}
