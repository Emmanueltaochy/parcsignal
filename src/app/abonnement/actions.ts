"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { PLANS, type PlanId } from "@/domain/billing/plans";
import { portalUrl, startCheckout } from "@/server/billing";

export async function choosePlanAction(form: FormData) {
  const { userId, garage } = await requireOwner();
  const plan = String(form.get("plan")) as PlanId;
  if (!(plan in PLANS)) redirect("/abonnement");
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const url = await startCheckout(garage, plan, user.email);
  await db.auditLog.create({ data: { garageId: garage.id, userId, action: "billing.checkout", entity: "Garage", entityId: garage.id, data: { plan } } });
  redirect(url);
}

export async function portalAction() {
  const { garage } = await requireOwner();
  const url = await portalUrl(garage.id);
  redirect(url ?? "/abonnement?demo=1");
}
