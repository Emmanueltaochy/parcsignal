import Link from "next/link";
import { db } from "@/lib/db";
import { garageFacts, requireVehicle, vehicleFacts } from "@/server/vehicle";
import { FIELD_LABELS, missingForGeneration } from "@/domain/vehicle/readiness";
import { parseGarageSettings } from "@/domain/garage/settings";
import { VehicleForm } from "./VehicleForm";
import { retryPlateLookup, setStatusAction } from "../actions";
import { STATUS_ACTION_LABELS, statusActions } from "@/domain/vehicle/status";
import { vehicleSitePath } from "@/domain/site/site";
import { hasPermission, type Permission } from "@/domain/team/permissions";

const STATUS_LABELS = {
  DRAFT: "Brouillon",
  READY: "Prêt",
  PUBLISHED: "En ligne",
  RESERVED: "Réservé",
  SOLD: "Vendu",
  ARCHIVED: "Archivé",
} as const;

export const metadata = { title: "Fiche VO · ParcSignal" };

const NOTICES: Record<string, { tone: "ok" | "warn"; text: string }> = {
  trouvee: {
    tone: "ok",
    text: "Fiche remplie depuis la plaque. Vérifiez la finition : la base SIV se trompe parfois.",
  },
  introuvable: {
    tone: "warn",
    text: "Plaque introuvable dans la base SIV. Remplissez la fiche à la main.",
  },
  existante: {
    tone: "warn",
    text: "Ce véhicule est déjà dans votre parc : voici sa fiche.",
  },
  indisponible: {
    tone: "warn",
    text: "Service plaque indisponible. Remplissez la fiche à la main, ou réessayez plus tard.",
  },
};

