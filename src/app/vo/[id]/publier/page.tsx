import Link from "next/link";
import { db } from "@/lib/db";
import { services } from "@/lib/env";
import { requireVehicle } from "@/server/vehicle";
import { metaConnection } from "@/server/publish";
import { garageAccess } from "@/server/billing";
import { can } from "@/domain/billing/access";
import { parseGarageSettings } from "@/domain/garage/settings";
import { CHANNEL_LABELS, formatReunion } from "@/domain/publish/plan";
import { AutoRefresh } from "../studio/AutoRefresh";
import { boostAction, cancelAction, publishAction, retryAction, siteAction } from "./actions";
import { siteState, vehicleSitePath } from "@/domain/site/site";
import { BOOST_DEFAULTS } from "@/domain/ads/boost";
import { BannerToggle } from "./BannerToggle";
import { publicUrl } from "@/lib/publicUrl";

export const metadata = { title: "Publier · ParcSignal" };

const ERRORS: Record<string, string> = {
  "pas-valide": "Validez d’abord les supports (« Tout est bon ✓ »).",
  "aucun-reseau": "Cochez au moins un réseau.",
  "pas-connecte": "Facebook n’est pas connecté.",
  "aucun-canal": "Aucun réseau activé pour ce garage : utilisez les téléchargements.",
  "instagram-absent": "Aucun compte Instagram professionnel n’est relié à la page Facebook.",
  date: "Date invalide ou passée.",
  formule: "La publication automatique est incluse à partir de la formule Pro.",
  "boost-indisponible": "Le boost local n’est pas encore disponible pour votre garage.",
  "boost-valeurs": "Budget, durée ou rayon hors des limites (2 à 50 €/jour, 1 à 14 jours, 5 à 60 km).",
  "boost-publication": "Seule une publication Facebook en ligne peut être boostée.",
  "boost-formule": "Le boost est inclus à partir de la formule Pro.",
};
const STATUS: Record<string, string> = {
  SCHEDULED: "Programmée",
  RUNNING: "En cours…",
  PUBLISHED: "✓ Publiée",
  FAILED: "Échec",
  CANCELLED: "Annulée",
};

/** Heure serveur (page dynamique, rendue à chaque requête). */
function timing(pubs: { status: string; scheduledAt: Date }[]) {
  const now = Date.now();
  return {
    active: pubs.some((p) => p.status === "RUNNING" || (p.status === "SCHEDULED" && p.scheduledAt.getTime() < now + 5 * 60_000)),
    // Valeur min. du champ, en heure de La Réunion (UTC+4).
    minDate: new Date(now + 4 * 3600_000).toISOString().slice(0, 16),
  };
}

