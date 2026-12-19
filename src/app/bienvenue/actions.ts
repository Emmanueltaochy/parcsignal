"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { GARAGE_COOKIE, requireUserId } from "@/lib/session";
import { DEFAULT_SETTINGS } from "@/domain/garage/settings";
import { signupSchema, STARTER_BRAND, STARTER_TEXT_TEMPLATE } from "@/domain/garage/signup";
import { slugify } from "@/domain/site/site";
import { ensureSubscription } from "@/server/billing";
import { ensureReferralCode, referrerByCode } from "@/server/referral";
import { REFERRAL_COOKIE } from "./cookie";

export interface SignupState {
  error?: string;
}

async function freeSlug(name: string): Promise<string> {
  const base = slugify(name) || "garage";
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!(await db.garage.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Inscription : le garage est créé, l'utilisateur en est propriétaire, l'essai gratuit démarre. */
export async function createGarageAction(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const userId = await requireUserId();
  if (await db.membership.findFirst({ where: { userId }, select: { id: true } })) redirect("/");

  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Formulaire incomplet." };
  const input = parsed.data;

  const jar = await cookies();
  const typed = String(formData.get("parrain") ?? "").trim();
  const referrer = await referrerByCode(typed || jar.get(REFERRAL_COOKIE)?.value);
  if (typed && !referrer) return { error: "Code de parrainage inconnu. Vérifiez-le, ou laissez la case vide." };

  const reunion = /\b974\d{2}\b/.test(input.postalAddress) || /réunion|reunion/i.test(input.postalAddress);
  const garage = await db.garage.create({
    data: {
      slug: await freeSlug(input.name),
      name: input.name,
      city: input.city,
      phone: input.phone,
      postalAddress: input.postalAddress,
      legalName: input.legalName,
      siret: input.siret,
      country: reunion ? "RE" : "FR",
      timezone: reunion ? "Indian/Reunion" : "Europe/Paris",
      settings: DEFAULT_SETTINGS as object,
      referredById: referrer?.id,
      referredAt: referrer ? new Date() : undefined,
      brand: { create: STARTER_BRAND },
      textTemplate: { create: { body: STARTER_TEXT_TEMPLATE } },
      memberships: { create: { userId, role: "OWNER" } },
    },
  });
  await ensureReferralCode(garage);
  await ensureSubscription(garage.id);
  await db.auditLog.create({
    data: { garageId: garage.id, userId, action: "garage.signup", entity: "Garage", entityId: garage.id, data: { referrerId: referrer?.id ?? null } },
  });

  jar.delete(REFERRAL_COOKIE);
  jar.set(GARAGE_COOKIE, garage.slug, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 365 * 86_400 });
  redirect("/?bienvenue=1");
}
