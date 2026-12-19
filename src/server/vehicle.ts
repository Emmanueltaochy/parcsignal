import "server-only";
import type { Brand, Garage, Vehicle } from "@/generated/prisma/client";
import type { VehicleFacts } from "@/domain/vehicle/facts";
import type { GarageFacts } from "@/domain/text/template";
import { db } from "@/lib/db";
import { canOpenVehicle, hasPermission, type Permission } from "@/domain/team/permissions";
import { currentMembership } from "@/lib/session";
import { notFound, redirect } from "next/navigation";

export function vehicleFacts(v: Vehicle): VehicleFacts {
  return {
    ...v,
    firstRegistration: v.firstRegistration ? v.firstRegistration.toISOString().slice(0, 10) : null,
  };
}

export function garageFacts(g: Garage & { brand: Brand | null }): GarageFacts {
  return {
    name: g.name,
    wazeQuery: g.wazeQuery,
    accessDirections: g.accessDirections,
    openingHours: g.openingHours,
    phone: g.phone,
    postalAddress: g.postalAddress,
    fixedMentions: g.brand?.fixedMentions ?? [],
  };
}

/**
 * VO du garage actif, sinon 404 (un vendeur ne voit jamais le stock d'un autre garage).
 * Il faut pouvoir ouvrir les fiches (stock ou ajout), plus `need` si précisé.
 */
export async function requireVehicle(id: string, need?: Permission) {
  const { userId, current } = await currentMembership();
  if (!current) redirect("/");
  if (!canOpenVehicle(current)) redirect("/?interdit=stock");
  if (need && !hasPermission(current, need)) redirect(`/?interdit=${need}`);
  const vehicle = await db.vehicle.findFirst({ where: { id, garageId: current.garageId } });
  if (!vehicle) notFound();
  return { userId, membership: current, vehicle };
}
