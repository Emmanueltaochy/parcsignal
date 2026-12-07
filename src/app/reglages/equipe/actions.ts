"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { can } from "@/domain/billing/access";
import { garageAccess } from "@/server/billing";

const emailSchema = z.string().trim().toLowerCase().email();

/** Ajoute un vendeur : il se connecte ensuite avec son e-mail (lien de connexion). */
export async function inviteAction(form: FormData) {
  const { userId, garage } = await requireOwner();
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) redirect("/reglages/equipe?erreur=email");
  const email = parsed.data;
  const seats = can.seats(await garageAccess(garage.id));
  const members = await db.membership.count({ where: { garageId: garage.id } });
  if (members >= seats) redirect("/reglages/equipe?erreur=places");
  const user = await db.user.upsert({ where: { email }, create: { email }, update: {} });
  const existing = await db.membership.findUnique({ where: { userId_garageId: { userId: user.id, garageId: garage.id } } });
  if (existing) redirect("/reglages/equipe?erreur=deja");
  await db.membership.create({ data: { userId: user.id, garageId: garage.id, role: "SELLER" } });
  await db.auditLog.create({ data: { garageId: garage.id, userId, action: "team.invited", entity: "User", entityId: user.id, data: { email } } });
  redirect("/reglages/equipe?ok=1");
}

export async function removeAction(membershipId: string) {
  const { userId, garage } = await requireOwner();
  const m = await db.membership.findFirst({ where: { id: membershipId, garageId: garage.id } });
  // Le propriétaire ne peut pas se retirer lui-même (le garage resterait sans responsable).
  if (!m || m.userId === userId || m.role === "OWNER") redirect("/reglages/equipe");
  await db.membership.delete({ where: { id: m.id } });
  await db.auditLog.create({ data: { garageId: garage.id, userId, action: "team.removed", entity: "User", entityId: m.userId } });
  redirect("/reglages/equipe");
}
