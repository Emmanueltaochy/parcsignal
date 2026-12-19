import { requireVehicle } from "@/server/vehicle";
import { bannerPreview } from "@/server/studio";
import { isBannerStyle } from "@/domain/render/bannerStyles";

/** Aperçu JPEG d'un style de bannière pour ce VO (réservé au garage). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; style: string }> }) {
  const { id, style } = await params;
  if (!isBannerStyle(style)) return new Response("Style inconnu", { status: 404 });
  const { vehicle } = await requireVehicle(id, "publish");
  try {
    const jpeg = await bannerPreview(vehicle.id, style);
    return new Response(new Uint8Array(jpeg), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=300" } });
  } catch (e) {
    console.error("[aperçu bannière]", e);
    return new Response("Aperçu indisponible", { status: 503 });
  }
}
