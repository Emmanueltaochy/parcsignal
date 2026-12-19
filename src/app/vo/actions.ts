"use server";
import { applyStatusAction, stampFor, statusActions, type StatusAction } from "@/domain/vehicle/status";
import { requestGeneration } from "@/server/studio";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/session";
import { normalizePlate } from "@/domain/plate/plate";
import { PlateNotFoundError, type PlateData } from "@/domain/plate/provider";
import { vehicleFormFromData, vehicleFormSchema } from "@/domain/vehicle/form";
import { lookupPlate } from "@/server/plate";
import { requireVehicle } from "@/server/vehicle";

export interface PlateState {
  error?: string;
}

/** Créer un VO demande l'autorisation « Ajouter des VO ». */
async function requireGarage() {
  const { userId, membership } = await requirePermission("scan");
  return { userId, garageId: membership.garageId };
}

function prefill(d: PlateData) {
  return {
    make: d.make ?? "",
    model: d.model ?? "",
    engine: d.engine,
    trim: d.trim,
    year: d.year,
    firstRegistration: d.firstRegistration ? new Date(`${d.firstRegistration}T00:00:00Z`) : undefined,
    energy: d.energy,
    fiscalPower: d.fiscalPower,
    powerHp: d.powerHp,
    gearbox: d.gearbox,
    gears: d.gears,
    seats: d.seats,
    color: d.color,
    vin: d.vin,
  };
}

/** Plaque scannée ou tapée → fiche pré-remplie. Si la plaque est introuvable, la fiche est créée vide. */
export async function createFromPlate(_prev: PlateState, formData: FormData): Promise<PlateState> {
  const { userId, garageId } = await requireGarage();
  const plate = normalizePlate(String(formData.get("plate") ?? ""));
  if (!plate) return { error: "Plaque invalide. Format attendu : AB-123-CD." };

  // Même plaque déjà dans le parc : on rouvre la fiche au lieu d'en créer une seconde.
  const existing = await db.vehicle.findFirst({
    where: { garageId, plate, status: { notIn: ["SOLD", "ARCHIVED"] } },
    orderBy: { createdAt: "desc" },
  });
  if (existing) redirect(`/vo/${existing.id}?plaque=existante`);

  let data: PlateData = {};
  let plateLookupId: string | undefined;
  let notice = "trouvee";
  try {
    const res = await lookupPlate(garageId, plate);
    data = res.data;
    plateLookupId = (await db.plateLookup.findUnique({ where: { plateNormalized: plate }, select: { id: true } }))?.id;
  } catch (e) {
    notice = e instanceof PlateNotFoundError ? "introuvable" : "indisponible";
    console.warn(`[plaque] ${plate} : ${(e as Error).message}`);
  }

  const v = await db.vehicle.create({
    data: { garageId, createdById: userId, plate, plateLookupId, ...prefill(data), make: data.make ?? "", model: data.model ?? "" },
  });
  await db.auditLog.create({ data: { garageId, userId, action: "vehicle.create", entity: "Vehicle", entityId: v.id, data: { plate, notice } } });
  redirect(`/vo/${v.id}?plaque=${notice}`);
}

/** Sans plaque (véhicule étranger, plaque illisible…). */
export async function createManual() {
  const { userId, garageId } = await requireGarage();
  const v = await db.vehicle.create({ data: { garageId, createdById: userId, make: "", model: "" } });
  await db.auditLog.create({ data: { garageId, userId, action: "vehicle.create", entity: "Vehicle", entityId: v.id, data: { manual: true } } });
  redirect(`/vo/${v.id}`);
}

export interface VehicleSaveState {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
}

