import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentMembership } from "@/lib/session";
import { canOpenVehicle } from "@/domain/team/permissions";
import { parseGarageSettings } from "@/domain/garage/settings";
import { MAX_UPLOAD_BYTES, UnknownViewError, savePhoto } from "@/server/photos";
import { UnsupportedImageError } from "@/server/image";

const error = (status: number, message: string) => NextResponse.json({ error: message }, { status });

/** Envoi d'une photo de la prise de vue guidée (multipart : file, view, source). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { current } = await currentMembership().catch(() => ({ current: null }));
  if (!current) return error(401, "Session expirée : reconnectez-vous.");
  if (!canOpenVehicle(current)) return error(403, "Votre compte n’a pas accès aux fiches du parc.");
  const vehicle = await db.vehicle.findFirst({ where: { id, garageId: current.garageId }, include: { garage: true } });
  if (!vehicle) return error(404, "Véhicule introuvable.");

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const view = form?.get("view");
  const source = form?.get("source") === "GALLERY" ? "GALLERY" : "CAMERA";
  if (!(file instanceof File) || typeof view !== "string") return error(400, "Photo manquante.");
  if (file.size === 0) return error(400, "Photo vide.");
  if (file.size > MAX_UPLOAD_BYTES) return error(413, "Photo trop lourde (30 Mo au plus).");

  try {
    const saved = await savePhoto({
      vehicle,
      settings: parseGarageSettings(vehicle.garage.settings),
      view,
      source,
      file: Buffer.from(await file.arrayBuffer()),
    });
    return NextResponse.json(saved, { status: 201 });
  } catch (e) {
    if (e instanceof UnsupportedImageError || e instanceof UnknownViewError) return error(422, e.message);
    throw e;
  }
}
