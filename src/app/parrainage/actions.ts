"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { connectDashboardUrl, connectOnboardingUrl } from "@/server/referral";

/** Accord d'autofacturation puis ouverture du compte Stripe qui recevra les commissions. */
export async function connectAction(formData: FormData) {
  const { userId, garage } = await requireOwner();
  if (!garage.selfBillingAcceptedAt) {
    if (formData.get("autofacturation") !== "on") redirect("/parrainage?erreur=autofacturation");
    await db.garage.update({ where: { id: garage.id }, data: { selfBillingAcceptedAt: new Date() } });
    await db.auditLog.create({ data: { garageId: garage.id, userId, action: "referral.self_billing_accepted", entity: "Garage", entityId: garage.id } });
  }
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  redirect(await connectOnboardingUrl(garage, user.email));
}

/** Tableau de bord Stripe du parrain : virements reçus, compte bancaire. */
export async function connectDashboardAction() {
  const { garage } = await requireOwner();
  redirect((await connectDashboardUrl(garage)) ?? "/parrainage?demo=1");
}
