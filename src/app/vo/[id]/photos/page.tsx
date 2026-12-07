import Link from "next/link";
import { db } from "@/lib/db";
import { requireVehicle } from "@/server/vehicle";
import { listPhotos } from "@/server/photos";
import { parseGarageSettings } from "@/domain/garage/settings";
import { alertText, reviewPhotos } from "@/domain/photo/review";
import { PhotoShoot } from "./PhotoShoot";

export const metadata = { title: "Photos · ParcSignal" };

export default async function PhotosPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ vue?: string }> }) {
  const { id } = await params;
  const { vue } = await searchParams;
  const { vehicle } = await requireVehicle(id);
  const garage = await db.garage.findUniqueOrThrow({ where: { id: vehicle.garageId } });
  const settings = parseGarageSettings(garage.settings);
  const photos = await listPhotos(vehicle.id);
  const label = (v: string | null) => settings.views.find((x) => x.id === v)?.label ?? "Photo";
  const raw = reviewPhotos(settings.views, photos);
  const missing = raw.filter((a) => a.kind === "missing");
  const alerts = [
    // Au-delà de deux vues manquantes, une seule ligne : la grille montre lesquelles.
    ...(missing.length > 2
      ? [{ kind: "missing", text: `Il manque ${missing.length} vues obligatoires.`, retake: missing[0]!.view }]
      : missing.map((a) => ({ kind: a.kind, text: alertText(a, label), retake: a.view }))),
    ...raw
      .filter((a) => a.kind !== "missing")
      .map((a) => ({
        kind: a.kind,
        text: alertText(a, label),
        retake: a.kind === "duplicate" ? a.views[1] : a.view,
      })),
  ];
  const title = [vehicle.make, vehicle.model].filter(Boolean).join(" ");

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-6">
      <header>
        <Link href={`/vo/${vehicle.id}`} className="inline-flex min-h-12 items-center font-semibold underline">
          ← Fiche {title}
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold">Photos</h1>
      </header>
      <PhotoShoot
        vehicleId={vehicle.id}
        views={settings.views}
        photos={photos.map((p) => ({ id: p.id, view: p.view, thumbUrl: p.thumbUrl }))}
        alerts={alerts}
        resizeTo={settings.export.keepOriginalPhotos ? null : 2560}
        initialView={vue ?? null}
      />
    </main>
  );
}
