import "server-only";
import type { AssetKind } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { storage } from "./storage";

export interface AssetView {
  id: string;
  kind: AssetKind;
  variant: string;
  status: "PENDING" | "RUNNING" | "DONE" | "FAILED";
  error: string | null;
  url: string | null;
  downloadUrl: string | null;
  downloadName: string;
}

const LABELS: Record<AssetKind, string> = {
  BANNER: "banniere",
  STORY: "story",
  CAROUSEL_ITEM: "photo",
  POSTER_PDF: "affichette",
  VIDEO: "video",
  CUTOUT: "detourage",
};

/** Supports d'un VO, dans l'ordre d'affichage, avec des liens signés. */
export async function listAssets(vehicleId: string, slug: string): Promise<AssetView[]> {
  const rows = await db.asset.findMany({ where: { vehicleId, kind: { not: "CUTOUT" } } });
  const order: AssetKind[] = ["BANNER", "CAROUSEL_ITEM", "STORY", "POSTER_PDF", "VIDEO"];
  rows.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.variant.localeCompare(b.variant));
  const s = storage();
  return Promise.all(
    rows.map(async (a) => {
      const ext = a.storageKey?.split(".").pop() ?? "jpg";
      const variant = a.kind === "CAROUSEL_ITEM" ? a.variant.slice(0, 2) : a.variant === "default" ? "" : `-${a.variant}`;
      const downloadName = `${slug}-${LABELS[a.kind]}${a.kind === "CAROUSEL_ITEM" ? `-${variant}` : variant}.${ext}`;
      const ready = a.storageKey && a.status === "DONE";
      return {
        id: a.id,
        kind: a.kind,
        variant: a.variant,
        status: a.status,
        error: a.error,
        url: ready ? await s.displayUrl(a.storageKey!, 6 * 3600) : null,
        downloadUrl: ready ? await s.downloadUrl(a.storageKey!, downloadName, 6 * 3600) : null,
        downloadName,
      };
    }),
  );
}
