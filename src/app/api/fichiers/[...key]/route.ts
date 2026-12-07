import { LocalStorage, verifyLocal } from "@/server/storage";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf", mp4: "video/mp4" };

/** Fichiers du stockage local (mode démo), uniquement avec une signature valide. */
export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  const key = parts.join("/");
  const url = new URL(req.url);
  if (!verifyLocal(key, Number(url.searchParams.get("e")), url.searchParams.get("s") ?? "")) {
    return new Response("Lien expiré", { status: 403 });
  }
  try {
    const body = await new LocalStorage().get(key);
    const ext = key.split(".").pop()?.toLowerCase() ?? "";
    const dl = url.searchParams.get("dl");
    const headers: Record<string, string> = { "Content-Type": TYPES[ext] ?? "application/octet-stream", "Cache-Control": "private, max-age=3600" };
    if (dl) headers["Content-Disposition"] = `attachment; filename="${dl.replace(/[^\w.-]/g, "_")}"`;
    return new Response(new Uint8Array(body), { headers });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
