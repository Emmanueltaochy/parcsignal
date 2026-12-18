"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { internationalNumber } from "@/domain/site/site";

export async function saveSiteAction(form: FormData) {
  const { userId, garage } = await requireOwner();
  const whatsapp = String(form.get("whatsapp") ?? "").trim();
  const email = String(form.get("publicEmail") ?? "").trim();
  if (whatsapp && !internationalNumber(whatsapp, garage.country)) redirect("/reglages/site?erreur=whatsapp");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/reglages/site?erreur=email");
  const data = { siteEnabled: form.get("siteEnabled") === "on", whatsapp: whatsapp || null, publicEmail: email || null };
  await db.garage.update({ where: { id: garage.id }, data });
  await db.auditLog.create({ data: { garageId: garage.id, userId, action: "site.settings", entity: "Garage", entityId: garage.id, data } });
  redirect("/reglages/site?ok=1");
}