export async function saveVehicle(id: string, _prev: VehicleSaveState, formData: FormData): Promise<VehicleSaveState> {
  const { userId, vehicle } = await requireVehicle(id);
  const parsed = vehicleFormSchema.safeParse(vehicleFormFromData(formData));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, message: "Corrigez les champs en rouge.", errors };
  }
  const v = parsed.data;
  await db.vehicle.update({
    where: { id: vehicle.id },
    data: {
      make: v.make.toUpperCase(),
      model: v.model,
      engine: v.engine ?? null,
      trim: v.trim ?? null,
      year: v.year ?? null,
      firstRegistration: v.firstRegistration ? new Date(`${v.firstRegistration}T00:00:00Z`) : null,
      energy: v.energy ?? null,
      fiscalPower: v.fiscalPower ?? null,
      powerHp: v.powerHp ?? null,
      gearbox: v.gearbox ?? null,
      gears: v.gears ?? null,
      seats: v.seats ?? null,
      color: v.color ?? null,
      mileage: v.mileage ?? null,
      priceCents: v.priceEur !== undefined ? v.priceEur * 100 : null,
      strikePriceCents: v.strikePriceEur !== undefined ? v.strikePriceEur * 100 : null,
      options: v.options,
      optionsFreeText: v.optionsFreeText ?? null,
    },
  });
  await db.auditLog.create({
    data: { garageId: vehicle.garageId, userId, action: "vehicle.update", entity: "Vehicle", entityId: vehicle.id },
  });
  revalidatePath(`/vo/${id}`);
  revalidatePath("/");
  return { ok: true, message: "Fiche enregistrée." };
}

/** Réservé / Vendu / Remettre en vente / Archiver. Les visuels déjà créés reçoivent (ou perdent) le tampon. */
export async function setStatusAction(id: string, action: StatusAction) {
  const { userId, vehicle } = await requireVehicle(id, "status");
  if (!statusActions(vehicle.status).includes(action)) redirect(`/vo/${vehicle.id}`);
  const published = (await db.publication.count({ where: { vehicleId: vehicle.id, status: "PUBLISHED" } })) > 0;
  const status = applyStatusAction(action, published);
  // La date de vente fait apparaître « Vendu » quelques jours sur le site, puis le VO disparaît.
  await db.vehicle.update({ where: { id: vehicle.id }, data: { status, soldAt: status === "SOLD" ? new Date() : null } });
  if (status === "SOLD" || status === "ARCHIVED") {
    // Un VO vendu ne doit plus partir sur les réseaux comme « disponible ».
    await db.publication.updateMany({ where: { vehicleId: vehicle.id, status: "SCHEDULED" }, data: { status: "CANCELLED" } });
  }
  await db.auditLog.create({ data: { garageId: vehicle.garageId, userId, action: `vehicle.${action}`, entity: "Vehicle", entityId: vehicle.id, data: { from: vehicle.status, to: status } } });
  const stampChanged = stampFor(vehicle.status) !== stampFor(status);
  if (vehicle.generatedAt && stampChanged && status !== "ARCHIVED") {
    await requestGeneration(vehicle.id);
    redirect(`/vo/${vehicle.id}/studio`);
  }
  redirect(status === "ARCHIVED" ? "/" : `/vo/${vehicle.id}`);
}

/** « Réessayer la recherche » quand le service plaque était indisponible : ne remplit que les champs vides. */
export async function retryPlateLookup(id: string) {
  const { userId, vehicle } = await requireVehicle(id, "scan");
  if (!vehicle.plate) redirect(`/vo/${id}`);
  let notice = "trouvee";
  try {
    const { data } = await lookupPlate(vehicle.garageId, vehicle.plate);
    const filled = prefill(data);
    const update: Record<string, unknown> = {};
    for (const [k, value] of Object.entries(filled)) {
      const current = (vehicle as Record<string, unknown>)[k];
      if (value !== undefined && value !== "" && (current === null || current === undefined || current === "")) update[k] = value;
    }
    const plateLookupId = (await db.plateLookup.findUnique({ where: { plateNormalized: vehicle.plate }, select: { id: true } }))?.id;
    await db.vehicle.update({ where: { id: vehicle.id }, data: { ...update, plateLookupId } });
  } catch (e) {
    notice = e instanceof PlateNotFoundError ? "introuvable" : "indisponible";
    console.warn(`[plaque] ${vehicle.plate} (nouvel essai) : ${(e as Error).message}`);
  }
  await db.auditLog.create({ data: { garageId: vehicle.garageId, userId, action: "vehicle.plate_retry", entity: "Vehicle", entityId: vehicle.id, data: { notice } } });
  revalidatePath(`/vo/${id}`);
  redirect(`/vo/${id}?plaque=${notice}`);
}
