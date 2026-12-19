import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import type { AssetKind, Prisma } from "@/generated/prisma/client";
import { PLANS } from "@/domain/billing/plans";
import { garageAccess, monthUsage } from "./billing";
import { can } from "@/domain/billing/access";
import { VIDEO_MAX_IMAGES, VIDEO_TIMELINE } from "@/domain/video/timeline";
import { renderVideo } from "./video";
import { parseGarageSettings, type GarageSettings } from "@/domain/garage/settings";
import { pickView, visualLabels } from "@/domain/render/labels";
import { buildListing, checkEditedListing } from "@/domain/text/listing";
import { marketBody, marketTitle } from "@/domain/text/market";
import { parseRule, type Rule } from "@/domain/text/rules";
import { usedVariables } from "@/domain/text/template";
import { missingForGeneration } from "@/domain/vehicle/readiness";
import { db } from "@/lib/db";
import { getQueue } from "@/lib/queue";
import { backgroundRemover } from "./cutout";
import { locatePlates, maskBoxes } from "./plateMask";
import { blurredFrame, plainJpeg } from "./render/carousel";
import { renderImage, renderPdf } from "./render/browser";
import { dataUrl } from "./render/html";
import { nadAutosBanner } from "./render/templates/nadAutos";
import { popCarBanner } from "./render/templates/popCar";
import { poster } from "./render/templates/poster";
import { STORY_STYLES, story } from "./render/templates/story";
import type { RenderSpec, TemplateInput } from "./render/templates/types";
import { styledBanner } from "./render/templates/styles";
import { BANNER_SIZES, bannerVariants, resolveBannerStyle, type BannerStyle, type BannerVariant } from "@/domain/render/bannerStyles";
import { storage } from "./storage";
import { writeHook } from "./textAi";
import { garageFacts, vehicleFacts } from "./vehicle";

/** À changer quand un gabarit change : tous les supports seront refaits. */
export const TEMPLATE_VERSION = "2026-12-07.1";

async function loadContext(vehicleId: string) {
  const vehicle = await db.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    include: {
      garage: { include: { brand: true, textTemplate: true, rules: true, subscription: true } },
      photos: { where: { NOT: { storageKey: "" } }, orderBy: { position: "asc" } },
      listingText: true,
    },
  });
  const settings = parseGarageSettings(vehicle.garage.settings);
  const rules: Rule[] = vehicle.garage.rules.filter((r) => r.enabled).map(parseRule);
  return { vehicle, garage: vehicle.garage, settings, rules };
}
type Ctx = Awaited<ReturnType<typeof loadContext>>;

/** Supports à produire pour ce VO, selon le gabarit et les canaux du garage. */
export function plannedAssets(templateSlug: string, settings: GarageSettings, photoIds: string[]): { kind: AssetKind; variant: string }[] {
  const banners = bannerVariants(templateSlug);
  const carousel = photoIds.slice(0, Math.max(0, settings.carouselMax - 1));
  return [
    ...banners.map((variant) => ({ kind: "BANNER" as const, variant })),
    { kind: "STORY" as const, variant: "default" },
    ...carousel.map((id, i) => ({ kind: "CAROUSEL_ITEM" as const, variant: `${String(i + 1).padStart(2, "0")}-${id}` })),
    { kind: "POSTER_PDF" as const, variant: "default" },
  ];
}

export type GenerationRefusal =
  | { error: "missing"; fields: string[] }
  | { error: "no-photo" }
  | { error: "quota"; limit: number }
  | { error: "abonnement" };

/**
 * Lance la génération (bouton « Créer les supports »). Le VO compte dans le quota du mois
 * à sa première génération ; régénérer ensuite est gratuit.
 */
