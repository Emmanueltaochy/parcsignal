import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "./db";
import { hasPermission, type Permission } from "@/domain/team/permissions";

export const GARAGE_COOKIE = "ps_garage";

export async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  return session.user.id;
}

/** Garage actif : celui du cookie s'il appartient à l'utilisateur, sinon le premier. */
export async function currentMembership() {
  const userId = await requireUserId();
  const memberships = await db.membership.findMany({
    where: { userId },
    include: { garage: true },
    orderBy: { createdAt: "asc" },
  });
  const wanted = (await cookies()).get(GARAGE_COOKIE)?.value;
  const current = memberships.find((m) => m.garage.slug === wanted) ?? memberships[0] ?? null;
  return { userId, current, memberships };
}

/** Réservé au propriétaire (charte, règles, canaux, facturation). */
export async function requireOwner() {
  const { userId, current } = await currentMembership();
  if (!current) redirect("/");
  if (current.role !== "OWNER") throw new Error("Réservé au propriétaire du garage");
  return { userId, membership: current, garage: current.garage };
}

/**
 * Employé sans l'autorisation demandée : retour à l'accueil avec un message.
 * Le gérant passe toujours.
 */
export async function requirePermission(p: Permission) {
  const { userId, current } = await currentMembership();
  if (!current) redirect("/");
  if (!hasPermission(current, p)) redirect(`/?interdit=${p}`);
  return { userId, membership: current, garage: current.garage };
}
