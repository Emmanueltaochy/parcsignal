"use server";
import { revalidatePath } from "next/cache";
import { requireVehicle } from "@/server/vehicle";
import { deletePhoto } from "@/server/photos";

export async function deletePhotoAction(vehicleId: string, photoId: string) {
  const { vehicle } = await requireVehicle(vehicleId);
  await deletePhoto(vehicle.id, photoId);
  revalidatePath(`/vo/${vehicle.id}/photos`);
}
