"use server";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { validateLead } from "@/domain/site/site";
import { rateLimited, recordLead } from "@/server/site";

export type LeadState = { status: "idle" } | { status: "sent" } | { status: "error"; message: string };

/** Formulaire public du site vitrine : aucune session, donc tout est vérifié ici. */
export async function sendLeadAction(garageSlug: string, vehicleId: string | null, _prev: LeadState, form: FormData): Promise<LeadState> {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (rateLimited(`lead:${ip}`, 5)) return { status: "error", message: "Trop de demandes. Appelez directement le garage." };
  const res = validateLead(Object.fromEntries(form));
  if (!res.ok) return res.error === "spam" ? { status: "sent" } : { status: "error", message: res.error };
  const garage = await db.garage.findUnique({ where: { slug: garageSlug }, select: { id: true, siteEnabled: true } });
  if (!garage?.siteEnabled) return { status: "error", message: "Ce site n’est plus en ligne." };
  const vehicle = vehicleId ? await db.vehicle.findFirst({ where: { id: vehicleId, garageId: garage.id }, select: { id: true } }) : null;
  await recordLead({ garageId: garage.id, vehicleId: vehicle?.id ?? null, kind: "FORM", ...res.lead });
  return { status: "sent" };
}
