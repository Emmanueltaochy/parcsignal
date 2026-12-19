import Link from "next/link";
import { requireVehicle } from "@/server/vehicle";
import { listAssets } from "@/server/assets";

export const metadata = { title: "Téléchargements · ParcSignal" };

const NAMES = { BANNER: "Bannière", CAROUSEL_ITEM: "Photo du carrousel", STORY: "Story", POSTER_PDF: "Affichette A4 (PDF)", VIDEO: "Vidéo", CUTOUT: "Détourage" } as const;

export default async function DownloadsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { vehicle } = await requireVehicle(id, "publish");
  const slug = (vehicle.plate ?? vehicle.model).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const assets = (await listAssets(vehicle.id, slug)).filter((a) => a.downloadUrl);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-6">
      <Link href={`/vo/${vehicle.id}/studio`} className="inline-flex min-h-12 items-center font-semibold underline">
        ← Vérification
      </Link>
      <h1 className="text-3xl font-extrabold">Téléchargements</h1>
      {assets.length === 0 ? (
        <p>Aucun support prêt pour l’instant.</p>
      ) : (
        <>
          <a href={`/api/vo/${vehicle.id}/zip`} className="btn btn-primary text-lg" download>
            Tout télécharger (ZIP)
          </a>
          <ul className="flex flex-col gap-2">
            {assets.map((a) => (
              <li key={a.id}>
                <a href={a.downloadUrl!} download={a.downloadName} className="flex min-h-14 items-center justify-between rounded-2xl border-2 border-line bg-white px-4 font-semibold">
                  <span>
                    {NAMES[a.kind]} {a.kind === "BANNER" && a.variant !== "default" ? `(${a.variant.replace("x", ":")})` : ""}
                  </span>
                  <span aria-hidden>⬇</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