export default async function PublishPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string; boost?: string; site?: string }> }) {
  const { id } = await params;
  const { ok, erreur, boost, site } = await searchParams;
  const { vehicle, membership } = await requireVehicle(id, "publish");
  const garage = await db.garage.findUniqueOrThrow({ where: { id: vehicle.garageId } });
  const settings = parseGarageSettings(garage.settings);
  const conn = await metaConnection(garage.id);
  const allowed = can.publish(await garageAccess(garage.id));
  const pubs = await db.publication.findMany({
    where: { vehicleId: vehicle.id, status: { not: "CANCELLED" } },
    orderBy: [{ createdAt: "desc" }, { scheduledAt: "asc" }],
    take: 12,
    include: { boosts: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  const { active, minDate } = timing(pubs);
  const networks = [settings.channels.instagram && "Instagram", settings.channels.facebook && "Facebook"].filter(Boolean).join(" et ");
  const siteLive = garage.siteEnabled && siteState(vehicle, new Date()) !== null;
  const sitePath = vehicleSitePath(garage.slug, vehicle);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-6">
      <AutoRefresh active={active} />
      <Link href={`/vo/${vehicle.id}/studio`} className="inline-flex min-h-12 items-center font-semibold underline">
        ← Vérification
      </Link>
      <h1 className="text-3xl font-extrabold">Publier</h1>
      {services.meta !== "live" && <p className="rounded-2xl bg-mist p-4">Mode démo : la publication est simulée, rien ne part sur les réseaux.</p>}
      {erreur && ERRORS[erreur] && (
        <p role="alert" className="rounded-2xl bg-alert p-4 font-semibold text-white">
          {ERRORS[erreur]}{" "}
          {(erreur === "pas-connecte" || erreur === "instagram-absent") && membership.role === "OWNER" && (
            <Link href="/reglages/meta" className="underline">
              Connecter Facebook
            </Link>
          )}
        </p>
      )}
      {boost && <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">✓ Boost lancé{services.meta !== "live" ? " (simulé)" : ""}.</p>}
      {ok && <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">✓ C’est parti. Suivez l’état ci-dessous.</p>}
      {site === "1" && <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">✓ En ligne sur votre site.</p>}

      <section aria-label="Où publier" className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Où publier ce VO ?</h2>
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-line bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">Site du garage</span>
            <span className={siteLive ? "font-bold text-moss" : "text-moss"}>{siteLive ? "✓ En ligne" : vehicle.onSite ? "Masqué" : "Pas en ligne"}</span>
          </div>
          {!garage.siteEnabled ? (
            <p className="text-sm text-moss">Le site du garage est désactivé dans les réglages.</p>
          ) : !vehicle.validatedAt ? (
            <p className="text-sm text-moss">Disponible après la validation des supports.</p>
          ) : vehicle.onSite ? (
            <div className="grid grid-cols-2 gap-2">
              <a href={publicUrl(sitePath)} target="_blank" rel="noopener" className="btn btn-ghost">
                Voir la fiche
              </a>
              <form action={siteAction.bind(null, vehicle.id, false)}>
                <button className="btn btn-ghost">Retirer du site</button>
              </form>
            </div>
          ) : (
            <form action={siteAction.bind(null, vehicle.id, true)}>
              <button className="btn btn-primary">Mettre en ligne sur le site</button>
            </form>
          )}
          {garage.siteEnabled && <BannerToggle vehicleId={vehicle.id} target="site" on={vehicle.bannerOnSite} label="Bannière sur le site" />}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link href={`/vo/${vehicle.id}/kits?canal=leboncoin`} className="btn btn-ghost">
            Leboncoin (à copier)
          </Link>
          <Link href={`/vo/${vehicle.id}/kits?canal=marketplace`} className="btn btn-ghost">
            Marketplace (à copier)
          </Link>
        </div>
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-line bg-white p-4">
          <span className="font-semibold">Réseaux sociaux</span>
          <BannerToggle vehicleId={vehicle.id} target="social" on={vehicle.bannerOnSocial} label="Bannière sur les réseaux" />
          <span className="text-sm text-moss">{vehicle.bannerOnSocial ? "La bannière ouvre le carrousel, puis les photos." : "Le carrousel ne montre que les photos."}</span>
        </div>
      </section>

      {!vehicle.validatedAt ? (
        <p className="rounded-2xl border-2 border-line bg-white p-4">
          Rien ne part sans votre validation : vérifiez les supports puis appuyez sur « Tout est bon ✓ ».
        </p>
      ) : !allowed ? (
        <p className="rounded-2xl border-2 border-line bg-white p-4">
          La publication automatique sur Instagram et Facebook est incluse à partir de la formule Pro. En attendant, utilisez les{" "}
          <Link href={`/vo/${vehicle.id}/telechargements`} className="font-semibold underline">
            téléchargements
          </Link>
          .{" "}
          {membership.role === "OWNER" && (
            <Link href="/abonnement" className="font-semibold underline">
              Changer de formule
            </Link>
          )}
        </p>
      ) : !networks ? (
        <p>Ce garage ne publie sur aucun réseau. Utilisez les téléchargements et les kits.</p>
      ) : !conn || conn.status !== "active" ? (
        <p className="rounded-2xl border-2 border-line bg-white p-4">
          {conn ? "La connexion Facebook a expiré." : "Facebook n’est pas encore connecté."}{" "}
          {membership.role === "OWNER" ? (
            <Link href="/reglages/meta" className="font-semibold underline">
              Connecter Facebook
            </Link>
          ) : (
            "Demandez au responsable du garage de le connecter."
          )}
        </p>
      ) : (
        <form action={publishAction.bind(null, vehicle.id)} className="flex flex-col gap-3 rounded-2xl border-2 border-line bg-white p-4">
          <p className="font-semibold">Carrousel, puis story {settings.storyDelayMinutes} min après, sur :</p>
          {settings.channels.instagram && (
            <label className="flex min-h-12 items-center gap-3">
              <input type="checkbox" name="instagram" defaultChecked className="h-6 w-6" /> Instagram
            </label>
          )}
          {settings.channels.facebook && (
            <label className="flex min-h-12 items-center gap-3">
              <input type="checkbox" name="facebook" defaultChecked className="h-6 w-6" /> Page Facebook
            </label>
          )}
          <label className="flex min-h-12 items-center gap-3">
            <input type="radio" name="quand" value="maintenant" defaultChecked className="h-6 w-6" /> Maintenant
          </label>
          <label className="flex min-h-12 items-center gap-3">
            <input type="radio" name="quand" value="programmer" className="h-6 w-6" /> Programmer (heure de La Réunion)
          </label>
          <label htmlFor="pub-date" className="sr-only">
            Date et heure
          </label>
          <input id="pub-date" type="datetime-local" name="date" min={minDate} className="min-h-12 rounded-xl border-2 border-ink px-3" />
          <button className="btn btn-primary text-lg">Publier</button>
        </form>
      )}

      {pubs.length > 0 && (
        <section aria-label="Publications" className="flex flex-col gap-2">
          <h2 id="suivi" className="text-xl font-bold">Suivi</h2>
          <ul aria-labelledby="suivi" className="flex flex-col gap-2">
            {pubs.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 rounded-2xl border-2 border-line bg-white p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{CHANNEL_LABELS[p.channel]}</span>
                  <span className={p.status === "FAILED" ? "font-bold text-alert" : "font-semibold"}>{STATUS[p.status]}</span>
                </div>
                <span className="text-sm text-moss">{formatReunion(p.scheduledAt)}</span>
                {p.lastError && p.status !== "PUBLISHED" && <span className="text-sm">{p.lastError}</span>}
                {p.permalink && (
                  <a href={p.permalink} target="_blank" rel="noopener" className="underline">
                    Voir la publication
                  </a>
                )}
                {p.channel === "FACEBOOK_FEED" && p.status === "PUBLISHED" && allowed && (
                  p.boosts[0] ? (
                    <span className="text-sm font-semibold">
                      Boost : {p.boosts[0].dailyBudgetCents / 100} €/jour, {p.boosts[0].days} j, {p.boosts[0].radiusKm} km · {p.boosts[0].status === "active" ? "en cours" : p.boosts[0].status}
                    </span>
                  ) : services.meta === "live" ? (
                    <span className="text-sm text-moss">Boost local autour du garage : bientôt disponible.</span>
                  ) : (
                    <details className="rounded-xl bg-mist p-3">
                      <summary className="min-h-10 cursor-pointer font-semibold">Booster autour du garage</summary>
                      <form action={boostAction.bind(null, vehicle.id, p.id)} className="mt-2 grid grid-cols-3 gap-2">
                        <label className="flex flex-col text-sm">
                          € / jour
                          <input name="dailyBudgetEur" type="number" inputMode="numeric" min={2} max={50} defaultValue={BOOST_DEFAULTS.dailyBudgetEur} className="min-h-12 rounded-xl border-2 border-ink px-2" />
                        </label>
                        <label className="flex flex-col text-sm">
                          Jours
                          <input name="days" type="number" inputMode="numeric" min={1} max={14} defaultValue={BOOST_DEFAULTS.days} className="min-h-12 rounded-xl border-2 border-ink px-2" />
                        </label>
                        <label className="flex flex-col text-sm">
                          Rayon (km)
                          <input name="radiusKm" type="number" inputMode="numeric" min={5} max={60} defaultValue={BOOST_DEFAULTS.radiusKm} className="min-h-12 rounded-xl border-2 border-ink px-2" />
                        </label>
                        <button className="btn btn-primary col-span-3">Booster (simulé)</button>
                      </form>
                    </details>
                  )
                )}
                {p.status === "FAILED" && (
                  <form action={retryAction.bind(null, vehicle.id, p.id)}>
                    <button className="btn btn-ghost w-full">Réessayer</button>
                  </form>
                )}
                {p.status === "SCHEDULED" && (
                  <form action={cancelAction.bind(null, vehicle.id, p.id)}>
                    <button className="btn btn-ghost w-full">Annuler</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
