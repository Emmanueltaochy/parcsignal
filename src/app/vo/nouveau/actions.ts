"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentMembership } from "@/lib/session";
import { readPlateWithAi } from "@/server/plateOcr";

export type ScanResult = { mode: "ai"; plates: string[] } | { mode: "local" } | { mode: "error" };

/** Photo de la plaque → plaques lues par l'IA. `local` : pas d'IA, le téléphone lit lui-même. */
export async function scanPlateAction(formData: FormData): Promise<ScanResult> {
  const { current } = await currentMembership();
  if (!current) redirect("/");
  const file = formData.get("photo");
  if (!(file instanceof Blob) || file.size === 0 || file.size > 15_000_000) return { mode: "error" };
  try {
    const res = await readPlateWithAi(Buffer.from(await file.arrayBuffer()));
    if (!res) return { mode: "local" };
    if (res.costMicros > 0) {
      await db.costEvent.create({ data: { garageId: current.garageId, kind: "AI_VISION", provider: "claude", amountMicros: BigInt(res.costMicros) } });
    }
    return { mode: "ai", plates: res.plates };
  } catch (e) {
    console.warn(`[scan] lecture IA : ${(e as Error).message}`);
    return { mode: "error" };
  }
}