export async function requestGeneration(vehicleId: string): Promise<{ ok: true } | GenerationRefusal> {
  const ctx = await loadContext(vehicleId);
  const { vehicle, garage, settings } = ctx;
  const missing = missingForGeneration(vehicleFacts(vehicle), garage.textTemplate?.body ?? "", garageFacts(garage));
  if (missing.length) return { error: "missing", fields: missing };
  if (!pickView(vehicle.photos, settings.bannerViews)) return { error: "no-photo" };

  const access = await garageAccess(garage.id);
  if (!access.ok) return { error: "abonnement" };
  if (!vehicle.generatedAt) {
    if ((await monthUsage(garage, access.plan)).exceeded) return { error: "quota", limit: PLANS[access.plan].monthlyVehicles };
    await db.vehicle.update({ where: { id: vehicle.id }, data: { generatedAt: new Date() } });
  }

  const planned = plannedAssets(garage.brand?.templateSlug ?? "generic", settings, vehicle.photos.map((p) => p.id));
  await db.asset.deleteMany({
    where: { vehicleId, NOT: { OR: planned.map((p) => ({ kind: p.kind, variant: p.variant })) }, kind: { not: "VIDEO" } },
  });
  for (const p of planned) {
    await db.asset.upsert({
      where: { vehicleId_kind_variant: { vehicleId, kind: p.kind, variant: p.variant } },
      create: { vehicleId, kind: p.kind, variant: p.variant, inputHash: "", status: "PENDING" },
      update: { status: "PENDING", error: null },
    });
  }
  await db.vehicle.update({ where: { id: vehicleId }, data: { validatedAt: null, validatedById: null } });
  await (await getQueue()).add("generate", { vehicleId }, { attempts: 1 });
  return { ok: true };
}

/** Bannière dans le style choisi : « Signature » = gabarit propre au garage, sinon un style construit sur sa charte. */
function bannerSpec(slug: string, style: BannerStyle, input: TemplateInput, variant: BannerVariant): RenderSpec {
  if (style !== "signature") return styledBanner(style, input, variant);
  return slug === "pop-car" ? popCarBanner(input) : nadAutosBanner(input, variant === "landscape" ? "4x5" : variant);
}

const hash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16);

/** Photo prête pour les visuels : plaques masquées si l'option est active (résultat mis en cache). */
async function visualPhoto(ctx: Ctx, photo: { id: string; storageKey: string }): Promise<Buffer> {
  const s = storage();
  if (!ctx.settings.maskPlates) return s.get(photo.storageKey);
  const maskedKey = photo.storageKey.replace(/\.jpg$/, "-masked.jpg");
  try {
    return await s.get(maskedKey);
  } catch {
    const original = await s.get(photo.storageKey);
    const found = await locatePlates(original);
    if (!found) return original; // pas d'IA : signalé sur l'écran de vérification
    if (found.costMicros) await cost(ctx, "AI_VISION", "plate-mask", found.costMicros);
    const colors = (ctx.garage.brand?.colors ?? {}) as Record<string, string>;
    const masked = await maskBoxes(original, found.boxes, colors.primary ?? colors.navy ?? "#111111");
    await s.put(maskedKey, masked, "image/jpeg");
    return masked;
  }
}

async function cost(ctx: Ctx, kind: "AI_TEXT" | "AI_VISION" | "BG_REMOVAL" | "VIDEO_CPU", provider: string, amountMicros: number) {
  if (amountMicros <= 0) return;
  await db.costEvent.create({
    data: { garageId: ctx.garage.id, vehicleId: ctx.vehicle.id, kind, provider, amountMicros: BigInt(amountMicros) },
  });
}

async function asDataUrl(buf: Buffer, maxSide: number): Promise<string> {
  const small = await sharp(buf).resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer();
  return dataUrl(small, "image/jpeg");
}

async function brandFile(key: string | null | undefined): Promise<string | null> {
  if (!key) return null;
  try {
    const buf = await storage().get(key);
    return dataUrl(buf, key.endsWith(".png") ? "image/png" : "image/jpeg");
  } catch {
    return null;
  }
}