export default async function VehiclePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ plaque?: string }>;
}) {
  const { id } = await params;
  const { plaque } = await searchParams;
  const { vehicle, membership } = await requireVehicle(id);
  const may = (p: Permission) => hasPermission(membership, p);
  const garage = await db.garage.findUniqueOrThrow({
    where: { id: vehicle.garageId },
    include: { brand: true, textTemplate: true },
  });
  const facts = vehicleFacts(vehicle);
  const missing = missingForGeneration(
    facts,
    garage.textTemplate?.body ?? "",
    garageFacts(garage),
  );
  const viewCount = parseGarageSettings(garage.settings).views.length;
  const photoCount = await db.photo.count({
    where: { vehicleId: vehicle.id, NOT: { storageKey: "" } },
  });
  const spinKinds = (
    await db.spin.findMany({
      where: { vehicleId: vehicle.id, frameCount: { gt: 0 } },
      select: { kind: true },
    })
  ).map((s) => s.kind);
  const notice = plaque ? NOTICES[plaque] : undefined;
  const title =
    [vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Fiche sans nom";
  const leads = vehicle.onSite
    ? await db.lead.groupBy({
        by: ["kind"],
        where: { vehicleId: vehicle.id },
        _count: true,
      })
    : [];
  const leadCount = (k: string) => leads.find((l) => l.kind === k)?._count ?? 0;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8">
      <header>
        <Link
          href="/"
          className="inline-flex min-h-12 items-center font-semibold underline"
        >
          ← Mon parc
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold">{title}</h1>
        {vehicle.plate && (
          <p className="mt-1 font-mono text-lg font-bold">{vehicle.plate}</p>
        )}
      </header>

      {may("status") && (
        <section
          aria-label="Statut"
          className="flex flex-col gap-3 rounded-2xl border-2 border-line bg-white p-4"
        >
          <p className="text-lg">
            Statut : <strong>{STATUS_LABELS[vehicle.status]}</strong>
          </p>
          <div className="grid grid-cols-2 gap-3">
            {statusActions(vehicle.status).map((a) => (
              <form key={a} action={setStatusAction.bind(null, vehicle.id, a)}>
                <button
                  className={`btn w-full ${a === "sell" ? "btn-accent" : "btn-ghost"}`}
                >
                  {STATUS_ACTION_LABELS[a]}
                </button>
              </form>
            ))}
          </div>
          {vehicle.generatedAt && (
            <p className="text-sm text-moss">
              Réservé ou vendu : la bannière et la story reçoivent un bandeau, à
              valider puis publier si vous le souhaitez.
            </p>
          )}
        </section>
      )}

      {vehicle.onSite && may("stats") && (
        <section
          aria-label="Sur le site"
          className="flex flex-col gap-2 rounded-2xl border-2 border-line bg-white p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Sur le site du garage</h2>
            <a
              href={vehicleSitePath(garage.slug, vehicle)}
              target="_blank"
              rel="noopener"
              className="font-semibold underline"
            >
              Voir
            </a>
          </div>
          <dl className="grid grid-cols-4 gap-2 text-center">
            {[
              ["Vues", vehicle.siteViews],
              ["Appels", leadCount("CALL")],
              ["WhatsApp", leadCount("WHATSAPP")],
              ["Demandes", leadCount("FORM")],
            ].map(([k, n]) => (
              <div key={k} className="rounded-xl bg-mist p-2">
                <dd className="text-2xl font-extrabold">{n}</dd>
                <dt className="text-xs text-moss">{k}</dt>
              </div>
            ))}
          </dl>
        </section>
      )}

      {notice && (
        <div
          role="status"
          className={`rounded-2xl p-4 font-semibold ${notice.tone === "ok" ? "bg-lime" : "bg-amber-200"}`}
        >
          {notice.text}
          {plaque === "indisponible" && vehicle.plate && may("scan") && (
            <form action={retryPlateLookup.bind(null, vehicle.id)} className="mt-3">
              <button className="btn-ghost w-full bg-white">Réessayer la recherche</button>
            </form>
          )}
        </div>
      )}

      <section
        aria-label="Avant de continuer"
        className="rounded-2xl border-2 border-line bg-white p-4"
      >
        {missing.length === 0 ? (
          <p className="font-semibold text-moss">
            ✓ Fiche complète. Prochaine étape : les photos.
          </p>
        ) : (
          <p>
            <strong>À compléter :</strong>{" "}
            {missing.map((f) => FIELD_LABELS[f]).join(", ")}
          </p>
        )}
        <Link
          href={`/vo/${vehicle.id}/photos`}
          className={`btn mt-3 w-full ${missing.length === 0 ? "btn-primary" : "btn-ghost"}`}
        >
          Photos ({photoCount}/{viewCount})
        </Link>
        <Link
          href={`/vo/${vehicle.id}/360`}
          className="btn btn-ghost mt-3 w-full"
        >
          {spinKinds.length > 0
            ? `Vue 360° ✓ (${spinKinds.includes("INTERIOR") ? "extérieur + intérieur" : "extérieur"})`
            : "Vue 360° (une vidéo de 30 s)"}
        </Link>
        {photoCount > 0 && missing.length === 0 && may("publish") && (
          <Link
            href={`/vo/${vehicle.id}/studio`}
            className="btn btn-ghost mt-3 w-full"
          >
            Supports et publication
          </Link>
        )}
      </section>

      <VehicleForm
        id={vehicle.id}
        initial={{
          make: vehicle.make,
          model: vehicle.model,
          engine: vehicle.engine ?? "",
          trim: vehicle.trim ?? "",
          year: vehicle.year?.toString() ?? "",
          firstRegistration: facts.firstRegistration
            ? String(facts.firstRegistration)
            : "",
          energy: vehicle.energy ?? "",
          fiscalPower: vehicle.fiscalPower?.toString() ?? "",
          powerHp: vehicle.powerHp?.toString() ?? "",
          gearbox: vehicle.gearbox ?? "",
          gears: vehicle.gears?.toString() ?? "",
          seats: vehicle.seats?.toString() ?? "",
          color: vehicle.color ?? "",
          mileage: vehicle.mileage?.toString() ?? "",
          priceEur:
            vehicle.priceCents != null ? String(vehicle.priceCents / 100) : "",
          strikePriceEur:
            vehicle.strikePriceCents != null
              ? String(vehicle.strikePriceCents / 100)
              : "",
          options: vehicle.options,
          optionsFreeText: vehicle.optionsFreeText ?? "",
        }}
        missing={missing}
      />
    </main>
  );
}
