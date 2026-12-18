"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { BLOCKS, HOME_SLUG, PAGE_TEMPLATES, blockFromForm, cleanPageSlug, newBlockId, parseBlocks, templateBlocks, type Block } from "@/domain/site/blocks";
import { saveSiteImage } from "@/server/sitePages";
import type { Prisma } from "@/generated/prisma/client";

const LIST = "/reglages/site/pages";
const edit = (id: string) => `${LIST}/${id}`;

async function ownPage(pageId: string) {
  const { garage } = await requireOwner();
  const page = await db.sitePage.findFirst({ where: { id: pageId, garageId: garage.id } });
  if (!page) redirect(LIST);
  return { garage, page, blocks: parseBlocks(page.blocks) };
}

async function saveBlocks(pageId: string, blocks: Block[]) {
  await db.sitePage.update({ where: { id: pageId }, data: { blocks: blocks as unknown as Prisma.InputJsonValue } });
}

/** Nouvelle page à partir d'un modèle : elle naît hors ligne. */
export async function createPageAction(templateId: string) {
  const { garage } = await requireOwner();
  const tpl = PAGE_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) redirect(LIST);
  const existing = await db.sitePage.findMany({ where: { garageId: garage.id }, select: { slug: true } });
  if (tpl.slug === HOME_SLUG && existing.some((p) => p.slug === HOME_SLUG)) {
    const home = await db.sitePage.findUniqueOrThrow({ where: { garageId_slug: { garageId: garage.id, slug: HOME_SLUG } } });
    redirect(edit(home.id));
  }
  let slug = tpl.slug;
  for (let i = 2; existing.some((p) => p.slug === slug); i++) slug = `${tpl.slug}-${i}`;
  const page = await db.sitePage.create({
    data: {
      garageId: garage.id,
      slug,
      title: tpl.title,
      position: existing.length,
      blocks: templateBlocks(tpl.id) as unknown as Prisma.InputJsonValue,
    },
  });
  redirect(edit(page.id));
}

export async function savePageAction(pageId: string, form: FormData) {
  const { garage, page } = await ownPage(pageId);
  const title = String(form.get("title") ?? "").trim().slice(0, 60);
  const isHome = page.slug === HOME_SLUG;
  const slug = isHome ? HOME_SLUG : cleanPageSlug(String(form.get("slug") ?? ""));
  if (!title) redirect(`${edit(page.id)}?erreur=titre`);
  if (!slug) redirect(`${edit(page.id)}?erreur=adresse`);
  const taken = await db.sitePage.findFirst({ where: { garageId: garage.id, slug, NOT: { id: page.id } } });
  if (taken) redirect(`${edit(page.id)}?erreur=adresse-prise`);
  await db.sitePage.update({
    where: { id: page.id },
    data: { title, slug, description: String(form.get("description") ?? "").trim().slice(0, 160) || null, published: form.get("published") === "on" },
  });
  revalidatePath(`/site/${garage.slug}`, "layout");
  redirect(`${edit(page.id)}?ok=1`);
}

export async function saveBlockAction(pageId: string, blockId: string, form: FormData) {
  const { garage, page, blocks } = await ownPage(pageId);
  const i = blocks.findIndex((b) => b.id === blockId);
  if (i < 0) redirect(edit(page.id));
  // Photos : nouvelle photo envoyée, ou photo retirée.
  const images: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (key.endsWith("__file") && value instanceof File && value.size > 0) {
      const saved = await saveSiteImage(garage.id, value);
      if (saved) images[key.slice(0, -6)] = saved;
    }
    if (key.endsWith("__remove") && value === "on") images[key.slice(0, -8)] = "";
  }
  const next = blockFromForm(blocks[i]!.type, blockId, Object.fromEntries(form.entries()), images);
  if (next) blocks[i] = next;
  await saveBlocks(page.id, blocks);
  revalidatePath(`/site/${garage.slug}`, "layout");
  redirect(`${edit(page.id)}?bloc=${blockId}#${blockId}`);
}

export async function addBlockAction(pageId: string, form: FormData) {
  const { page, blocks } = await ownPage(pageId);
  const type = String(form.get("type"));
  if (!BLOCKS.some((b) => b.type === type)) redirect(edit(page.id));
  const block = parseBlocks([{ id: newBlockId(), type, data: {}, items: [] }])[0]!;
  await saveBlocks(page.id, [...blocks, block]);
  redirect(`${edit(page.id)}?bloc=${block.id}#${block.id}`);
}

export async function moveBlockAction(pageId: string, blockId: string, dir: -1 | 1) {
  const { page, blocks } = await ownPage(pageId);
  const i = blocks.findIndex((b) => b.id === blockId);
  const j = i + dir;
  if (i >= 0 && j >= 0 && j < blocks.length) [blocks[i], blocks[j]] = [blocks[j]!, blocks[i]!];
  await saveBlocks(page.id, blocks);
  redirect(`${edit(page.id)}#${blockId}`);
}

export async function deleteBlockAction(pageId: string, blockId: string) {
  const { page, blocks } = await ownPage(pageId);
  await saveBlocks(page.id, blocks.filter((b) => b.id !== blockId));
  redirect(edit(page.id));
}

export async function deletePageAction(pageId: string) {
  const { garage, page } = await ownPage(pageId);
  await db.sitePage.delete({ where: { id: page.id } });
  revalidatePath(`/site/${garage.slug}`, "layout");
  redirect(LIST);
}

/** Ordre des pages dans le menu du site. */
export async function movePageAction(pageId: string, dir: -1 | 1) {
  const { garage } = await ownPage(pageId);
  const pages = await db.sitePage.findMany({ where: { garageId: garage.id }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const i = pages.findIndex((p) => p.id === pageId);
  const j = i + dir;
  if (j >= 0 && j < pages.length) [pages[i], pages[j]] = [pages[j]!, pages[i]!];
  await db.$transaction(pages.map((p, position) => db.sitePage.update({ where: { id: p.id }, data: { position } })));
  revalidatePath(`/site/${garage.slug}`, "layout");
  redirect(LIST);
}