/** Voiture détourée de la photo bannière, mise en cache à côté de la photo. */
async function cutoutOf(ctx: Ctx, photo: { storageKey: string }, jpeg: Buffer): Promise<string | null> {
  const s = storage();
  const key = photo.storageKey.replace(/\.jpg$/, `${ctx.settings.maskPlates ? "-masked" : ""}-cutout.png`);
  try {
    return dataUrl(await s.get(key), "image/png");
  } catch {
    const res = await backgroundRemover().remove(jpeg);
    await cost(ctx, "BG_REMOVAL", res.provider, res.costMicros);
    if (!res.png) return null;
    await s.put(key, res.png, "image/png");
    return dataUrl(res.png, "image/png");
  }
}

async function templateInput(ctx: Ctx, bannerMaxSide: number): Promise<{ input: TemplateInput; inputKey: unknown }> {
  const { vehicle, garage, settings } = ctx;
  const brand = garage.brand;
  const photos = vehicle.photos;
  const bannerPhoto = pickView(photos, settings.bannerViews);
  const front = pickView(photos, ["front-left"]);
  const dash = pickView(photos, ["dash-1"]);
  const rear = pickView(photos, ["rear-right"]);
  const load = async (p: (typeof photos)[number] | null, side: number) => (p ? asDataUrl(await visualPhoto(ctx, p), side) : null);

  const backdrop = await brandFile(brand?.bannerBackdropKey);
  let cutout: string | null = null;
  let bannerData: string | null = null;
  if (bannerPhoto) {
    const jpeg = await visualPhoto(ctx, bannerPhoto);
    bannerData = await asDataUrl(jpeg, bannerMaxSide);
    if (backdrop) cutout = await cutoutOf(ctx, bannerPhoto, jpeg);
  }
  const stamp = vehicle.status === "SOLD" ? "VENDU" : vehicle.status === "RESERVED" ? "RÉSERVÉ" : null;
  const input: TemplateInput = {
    labels: visualLabels(vehicleFacts(vehicle)),
    garage: {
      name: garage.name,
      city: garage.city,
      phone: garage.phone,
      postalAddress: garage.postalAddress,
      wazeQuery: garage.wazeQuery,
      openingHours: garage.openingHours,
      openingHoursShort: garage.openingHoursShort,
      slogan: garage.slogan,
      fixedMentions: brand?.fixedMentions ?? [],
    },
    colors: (brand?.colors ?? {}) as Record<string, string>,
    logo: await brandFile(brand?.logoKey),
    backdrop,
    bannerPhoto: bannerData,
    cutout,
    story: { front: await load(front, 1600), dash: await load(dash, 1600), rear: await load(rear, 1600) },
    stamp,
  };
  const inputKey = {
    v: TEMPLATE_VERSION,
    labels: input.labels,
    garage: input.garage,
    colors: input.colors,
    brand: [brand?.logoKey, brand?.bannerBackdropKey],
    photos: [bannerPhoto?.id, front?.id, dash?.id, rear?.id],
    mask: settings.maskPlates,
    stamp,
    export: settings.export,
  };
  return { input, inputKey };
}

