import { db } from "@/lib/db";
import { rateLimited, recordLead } from "@/server/site";

const KINDS = new Set(["CALL", "WHATSAPP", "DIRECTIONS"]);

/** Clic sur Appeler / WhatsApp / Itinéraire depuis le site vitrine (envoyé par sendBeacon). */
export async function POST(req: Request) {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (rateLimited(`clic:${ip}`, 30)) return new Response(null, { status: 429 });
  let body: { garage?: unknown; vehicle?: unknown; kind?: unknown };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response(null, { status: 400 });
  }
  if (typeof body.garage !== "string" || typeof body.kind !== "string" || !KINDS.has(body.kind)) return new Response(null, { status: 400 });
  const garage = await db.garage.findUnique({ where: { slug: body.garage }, select: { id: true, siteEnabled: true } });
  if (!garage?.siteEnabled) return new Response(null, { status: 404 });
  const vehicle =
    typeof body.vehicle === "string" ? await db.vehicle.findFirst({ where: { id: body.vehicle, garageId: garage.id }, select: { id: true } }) : null;
  await recordLead({ garageId: garage.id, vehicleId: vehicle?.id ?? null, kind: body.kind as "CALL" | "WHATSAPP" | "DIRECTIONS" });
  return new Response(null, { status: 204 });
}
