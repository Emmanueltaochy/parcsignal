import Link from "next/link";
import { db } from "@/lib/db";
import { requireVehicle } from "@/server/vehicle";
import { listAssets } from "@/server/assets";
import { listPhotos } from "@/server/photos";
import { parseGarageSettings } from "@/domain/garage/settings";
import { visualLabels } from "@/domain/render/labels";
import type { Violation } from "@/domain/text/rules";
import { vehicleFacts } from "@/server/vehicle";
import { services } from "@/lib/env";
import { AutoRefresh } from "./AutoRefresh";
import { TextEditor } from "./TextEditor";
import { generateAction, movePhotoAction, validateAction, videoAction } from "./actions";
import { expireStalledAssets } from "@/server/studio";
import { garageAccess } from "@/server/billing";
import { can } from "@/domain/billing/access";
import { bannerVariants, resolveBannerStyle } from "@/domain/render/bannerStyles";
import { BannerPicker } from "./BannerPicker";

export const metadata = { title: "Vérification · ParcSignal" };

const ERRORS: Record<string, string> = {
  missing: "La fiche est incomplète : complétez-la avant de créer les supports.",
  "no-photo": "Il faut au moins la photo de la vue bannière (avant droit ou avant gauche).",
  quota: "Quota du mois atteint : changez de formule pour créer les supports de ce VO.",
  "pas-pret": "Les supports ne sont pas encore tous prêts.",
  abonnement: "Votre essai ou votre abonnement est terminé : choisissez une formule pour créer de nouveaux supports.",
  "video-formule": "La vidéo est incluse à partir de la formule Pro.",
  "video-pas-pret": "Créez d’abord les supports : la vidéo est montée à partir d’eux.",
  regles: "Le texte enfreint une règle du garage : corrigez-le avant de valider.",
};

