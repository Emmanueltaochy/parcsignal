import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { requireOwner } from "@/lib/session";
import { pagesFromCode, MetaError } from "@/server/meta/graph";
import { sealToken } from "@/server/publish";

const STATE = "ps_meta_state";
const PAGES_COOKIE = "ps_meta_pages";

/** Retour de Facebook : on récupère les pages gérées, le propriétaire choisit ensuite la bonne. */
export async function GET(req: NextRequest) {
  const { garage } = await requireOwner();
  const jar = await cookies();
  const expected = jar.get(STATE)?.value;
  jar.delete(STATE);
  const state = req.nextUrl.searchParams.get("state");
  const code = req.nextUrl.searchParams.get("code");
  if (!expected || expected !== `${garage.id}.${state}` || !code) {
    return NextResponse.redirect(`${env.APP_URL}/reglages/meta?erreur=${req.nextUrl.searchParams.get("error") ? "refus" : "etat"}`);
  }
  try {
    const pages = await pagesFromCode(code);
    if (pages.length === 0) return NextResponse.redirect(`${env.APP_URL}/reglages/meta?erreur=aucune-page`);
    jar.set(PAGES_COOKIE, sealToken(JSON.stringify({ garageId: garage.id, pages })), {
      httpOnly: true,
      secure: env.APP_URL.startsWith("https"),
      sameSite: "lax",
      maxAge: 900,
      path: "/",
    });
    return NextResponse.redirect(`${env.APP_URL}/reglages/meta?choisir=1`);
  } catch (e) {
    console.error("[meta] retour OAuth", e instanceof MetaError ? e.message : e);
    return NextResponse.redirect(`${env.APP_URL}/reglages/meta?erreur=echange`);
  }
}
