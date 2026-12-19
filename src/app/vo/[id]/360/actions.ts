"use server";
import { revalidatePath } from "next/cache";
import { requireVehicle } from "@/server/vehicle";
import { deleteSpin } from "@/server/spin";
import { isSpinKind } from "@/domain/spin/spin";

export async function deleteSpinAction(vehicleId: string, kind: string) {
  const { vehicle } = await requireVehicle(vehicleId);
  if (!isSpinKind(kind)) return;
  await deleteSpin(vehicle, kind);
  revalidatePath(`/vo/${vehicle.id}/360`);
}
