"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentMembership } from "@/lib/session";
import { normalizePlate } from "@/domain/plate/plate";
import { PlateNotFoundError, type PlateData } from "@/domain/plate/provider";
import { vehicleFormFromData, vehicleFormSchema } from "@/domain/vehicle/form";
import { lookupPlate } from "@/server/plate";
import { requireVehicle } from "@/server/vehicle";

export interface PlateState {
  error?: string;
}

async function requireGarage() {
  const { userId, current } = await currentMembership();
  if (!current) redirect("/");
  return { userId, garageId: current.garageId };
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
