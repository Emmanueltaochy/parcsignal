import { NextResponse } from "next/server";
import { services } from "@/lib/env";

/** Sonde de santé (hébergeur) : n'expose aucun secret, seulement le mode de chaque service. */
export function GET() {
  return NextResponse.json({ ok: true, services });
}
