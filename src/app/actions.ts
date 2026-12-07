"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { GARAGE_COOKIE, requireUserId } from "@/lib/session";

/** Change de garage actif (utilisateur rattaché à plusieurs garages). */
export async function switchGarage(formData: FormData) {
  const userId = await requireUserId();
  const slug = String(formData.get("garage") ?? "");
  const ok = await db.membership.findFirst({ where: { userId, garage: { slug } } });
  if (!ok) return;
  (await cookies()).set(GARAGE_COOKIE, slug, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 365 * 24 * 3600 });
  revalidatePath("/");
}
