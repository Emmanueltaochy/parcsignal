import { handlers } from "@/auth";
import { cleanLoginCode } from "@/domain/auth/code";

/**
 * Le code de connexion n'a que 6 chiffres : au-delà de 6 mauvais codes par adresse
 * (ou 30 par IP) en un quart d'heure, on refuse avant même de vérifier.
 * Avec un code valable 10 minutes, deviner reste hors de portée (6 chances sur un million).
 */
const WINDOW_MS = 15 * 60_000;
const failures = new Map<string, number[]>();

function recent(key: string): number[] {
  const now = Date.now();
  const list = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  failures.set(key, list);
  return list;
}

function fail(...keys: string[]) {
  if (failures.size > 5000) failures.clear();
  for (const k of keys) recent(k).push(Date.now());
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!url.pathname.endsWith("/callback/nodemailer")) return handlers.GET(req as Parameters<typeof handlers.GET>[0]);

  const email = (url.searchParams.get("email") ?? "").trim().toLowerCase();
  const token = url.searchParams.get("token") ?? "";
  // Code tapé avec des espaces (« 123 456 ») : on le remet au propre et on redirige.
  const code = cleanLoginCode(token);
  if (/\D/.test(token) && code && token.length <= 9) {
    url.searchParams.set("token", code);
    return Response.redirect(url, 303);
  }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "inconnue";
  const keys = [`mail:${email}`, `ip:${ip}`];
  if (recent(keys[0]!).length >= 6 || recent(keys[1]!).length >= 30) {
    return Response.redirect(new URL("/connexion/verifier?error=Trop", url), 303);
  }
  const res = await handlers.GET(req as Parameters<typeof handlers.GET>[0]);
  if ((res.headers.get("location") ?? "").includes("error=")) fail(...keys);
  return res;
}

export const { POST } = handlers;
