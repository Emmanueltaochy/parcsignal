import "server-only";
import { env, services } from "@/lib/env";

/**
 * Client Graph API (Instagram + Pages Facebook). Uniquement les appels documentés :
 * - IG : /{ig-user}/media (is_carousel_item, CAROUSEL, STORIES) puis /{ig-user}/media_publish
 * - FB : /{page}/photos (published=false) puis /{page}/feed avec attached_media ; /{page}/photo_stories
 * Aucune promesse sur le catalogue « Automotive Inventory » : hors périmètre.
 */
export const GRAPH_VERSION = () => env.META_GRAPH_VERSION;

export class MetaError extends Error {
  constructor(
    message: string,
    readonly code: number | null,
    /** Erreur passagère : on peut réessayer plus tard. */
    readonly transient: boolean,
    /** Jeton expiré ou révoqué : le garage doit reconnecter Facebook. */
    readonly authProblem: boolean,
  ) {
    super(message);
  }
}

const TRANSIENT_CODES = new Set([1, 2, 4, 17, 32, 341, 368, 613, 9004, 9007]);
const AUTH_CODES = new Set([102, 190, 200, 10]);

/** Message clair pour le vendeur, en français, à partir de l'erreur Graph. */
export function metaErrorFromResponse(status: number, body: unknown): MetaError {
  const e = (body as { error?: { message?: string; code?: number; error_user_msg?: string } })?.error;
  const code = e?.code ?? null;
  const auth = code !== null && AUTH_CODES.has(code);
  const transient = status >= 500 || (code !== null && TRANSIENT_CODES.has(code));
  const msg = auth
    ? "La connexion Facebook a expiré ou a été retirée : reconnectez Facebook dans les réglages."
    : transient
      ? "Facebook est momentanément indisponible : nouvel essai automatique."
      : `Facebook a refusé la publication${e?.error_user_msg ? ` : ${e.error_user_msg}` : e?.message ? ` (${e.message})` : ""}.`;
  return new MetaError(msg, code, transient && !auth, auth);
}

