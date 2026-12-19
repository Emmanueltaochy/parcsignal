import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentMembership } from "@/lib/session";
import { canOpenVehicle } from "@/domain/team/permissions";
import { SPIN_MAX_FRAMES, SPIN_MAX_FRAME_BYTES, isSpinKind } from "@/domain/spin/spin";
import { SpinError, saveSpin } from "@/server/spin";

export const runtime = "nodejs";

const error = (status: number, message: string) => NextResponse.json({ error: message }, { status });

/** Envoi d'un 360° : multipart `kind` (EXTERIOR | INTERIOR) et les images `frame`, dans l'ordre. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { current } = await currentMembership().catch(() => ({ current: null }));
  if (!current) return error(401, "Session expirée : reconnectez-vous.");
  if (!canOpenVehicle(current)) return error(403, "Votre compte n’a pas accès aux fiches du parc.");
  const vehicle = await db.vehicle.findFirst({ where: { id, garageId: current.garageId }, select: { id: true, garageId: true } });
  if (!vehicle) return error(404, "Véhicule introuvable.");

  const form = await request.formData().catch(() => null);
  const kind = form?.get("kind");
  if (!form || !isSpinKind(kind)) return error(400, "Envoi incomplet.");
  const files = form.getAll("frame").filter((f): f is File => f instanceof File);
  if (files.length > SPIN_MAX_FRAMES) return error(413, "Trop d’images.");
  if (files.some((f) => f.size === 0 || f.size > SPIN_MAX_FRAME_BYTES)) return error(413, "Image vide ou trop lourde.");

  try {
    const saved = await saveSpin({ vehicle, kind, frames: await Promise.all(files.map(async (f) => Buffer.from(await f.arrayBuffer()))) });
    return NextResponse.json(saved, { status: 201 });
  } catch (e) {
    if (e instanceof SpinError) return error(422, e.message);
    throw e;
  }
}
