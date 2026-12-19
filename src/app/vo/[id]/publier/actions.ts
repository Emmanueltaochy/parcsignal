"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireVehicle } from "@/server/vehicle";
import { parseReunionLocal } from "@/domain/publish/plan";
import { cancelPublication, retryPublication, schedulePublications } from "@/server/publish";
import { boostPublication } from "@/server/boost";

const path = (id: string) => `/vo/${id}/publier`;

export async function publishAction(vehicleId: string, form: FormData) {
  const { userId, vehicle } = await requireVehicle(vehicleId, "publish");
  const when = form.get("quand") === "programmer" ? parseReunionLocal(String(form.get("date") ?? "")) : new Date();
  if (!when) redirect(`${path(vehicle.id)}?erreur=date`);
  const only = { instagram: form.get("instagram") === "on", facebook: form.get("facebook") === "on" };
  if (!only.instagram && !only.facebook) redirect(`${path(vehicle.id)}?erreur=aucun-reseau`);
  const res = await schedulePublications(vehicle.id, when, new Date(), only);
  if ("error" in res) redirect(`${path(vehicle.id)}?erreur=${res.error}`);
  await db.auditLog.create({
    data: { garageId: vehicle.garageId, userId, action: "publication.scheduled", entity: "Vehicle", entityId: vehicle.id, data: { at: when.toISOString(), count: res.count } },
  });
  redirect(`${path(vehicle.id)}?ok=1`);
}

async function own(vehicleId: string, publicationId: string) {
  const { vehicle } = await requireVehicle(vehicleId, "publish");
  const pub = await db.publication.findFirst({ where: { id: publicationId, vehicleId: vehicle.id } });
  if (!pub) throw new Error("Publication introuvable");
  return pub;
}

export async function retryAction(vehicleId: string, publicationId: string) {
  await own(vehicleId, publicationId);
  await retryPublication(publicationId);
  revalidatePath(path(vehicleId));
}

export async function cancelAction(vehicleId: string, publicationId: string) {
  await own(vehicleId, publicationId);
  await cancelPublication(publicationId);
  revalidatePath(path(vehicleId));
}

export async function boostAction(vehicleId: string, publicationId: string, form: FormData) {
  const { userId, vehicle } = await requireVehicle(vehicleId, "publish");
  await own(vehicleId, publicationId);
  const res = await boostPublication(publicationId, Object.fromEntries(form));
  if ("error" in res) redirect(`${path(vehicle.id)}?erreur=boost-${res.error}`);
  await db.auditLog.create({ data: { garageId: vehicle.garageId, userId, action: "boost.created", entity: "Publication", entityId: publicationId, data: Object.fromEntries(form) as Record<string, string> } });
  redirect(`${path(vehicle.id)}?boost=1`);
}

/** Mettre en ligne ou retirer le VO du site vitrine du garage. Rien ne part sans validation. */
export async function siteAction(vehicleId: string, on: boolean) {
  const { userId, vehicle } = await requireVehicle(vehicleId, "publish");
  if (on && !vehicle.validatedAt) redirect(`${path(vehicle.id)}?erreur=pas-valide`);
  await db.vehicle.update({
    where: { id: vehicle.id },
    data: { onSite: on, ...(on && !vehicle.onSiteSince ? { onSiteSince: new Date() } : {}), ...(on && vehicle.status === "READY" ? { status: "PUBLISHED" } : {}) },
  });
  await db.auditLog.create({ data: { garageId: vehicle.garageId, userId, action: on ? "site.published" : "site.removed", entity: "Vehicle", entityId: vehicle.id } });
  revalidatePath(path(vehicle.id));
  redirect(`${path(vehicle.id)}?${on ? "site=1" : "site=0"}`);
}

/** Avec ou sans bannière, au choix pour les réseaux et pour le site (les supports restent validés). */
export async function bannerUseAction(vehicleId: string, target: "social" | "site", on: boolean) {
  const { vehicle } = await requireVehicle(vehicleId, "publish");
  await db.vehicle.update({ where: { id: vehicle.id }, data: target === "social" ? { bannerOnSocial: on } : { bannerOnSite: on } });
  revalidatePath(`/vo/${vehicle.id}/publier`);
}