/** Tâche de fond : produit tous les supports prévus, puis le texte. */
export async function generateAll(vehicleId: string) {
  const ctx = await loadContext(vehicleId);
  const { vehicle, garage, settings } = ctx;
  const slug = garage.brand?.templateSlug ?? "generic";
  const exp = settings.export;
  const assets = await db.asset.findMany({ where: { vehicleId } });
  const prefix = `garages/${garage.id}/vehicles/${vehicle.id}/assets`;
  const s = storage();

  let shared: Awaited<ReturnType<typeof templateInput>> | undefined;
  const getInput = async () => (shared ??= await templateInput(ctx, slug === "pop-car" ? 2400 : 1600));

  try {
    await writeListing(ctx);
  } catch (e) {
    console.error("[studio] texte en échec", e);
  }

  try {
    for (const asset of assets) {
    if (asset.kind === "VIDEO") continue;
    try {
      const { input, inputKey } = await getInput();
      const photoId = asset.kind === "CAROUSEL_ITEM" ? asset.variant.split("-").slice(1).join("-") : null;
      const photo = photoId ? vehicle.photos.find((p) => p.id === photoId) : null;
      const style = asset.kind === "BANNER" ? resolveBannerStyle(vehicle.bannerStyle, garage.brand?.bannerStyle) : undefined;
      const inputHash = hash({ inputKey, kind: asset.kind, variant: asset.variant, photo: photo?.dhash, ig: settings.channels.instagram, style });
      if (asset.status === "DONE" && asset.inputHash === inputHash && asset.storageKey) continue;

      let body: Buffer;
      let ext = "jpg";
      let type = "image/jpeg";
      if (asset.kind === "BANNER") {
        const spec = bannerSpec(slug, style!, input, asset.variant as BannerVariant);
        body = await renderImage(spec.html, {
          width: spec.width,
          height: spec.height,
          outputWidth: Math.max(spec.width, exp.bannerWidth),
          format: "jpeg",
          quality: exp.jpegQuality,
        });
      } else if (asset.kind === "STORY") {
        const spec = story(input, STORY_STYLES[slug] ?? STORY_STYLES["nad-autos"]!);
        body = await renderImage(spec.html, { width: spec.width, height: spec.height, outputWidth: exp.storyWidth, format: "jpeg", quality: Math.min(exp.jpegQuality, 100) });
      } else if (asset.kind === "POSTER_PDF") {
        body = await renderPdf(poster(input, vehicle.options, input.colors.primary ?? input.colors.navy ?? "#111"));
        ext = "pdf";
        type = "application/pdf";
      } else if (asset.kind === "CAROUSEL_ITEM" && photo) {
        const jpeg = await visualPhoto(ctx, photo);
        body = settings.channels.instagram
          ? await blurredFrame(jpeg, { width: 1080, height: 1350, quality: exp.jpegQuality })
          : await plainJpeg(jpeg, { maxSide: exp.keepOriginalPhotos ? null : 2048, quality: exp.jpegQuality });
      } else {
        // Photo retirée du carrousel entre-temps : ce support n'a plus lieu d'être.
        await db.asset.delete({ where: { id: asset.id } });
        continue;
      }
      const key = `${prefix}/${asset.kind.toLowerCase()}-${asset.variant}-${inputHash.slice(0, 8)}.${ext}`;
      await s.put(key, body, type);
      if (asset.storageKey && asset.storageKey !== key) await s.delete(asset.storageKey).catch(() => undefined);
      await db.asset.update({ where: { id: asset.id }, data: { storageKey: key, inputHash, status: "DONE", error: null } });
    } catch (e) {
      console.error(`[studio] ${asset.kind}/${asset.variant} en échec`, e);
      await db.asset.update({ where: { id: asset.id }, data: { status: "FAILED", error: e instanceof Error ? e.message.slice(0, 300) : "Erreur" } });
    }
    }
  } finally {
    // Aucun support ne doit rester « en préparation » une fois le passage terminé.
    await failStuckAssets(vehicleId, "Création interrompue : réessayez.");
  }
}

/** Au-delà, un support « en préparation » est considéré bloqué (worker arrêté, panne…). */
const STALL_MS = 5 * 60_000;

/** Supports bloqués depuis plus de 5 minutes : marqués en échec pour proposer « Réessayer ». */
export async function expireStalledAssets(vehicleId: string) {
  await db.asset.updateMany({
    where: { vehicleId, kind: { not: "VIDEO" }, status: { in: ["PENDING", "RUNNING"] }, updatedAt: { lt: new Date(Date.now() - STALL_MS) } },
    data: { status: "FAILED", error: "Création bloquée : réessayez." },
  });
}

/** Supports encore « en préparation » : marqués en échec pour pouvoir réessayer. */
export async function failStuckAssets(vehicleId: string, error: string) {
  await db.asset.updateMany({
    where: { vehicleId, kind: { not: "VIDEO" }, status: { in: ["PENDING", "RUNNING"] } },
    data: { status: "FAILED", error },
  });
}

