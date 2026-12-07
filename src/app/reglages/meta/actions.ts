"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { META_SCOPES, type PageChoice } from "@/server/meta/graph";
import { openToken, saveMetaConnection } from "@/server/publish";

const PAGES_COOKIE = "ps_meta_pages";

export async function pendingPages(garageId: string): Promise<PageChoice[]> {
  const raw = (await cookies()).get(PAGES_COOKIE)?.value;
  if (!raw) return [];
  try {
    const data = JSON.parse(openToken(raw)) as { garageId: string; pages: PageChoice[] };
    return data.garageId === garageId ? data.pages : [];
  } catch {
    return [];
  }
}

export async function choosePageAction(form: FormData) {
  const { userId, garage } = await requireOwner();
  const page = (await pendingPages(garage.id)).find((p) => p.id === form.get("pageId"));
  if (!page) redirect("/reglages/meta?erreur=etat");
  await saveMetaConnection(garage.id, { fbPageId: page.id, igUserId: page.igUserId, token: page.token, scopes: META_SCOPES });
  (await cookies()).delete(PAGES_COOKIE);
  await db.auditLog.create({ data: { garageId: garage.id, userId, action: "meta.connected", entity: "Garage", entityId: garage.id, data: { page: page.name, ig: page.igUsername } } });
  redirect("/reglages/meta?ok=1");
}

export async function disconnectAction() {
  const { userId, garage } = await requireOwner();
  await db.channelConnection.deleteMany({ where: { garageId: garage.id, kind: "META" } });
  await db.auditLog.create({ data: { garageId: garage.id, userId, action: "meta.disconnected", entity: "Garage", entityId: garage.id } });
  redirect("/reglages/meta");
}
