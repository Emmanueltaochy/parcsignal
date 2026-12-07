"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { formDataToInput, rulesFromForm, settingsFormSchema } from "@/domain/garage/settingsForm";
import { parseGarageSettings } from "@/domain/garage/settings";

export interface SaveState {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
}

export async function saveGarageSettings(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const { userId, garage } = await requireOwner();
  const parsed = settingsFormSchema.safeParse(formDataToInput(formData));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { ok: false, message: "Corrigez les champs signalés.", errors };
  }
  const v = parsed.data;
  const settings = parseGarageSettings({
    ...(garage.settings as object),
    channels: { instagram: v.instagram, facebook: v.facebook },
    maskPlates: v.maskPlates,
  });
  const rules = rulesFromForm(v);

  await db.$transaction(async (tx) => {
    await tx.garage.update({
      where: { id: garage.id },
      data: {
        name: v.name,
        city: v.city,
        postalAddress: v.postalAddress || null,
        phone: v.phone || null,
        wazeQuery: v.wazeQuery || null,
        accessDirections: v.accessDirections || null,
        openingHours: v.openingHours,
        openingHoursShort: v.openingHoursShort || null,
        settings,
      },
    });
    await tx.brand.update({ where: { garageId: garage.id }, data: { fixedMentions: v.fixedMentions } });
    const current = await tx.textTemplate.findUnique({ where: { garageId: garage.id } });
    if (!current) {
      await tx.textTemplate.create({ data: { garageId: garage.id, body: v.template } });
    } else if (current.body !== v.template) {
      await tx.textTemplate.update({
        where: { garageId: garage.id },
        data: { body: v.template, version: { increment: 1 } },
      });
    }
    await tx.garageRule.deleteMany({ where: { garageId: garage.id } });
    await tx.garageRule.createMany({
      data: rules.map((r) => ({ garageId: garage.id, kind: r.kind, config: r.config })),
    });
    await tx.auditLog.create({
      data: { garageId: garage.id, userId, action: "garage.settings.update", entity: "Garage", entityId: garage.id },
    });
  });

  revalidatePath("/reglages");
  revalidatePath("/");
  return { ok: true, message: "Réglages enregistrés." };
}