/** Texte d'annonce : gabarit + accroche IA éventuelle + règles ; un texte modifié à la main est conservé. */
async function writeListing(ctx: Ctx) {
  const { vehicle, garage, rules } = ctx;
  const template = garage.textTemplate?.body ?? "";
  const labels = visualLabels(vehicleFacts(vehicle));
  const previous = vehicle.listingText;
  const aiFields = (previous?.aiFields ?? {}) as { accroche?: string; accrocheFor?: string };
  const facts = vehicleFacts(vehicle);
  const gf = garageFacts(garage);

  let accroche = aiFields.accroche;
  const factsKey = hash(labels);
  if (usedVariables(template).includes("accroche") && (!accroche || aiFields.accrocheFor !== factsKey)) {
    const forbidden = rules.flatMap((r) => (r.kind === "FORBIDDEN_PHRASE" ? r.config.phrases : []));
    const res = await writeHook(labels, rules, forbidden);
    await cost(ctx, "AI_TEXT", res.provider, res.costMicros);
    accroche = res.hook;
  }
  const generated = buildListing({ template, rules, vehicle: facts, garage: gf, ai: accroche ? { accroche } : undefined });
  const keepEdited = previous?.editedByUser ?? false;
  const body = keepEdited ? previous!.body : generated.text;
  const check = keepEdited ? checkEditedListing(body, { rules, vehicle: facts, garage: gf }) : generated;
  const data = {
    body,
    generatedBody: generated.text,
    aiFields: { accroche: accroche ?? null, accrocheFor: factsKey } as Prisma.InputJsonValue,
    ruleViolations: check.violations as unknown as Prisma.InputJsonValue,
    marketTitle: marketTitle(labels),
    marketBody: marketBody(body),
  };
  await db.listingText.upsert({
    where: { vehicleId: vehicle.id },
    create: { vehicleId: vehicle.id, editedByUser: false, ...data },
    update: data,
  });
}

/** Le vendeur modifie le texte : contrôle immédiat des règles. */
export async function saveEditedListing(vehicleId: string, body: string) {
  const ctx = await loadContext(vehicleId);
  const check = checkEditedListing(body, { rules: ctx.rules, vehicle: vehicleFacts(ctx.vehicle), garage: garageFacts(ctx.garage) });
  await db.listingText.update({
    where: { vehicleId },
    data: {
      body,
      editedByUser: body !== ctx.vehicle.listingText?.generatedBody,
      ruleViolations: check.violations as unknown as Prisma.InputJsonValue,
      marketBody: marketBody(body),
    },
  });
  return check;
}

// ───── Vidéo verticale (formules Pro et Parc) ─────

/** Demande la vidéo : à partir des supports déjà prêts (bannière, carrousel, story). */
export async function requestVideo(vehicleId: string): Promise<{ ok: true } | { error: "formule" | "pas-pret" }> {
  const vehicle = await db.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
  if (!can.video(await garageAccess(vehicle.garageId))) return { error: "formule" };
  const ready = await db.asset.count({ where: { vehicleId, status: "DONE", kind: { in: ["BANNER", "STORY"] } } });
  if (ready === 0) return { error: "pas-pret" };
  await db.asset.upsert({
    where: { vehicleId_kind_variant: { vehicleId, kind: "VIDEO", variant: "default" } },
    create: { vehicleId, kind: "VIDEO", variant: "default", inputHash: "", status: "PENDING" },
    update: { status: "PENDING", error: null },
  });
  await (await getQueue()).add("video", { vehicleId }, { attempts: 1 });
  return { ok: true };
}

/** Coût CPU estimé : ~0,05 € par heure de vCPU (instance Scaleway), en micro-euros par seconde. */
const VIDEO_MICROS_PER_SECOND = 14;

