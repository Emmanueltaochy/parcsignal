import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { env, services } from "@/lib/env";
import { requireOwner } from "@/lib/session";
import { parseGarageSettings } from "@/domain/garage/settings";
import { oauthUrl, META_SCOPES } from "@/server/meta/graph";
import { saveMetaConnection } from "@/server/publish";

const META_STATE_COOKIE = "ps_meta_state";

/** Démarre la connexion Facebook (OAuth). En démo : connexion factice immédiate. */
export async function GET() {
  const { garage } = await requireOwner();
  if (services.meta !== "live") {
    const settings = parseGarageSettings(garage.settings);
    await saveMetaConnection(garage.id, {
      fbPageId: `demo-page-${garage.slug}`,
      igUserId: settings.channels.instagram ? `demo-ig-${garage.slug}` : null,
      token: "demo",
      scopes: META_SCOPES,
    });
    return NextResponse.redirect(`${env.APP_URL}/reglages/meta?ok=1`);
  }
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set(META_STATE_COOKIE, `${garage.id}.${state}`, { httpOnly: true, secure: env.APP_URL.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/" });
  return NextResponse.redirect(oauthUrl(state));
}