async function call<T>(method: "GET" | "POST", path: string, params: Record<string, string>, token: string): Promise<T> {
  const url = new URL(`https://graph.facebook.com/${GRAPH_VERSION()}/${path}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  let res: Response;
  try {
    res =
      method === "GET"
        ? await fetch(`${url}?${body}`, { signal: AbortSignal.timeout(30_000) })
        : await fetch(url, { method, body, signal: AbortSignal.timeout(60_000) });
  } catch {
    throw new MetaError("Facebook ne répond pas : nouvel essai automatique.", null, true, false);
  }
  const json = (await res.json().catch(() => ({}))) as T;
  if (!res.ok) throw metaErrorFromResponse(res.status, json);
  return json;
}

export interface Target {
  fbPageId: string | null;
  igUserId: string | null;
  token: string;
}
export interface Published {
  externalId: string;
  permalink: string | null;
}

export interface MetaPublisher {
  instagramCarousel(t: Target, imageUrls: string[], caption: string): Promise<Published>;
  instagramStory(t: Target, imageUrl: string): Promise<Published>;
  facebookFeed(t: Target, imageUrls: string[], message: string): Promise<Published>;
  facebookStory(t: Target, imageUrl: string): Promise<Published>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class GraphPublisher implements MetaPublisher {
  constructor(private readonly pollMs = 3000) {}

  /** Instagram traite les médias en asynchrone : on attend FINISHED avant de publier. */
  private async waitReady(id: string, token: string) {
    for (let i = 0; i < 40; i++) {
      const s = await call<{ status_code?: string }>("GET", id, { fields: "status_code" }, token);
      if (s.status_code === "FINISHED") return;
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new MetaError("Instagram n'a pas pu traiter une image.", null, false, false);
      await sleep(this.pollMs);
    }
    throw new MetaError("Instagram met trop de temps à traiter les images : nouvel essai automatique.", null, true, false);
  }

  private async igPublish(t: Target, creationId: string): Promise<Published> {
    const ig = need(t.igUserId, "compte Instagram");
    await this.waitReady(creationId, t.token);
    const { id } = await call<{ id: string }>("POST", `${ig}/media_publish`, { creation_id: creationId }, t.token);
    const p = await call<{ permalink?: string }>("GET", id, { fields: "permalink" }, t.token).catch(() => ({}) as { permalink?: string });
    return { externalId: id, permalink: p.permalink ?? null };
  }

  async instagramCarousel(t: Target, imageUrls: string[], caption: string) {
    const ig = need(t.igUserId, "compte Instagram");
    const urls = imageUrls.slice(0, 10);
    if (urls.length === 1) {
      const { id } = await call<{ id: string }>("POST", `${ig}/media`, { image_url: urls[0]!, caption }, t.token);
      return this.igPublish(t, id);
    }
    const children: string[] = [];
    for (const image_url of urls) {
      const { id } = await call<{ id: string }>("POST", `${ig}/media`, { image_url, is_carousel_item: "true" }, t.token);
      children.push(id);
    }
    for (const c of children) await this.waitReady(c, t.token);
    const { id } = await call<{ id: string }>("POST", `${ig}/media`, { media_type: "CAROUSEL", children: children.join(","), caption }, t.token);
    return this.igPublish(t, id);
  }

  async instagramStory(t: Target, imageUrl: string) {
    const ig = need(t.igUserId, "compte Instagram");
    const { id } = await call<{ id: string }>("POST", `${ig}/media`, { media_type: "STORIES", image_url: imageUrl }, t.token);
    return this.igPublish(t, id);
  }

  async facebookFeed(t: Target, imageUrls: string[], message: string) {
    const page = need(t.fbPageId, "page Facebook");
    const ids: string[] = [];
    for (const url of imageUrls.slice(0, 10)) {
      const { id } = await call<{ id: string }>("POST", `${page}/photos`, { url, published: "false" }, t.token);
      ids.push(id);
    }
    const params: Record<string, string> = { message };
    ids.forEach((id, i) => (params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id })));
    const { id } = await call<{ id: string }>("POST", `${page}/feed`, params, t.token);
    const p = await call<{ permalink_url?: string }>("GET", id, { fields: "permalink_url" }, t.token).catch(() => ({}) as { permalink_url?: string });
    return { externalId: id, permalink: p.permalink_url ?? null };
  }

  async facebookStory(t: Target, imageUrl: string) {
    const page = need(t.fbPageId, "page Facebook");
    const { id: photoId } = await call<{ id: string }>("POST", `${page}/photos`, { url: imageUrl, published: "false" }, t.token);
    const res = await call<{ post_id?: string; id?: string }>("POST", `${page}/photo_stories`, { photo_id: photoId }, t.token);
    return { externalId: res.post_id ?? res.id ?? photoId, permalink: null };
  }
}

function need(v: string | null, what: string): string {
  if (!v) throw new MetaError(`Aucun ${what} relié à ParcSignal : reconnectez Facebook dans les réglages.`, null, false, true);
  return v;
}

/** Mode démo : rien ne part, on renvoie des identifiants factices. Les tests peuvent forcer un échec. */
export class FakePublisher implements MetaPublisher {
  static failNext: MetaError | null = null;
  readonly calls: { kind: string; urls: string[]; text?: string }[] = [];
  private result(kind: string, urls: string[], text?: string): Published {
    this.calls.push({ kind, urls, text });
    if (FakePublisher.failNext) {
      const e = FakePublisher.failNext;
      FakePublisher.failNext = null;
      throw e;
    }
    const id = `demo_${kind}_${Date.now().toString(36)}`;
    return { externalId: id, permalink: null };
  }
  async instagramCarousel(_t: Target, urls: string[], caption: string) {
    return this.result("ig-carousel", urls, caption);
  }
  async instagramStory(_t: Target, url: string) {
    return this.result("ig-story", [url]);
  }
  async facebookFeed(_t: Target, urls: string[], message: string) {
    return this.result("fb-feed", urls, message);
  }
  async facebookStory(_t: Target, url: string) {
    return this.result("fb-story", [url]);
  }
}

let fake: FakePublisher | undefined;
export function metaPublisher(): MetaPublisher {
  if (services.meta === "live") return new GraphPublisher();
  return (fake ??= new FakePublisher());
}

// ───── Connexion (OAuth Facebook Login for Business) ─────

export const META_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
  "business_management",
  "instagram_basic",
  "instagram_content_publish",
];

export function oauthUrl(state: string): string {
  const u = new URL(`https://www.facebook.com/${GRAPH_VERSION()}/dialog/oauth`);
  u.searchParams.set("client_id", env.META_APP_ID ?? "");
  u.searchParams.set("redirect_uri", `${env.APP_URL}/api/meta/retour`);
  u.searchParams.set("state", state);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", META_SCOPES.join(","));
  return u.toString();
}

export interface PageChoice {
  id: string;
  name: string;
  token: string;
  igUserId: string | null;
  igUsername: string | null;
}

/** Code OAuth → jeton utilisateur longue durée → pages gérées (jetons de page sans expiration). */
export async function pagesFromCode(code: string): Promise<PageChoice[]> {
  const short = await call<{ access_token: string }>(
    "GET",
    "oauth/access_token",
    { client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!, redirect_uri: `${env.APP_URL}/api/meta/retour`, code },
    "",
  );
  const long = await call<{ access_token: string }>(
    "GET",
    "oauth/access_token",
    { grant_type: "fb_exchange_token", client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!, fb_exchange_token: short.access_token },
    "",
  );
  const pages = await call<{ data: { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } }[] }>(
    "GET",
    "me/accounts",
    { fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100" },
    long.access_token,
  );
  return pages.data.map((p) => ({
    id: p.id,
    name: p.name,
    token: p.access_token,
    igUserId: p.instagram_business_account?.id ?? null,
    igUsername: p.instagram_business_account?.username ?? null,
  }));
}