export async function generateVideo(vehicleId: string) {
  const ctx = await loadContext(vehicleId);
  const s = storage();
  const asset = await db.asset.findUniqueOrThrow({ where: { vehicleId_kind_variant: { vehicleId, kind: "VIDEO", variant: "default" } } });
  try {
    const done = await db.asset.findMany({ where: { vehicleId, status: "DONE", kind: { in: ["BANNER", "CAROUSEL_ITEM", "STORY"] } } });
    const banner = ["4x5", "landscape", "1x1"].map((v) => done.find((a) => a.kind === "BANNER" && a.variant === v)).find(Boolean);
    const items = done.filter((a) => a.kind === "CAROUSEL_ITEM").sort((a, b) => a.variant.localeCompare(b.variant));
    const story = done.find((a) => a.kind === "STORY");
    // Bannière en ouverture, photos, et la story (coordonnées du garage) pour finir.
    const sources = [banner, ...items.slice(0, VIDEO_MAX_IMAGES - 2), story].filter((a): a is NonNullable<typeof a> => Boolean(a?.storageKey));
    const inputHash = hash(sources.map((a) => a.storageKey));
    if (asset.status === "DONE" && asset.inputHash === inputHash && asset.storageKey) return;
    await db.asset.update({ where: { id: asset.id }, data: { status: "RUNNING" } });
    const frames = await Promise.all(
      sources.map(async (a) => {
        const img = await s.get(a.storageKey!);
        return a.kind === "STORY"
          ? sharp(img).resize(VIDEO_TIMELINE.width, VIDEO_TIMELINE.height, { fit: "cover" }).jpeg({ quality: 92 }).toBuffer()
          : blurredFrame(img, { width: VIDEO_TIMELINE.width, height: VIDEO_TIMELINE.height, quality: 92 });
      }),
    );
    const { mp4, cpuSeconds } = await renderVideo(frames);
    const key = `garages/${ctx.garage.id}/vehicles/${vehicleId}/assets/video-${inputHash.slice(0, 8)}.mp4`;
    await s.put(key, mp4, "video/mp4");
    if (asset.storageKey && asset.storageKey !== key) await s.delete(asset.storageKey).catch(() => undefined);
    await db.asset.update({ where: { id: asset.id }, data: { storageKey: key, inputHash, status: "DONE", error: null } });
    await cost(ctx, "VIDEO_CPU", "ffmpeg", Math.round(cpuSeconds * VIDEO_MICROS_PER_SECOND));
  } catch (e) {
    console.error("[studio] vidéo en échec", e);
    await db.asset.update({ where: { id: asset.id }, data: { status: "FAILED", error: "La vidéo n’a pas pu être créée." } });
  }
}

/**
 * Aperçu d'un style de bannière pour ce VO (petite image, gardée en cache tant que rien ne change).
 * Sert au choix du style sur l'écran de vérification, avant ou après la création des supports.
 */
let previewQueue: Promise<unknown> = Promise.resolve();
export async function bannerPreview(vehicleId: string, style: BannerStyle): Promise<Buffer> {
  const ctx = await loadContext(vehicleId);
  const slug = ctx.garage.brand?.templateSlug ?? "generic";
  const variant = bannerVariants(slug)[0]!;
  const s = storage();
  // Un rendu à la fois dans le processus web (Chromium partagé, mémoire comptée).
  const run = previewQueue.then(async () => {
    const { input, inputKey } = await templateInput(ctx, 1200);
    const key = `garages/${ctx.garage.id}/vehicles/${vehicleId}/previews/${style}-${hash({ inputKey, style, variant })}.jpg`;
    try {
      return await s.get(key);
    } catch {
      const spec = bannerSpec(slug, style, input, variant);
      const width = Math.round(560 * (spec.width / BANNER_SIZES[variant].w));
      const jpeg = await renderImage(spec.html, { width: spec.width, height: spec.height, outputWidth: width, format: "jpeg", quality: 80 });
      await s.put(key, jpeg, "image/jpeg");
      return jpeg;
    }
  });
  previewQueue = run.catch(() => undefined);
  return run;
}