export default async function StudioPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string; valide?: string }> }) {
  const { id } = await params;
  const { erreur, valide } = await searchParams;
  const { vehicle, membership } = await requireVehicle(id, "publish");
  const garage = await db.garage.findUniqueOrThrow({ where: { id: vehicle.garageId }, include: { brand: true } });
  const settings = parseGarageSettings(garage.settings);
  await expireStalledAssets(vehicle.id);
  const [assets, photos, listing] = await Promise.all([
    listAssets(vehicle.id, (vehicle.plate ?? vehicle.model).toLowerCase()),
    listPhotos(vehicle.id),
    db.listingText.findUnique({ where: { vehicleId: vehicle.id } }),
  ]);
  const l = visualLabels(vehicleFacts(vehicle));
  const pending = assets.some((a) => a.status === "PENDING" || a.status === "RUNNING");
  // La vidéo est facultative : elle ne bloque jamais la validation.
  const supports = assets.filter((a) => a.kind !== "VIDEO");
  const supportsPending = supports.some((a) => a.status === "PENDING" || a.status === "RUNNING");
  const failed = supports.filter((a) => a.status === "FAILED");
  const banners = assets.filter((a) => a.kind === "BANNER");
  const carousel = assets.filter((a) => a.kind === "CAROUSEL_ITEM");
  const storyAsset = assets.find((a) => a.kind === "STORY");
  const posterAsset = assets.find((a) => a.kind === "POSTER_PDF");
  const videoAsset = assets.find((a) => a.kind === "VIDEO");
  const videoAllowed = can.video(await garageAccess(garage.id));
  const violations = (listing?.ruleViolations ?? []) as unknown as Violation[];
  const picker = (
    <BannerPicker
      vehicleId={vehicle.id}
      selected={resolveBannerStyle(vehicle.bannerStyle, garage.brand?.bannerStyle)}
      garageDefault={resolveBannerStyle(null, garage.brand?.bannerStyle)}
      landscape={bannerVariants(garage.brand?.templateSlug ?? "generic")[0] === "landscape"}
      isOwner={membership.role === "OWNER"}
      generated={assets.length > 0}
    />
  );
  const label = (v: string | null) => settings.views.find((x) => x.id === v)?.label ?? "Photo";

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6">
      <AutoRefresh active={pending} />
      <header>
        <Link href={`/vo/${vehicle.id}`} className="inline-flex min-h-12 items-center font-semibold underline">
          ← Fiche
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold">{l.title}</h1>
        <p className="mt-2 flex flex-wrap gap-x-6 text-3xl font-extrabold">
          <span>{l.price ?? "Prix ?"}</span>
          <span>{l.km ?? "Km ?"}</span>
        </p>
      </header>

      {erreur && ERRORS[erreur] && (
        <p role="alert" className="rounded-2xl bg-alert p-4 font-semibold text-white">
          {ERRORS[erreur]}
          {(erreur === "quota" || erreur === "abonnement") && (
            <>
              {" "}
              <Link href="/abonnement" className="underline">
                Changer de formule
              </Link>
            </>
          )}
        </p>
      )}
      {valide && (
        <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">
          ✓ Validé. Vous pouvez publier ou télécharger les supports.
        </p>
      )}

      {assets.length === 0 ? (
        <section className="flex flex-col gap-3 rounded-2xl border-2 border-line bg-white p-4">
          <p>Bannière, carrousel, story, affichette et texte sont créés en une fois. Le VO compte alors dans le quota du mois.</p>
          {photos.length > 0 && picker}
          <form action={generateAction.bind(null, vehicle.id)}>
            <button className="btn btn-primary w-full text-lg">Créer les supports</button>
          </form>
        </section>
      ) : (
        <>
          {supportsPending && (
            <p role="status" className="rounded-2xl bg-mist p-4 font-semibold">
              Création en cours… {supports.filter((a) => a.status === "DONE").length} / {supports.length} prêts
            </p>
          )}
          {failed.length > 0 && (
            <div role="alert" className="rounded-2xl bg-alert p-4 font-semibold text-white">
              {failed.length} support(s) en échec.
              {failed[0]?.error && <span className="mt-1 block text-sm font-normal opacity-90">Détail : {failed[0].error}</span>}
              <form action={generateAction.bind(null, vehicle.id)} className="mt-2">
                <button className="underline">Réessayer</button>
              </form>
            </div>
          )}
          {settings.maskPlates && services.ai !== "live" && (
            <p className="rounded-2xl bg-amber-200 p-4 font-semibold">Plaques masquées : option active, mais le masquage automatique demande la clé IA. Les plaques restent visibles.</p>
          )}

          <section id="banniere" aria-label="Bannière" className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold">Bannière</h2>
            {picker}
            {banners.map((b) =>
              b.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={b.id} src={b.url} alt={`Bannière ${b.variant}`} className="w-full rounded-2xl border-2 border-line" />
              ) : (
                <div key={b.id} className="flex aspect-[4/5] items-center justify-center rounded-2xl bg-mist font-semibold">
                  {b.status === "FAILED" ? "Échec" : "En préparation…"}
                </div>
              ),
            )}
          </section>

          <section aria-label="Carrousel" className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold">Carrousel</h2>
            <p className="text-moss">La bannière ouvre le carrousel. Changez l’ordre des photos avec les flèches.</p>
            <ol className="flex flex-col gap-2">
              {photos.slice(0, Math.max(0, settings.carouselMax - 1)).map((p, i, arr) => {
                const item = carousel.find((c) => c.variant.endsWith(p.id));
                return (
                  <li key={p.id} className="flex items-center gap-3 rounded-2xl border-2 border-line bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item?.url ?? p.thumbUrl} alt={label(p.view)} className="h-20 w-16 rounded-lg object-cover" />
                    <span className="flex-1 font-semibold">
                      {i + 2}. {label(p.view)}
                    </span>
                    <form action={movePhotoAction.bind(null, vehicle.id, p.id, -1)}>
                      <button className="btn btn-ghost min-h-12 px-4" disabled={i === 0} aria-label={`Monter ${label(p.view)}`}>
                        ↑
                      </button>
                    </form>
                    <form action={movePhotoAction.bind(null, vehicle.id, p.id, 1)}>
                      <button className="btn btn-ghost min-h-12 px-4" disabled={i === arr.length - 1} aria-label={`Descendre ${label(p.view)}`}>
                        ↓
                      </button>
                    </form>
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-label="Texte" className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold">Texte</h2>
            {listing ? (
              <TextEditor vehicleId={vehicle.id} body={listing.body} violations={violations} edited={listing.editedByUser} />
            ) : (
              <p>En préparation…</p>
            )}
          </section>

          <section aria-label="Story" className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold">Story</h2>
            {storyAsset?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={storyAsset.url} alt="Story" className="mx-auto w-2/3 rounded-2xl border-2 border-line" />
            ) : (
              <p>En préparation…</p>
            )}
          </section>

          <section aria-label="Affichette" className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold">Affichette</h2>
            {posterAsset?.url ? (
              <a href={posterAsset.url} target="_blank" className="btn btn-ghost">
                Ouvrir l’affichette (PDF A4)
              </a>
            ) : (
              <p>En préparation…</p>
            )}
          </section>

          <section id="video" aria-label="Vidéo" className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold">Vidéo</h2>
            {!videoAllowed ? (
              <p className="text-moss">Vidéo verticale (Reels, stories) incluse à partir de la formule Pro.</p>
            ) : videoAsset?.url ? (
              <>
                <video src={videoAsset.url} controls playsInline muted className="mx-auto w-2/3 rounded-2xl border-2 border-line" aria-label="Vidéo verticale" />
                <form action={videoAction.bind(null, vehicle.id)}>
                  <button className="btn btn-ghost w-full">Refaire la vidéo</button>
                </form>
              </>
            ) : videoAsset && videoAsset.status !== "FAILED" ? (
              <p>Montage en cours…</p>
            ) : (
              <form action={videoAction.bind(null, vehicle.id)} className="flex flex-col gap-2">
                <p className="text-moss">10 à 20 secondes, format vertical, sans musique : ajoutez-en une dans Instagram ou TikTok.</p>
                <button className="btn btn-ghost w-full" disabled={pending}>
                  Créer la vidéo
                </button>
              </form>
            )}
          </section>

          <section className="flex flex-col gap-3 border-t-2 border-line pt-6">
            {vehicle.validatedAt ? (
              <p className="font-semibold text-moss">✓ Validé le {vehicle.validatedAt.toLocaleDateString("fr-FR")}</p>
            ) : (
              <form action={validateAction.bind(null, vehicle.id)}>
                <button className="btn btn-accent w-full text-xl" disabled={supportsPending || failed.length > 0 || violations.length > 0}>
                  Tout est bon ✓
                </button>
              </form>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Link href={`/vo/${vehicle.id}/publier`} className={`btn ${vehicle.validatedAt ? "btn-primary" : "btn-ghost pointer-events-none opacity-50"}`} aria-disabled={!vehicle.validatedAt}>
                Publier
              </Link>
              <Link href={`/vo/${vehicle.id}/telechargements`} className="btn btn-ghost">
                Téléchargements
              </Link>
              <Link href={`/vo/${vehicle.id}/kits?canal=leboncoin`} className="btn btn-ghost">
                Kit Leboncoin
              </Link>
              <Link href={`/vo/${vehicle.id}/kits?canal=marketplace`} className="btn btn-ghost">
                Kit Marketplace
              </Link>
            </div>
            <form action={generateAction.bind(null, vehicle.id)}>
              <button className="btn btn-ghost w-full">Refaire les supports</button>
            </form>
          </section>
        </>
      )}
    </main>
  );
}
