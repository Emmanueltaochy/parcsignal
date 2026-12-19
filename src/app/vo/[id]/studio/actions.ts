"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireVehicle } from "@/server/vehicle";
import { requestGeneration, requestVideo, saveEditedListing } from "@/server/studio";
import type { Violation } from "@/domain/text/rules";
import { isBannerStyle } from "@/domain/render/bannerStyles";

const path = (id: string) => `/vo/${id}/studio`;

export async function generateAction(vehicleId: string) {
  const { vehicle } = await requireVehicle(vehicleId, "publish");
  const res = await requestGeneration(vehicle.id);
  if ("error" in res) redirect(`${path(vehicle.id)}?erreur=${res.error}`);
  redirect(path(vehicle.id));
}

export interface TextState {
  saved?: boolean;
  violations?: Violation[];
}

export async function saveTextAction(_prev: TextState, form: FormData): Promise<TextState> {
  const { vehicle } = await requireVehicle(String(form.get("vehicleId")));
  const body = String(form.get("body") ?? "").replace(/\r\n/g, "\n").trim();
  const check = await saveEditedListing(vehicle.id, body);
  await db.vehicle.update({ where: { id: vehicle.id }, data: { validatedAt: null } });
  revalidatePath(path(vehicle.id));
  return { saved: true, violations: check.violations };
}

export async function resetTextAction(vehicleId: string) {
  const { vehicle } = await requireVehicle(vehicleId, "publish");
  const lt = await db.listingText.findUnique({ where: { vehicleId: vehicle.id } });
  if (lt) await saveEditedListing(vehicle.id, lt.generatedBody);
  revalidatePath(path(vehicle.id));
}

/** Déplace une photo dans le carrousel (échange avec sa voisine), puis refait les supports concernés. */
export async function movePhotoAction(vehicleId: string, photoId: string, dir: -1 | 1) {
  const { vehicle } = await requireVehicle(vehicleId, "publish");
  const photos = await db.photo.findMany({ where: { vehicleId: vehicle.id, NOT: { storageKey: "" } }, orderBy: { position: "asc" } });
  const i = photos.findIndex((p) => p.id === photoId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= photos.length) return;
  const a = photos[i]!;
  const b = photos[j]!;
  // positions distinctes garanties : on renumérote toute la liste
  const order = photos.map((p) => p.id);
  order[i] = b.id;
  order[j] = a.id;
  await db.$transaction(order.map((id, k) => db.photo.update({ where: { id }, data: { position: k } })));
  await requestGeneration(vehicle.id);
  revalidatePath(path(vehicle.id));
}

export async function validateAction(vehicleId: string) {
  const { vehicle, userId } = await requireVehicle(vehicleId, "publish");
  const [pending, lt] = await Promise.all([
    db.asset.count({ where: { vehicleId: vehicle.id, status: { not: "DONE" }, kind: { not: "VIDEO" } } }),
    db.listingText.findUnique({ where: { vehicleId: vehicle.id } }),
  ]);
  const violations = (lt?.ruleViolations ?? []) as unknown[];
  if (pending > 0 || !lt) redirect(`${path(vehicle.id)}?erreur=pas-pret`);
  if (violations.length > 0) redirect(`${path(vehicle.id)}?erreur=regles`);
  await db.vehicle.update({
    where: { id: vehicle.id },
    data: { validatedAt: new Date(), validatedById: userId, status: vehicle.status === "DRAFT" ? "READY" : vehicle.status },
  });
  await db.auditLog.create({ data: { garageId: vehicle.garageId, userId, action: "vehicle.validate", entity: "Vehicle", entityId: vehicle.id, data: {} } });
  redirect(`${path(vehicle.id)}?valide=1`);
}

export async function videoAction(vehicleId: string) {
  const { vehicle } = await requireVehicle(vehicleId, "publish");
  const res = await requestVideo(vehicle.id);
  if ("error" in res) redirect(`${path(vehicle.id)}?erreur=video-${res.error}`);
  redirect(`${path(vehicle.id)}?video=1`);
}

/** Choix du style de bannière pour ce VO ; « par défaut » le retient aussi pour les prochains VO du garage. */
export async function bannerStyleAction(vehicleId: string, style: string, asDefault: boolean) {
  const { vehicle, membership } = await requireVehicle(vehicleId, "publish");
  if (!isBannerStyle(style)) redirect(path(vehicle.id));
  await db.vehicle.update({ where: { id: vehicle.id }, data: { bannerStyle: style } });
  if (asDefault && membership.role === "OWNER") await db.brand.updateMany({ where: { garageId: vehicle.garageId }, data: { bannerStyle: style } });
  // Supports déjà créés : on refait la bannière (le reste est en cache) et le VO repasse en vérification.
  if (vehicle.generatedAt) {
    const res = await requestGeneration(vehicle.id);
    if ("error" in res) redirect(`${path(vehicle.id)}?erreur=${res.error}`);
  }
  redirect(`${path(vehicle.id)}?style=${style}#banniere`);
}
