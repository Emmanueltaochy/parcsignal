import { zipSync, strToU8 } from "fflate";
import { db } from "@/lib/db";
import { currentMembership } from "@/lib/session";
import { hasPermission } from "@/domain/team/permissions";
import { storage } from "@/server/storage";
import { listAssets } from "@/server/assets";

export const runtime = "nodejs";

/** Tous les supports prêts d'un VO + le texte, dans un ZIP (pour Leboncoin, WhatsApp, archives). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { current } = await currentMembership();
  if (!current) return new Response("Non connecté", { status: 401 });
  if (!hasPermission(current, "publish")) return new Response("Accès refusé", { status: 403 });
  const vehicle = await db.vehicle.findFirst({ where: { id, garageId: current.garageId } });
  if (!vehicle) return new Response("Introuvable", { status: 404 });
  const slug = (vehicle.plate ?? vehicle.model).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const assets = (await listAssets(vehicle.id, slug)).filter((a) => a.status === "DONE");
  const rows = await db.asset.findMany({ where: { id: { in: assets.map((a) => a.id) } }, select: { id: true, storageKey: true } });
  const s = storage();
  const files: Record<string, Uint8Array> = {};
  for (const a of assets) {
    const key = rows.find((r) => r.id === a.id)?.storageKey;
    if (key) files[a.downloadName] = new Uint8Array(await s.get(key));
  }
  const listing = await db.listingText.findUnique({ where: { vehicleId: vehicle.id } });
  if (listing) {
    files[`${slug}-texte.txt`] = strToU8(listing.body);
    if (listing.marketTitle) files[`${slug}-leboncoin-marketplace.txt`] = strToU8(`${listing.marketTitle}\n\n${listing.marketBody ?? ""}`);
  }
  if (Object.keys(files).length === 0) return new Response("Aucun support prêt", { status: 409 });
  const zip = zipSync(files, { level: 0 });
  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}-supports.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
