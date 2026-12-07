import { z } from "zod";

/** Une vue de la prise de vue guidée, dans l'ordre affiché au vendeur. */
export const viewSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1),
  hint: z.string().optional(),
  required: z.boolean(),
});
export type ViewDef = z.infer<typeof viewSchema>;

export const garageSettingsSchema = z
  .object({
    channels: z.object({ instagram: z.boolean(), facebook: z.boolean() }),
    views: z.array(viewSchema).min(1).max(10),
    /** Vue utilisée pour la bannière (voiture détourée), puis replis dans l'ordre. */
    bannerViews: z.array(z.string()).min(1),
    carouselMax: z.number().int().min(2).max(10),
    export: z.object({
      bannerWidth: z.number().int().positive(),
      storyWidth: z.number().int().positive(),
      jpegQuality: z.number().int().min(50).max(100),
      keepOriginalPhotos: z.boolean(),
    }),
    /** Option vendue en Découverte, désactivée par défaut. */
    maskPlates: z.boolean(),
    /** Délai entre le carrousel et la story, en minutes. */
    storyDelayMinutes: z.number().int().min(0),
  })
  .superRefine((s, ctx) => {
    const ids = new Set(s.views.map((v) => v.id));
    if (ids.size !== s.views.length) ctx.addIssue({ code: "custom", message: "Identifiants de vue en double" });
    for (const b of s.bannerViews) {
      if (!ids.has(b)) ctx.addIssue({ code: "custom", message: `Vue bannière inconnue : ${b}` });
    }
    if (!s.channels.instagram && !s.channels.facebook) {
      // Autorisé (formule Découverte : téléchargement seulement), rien à signaler.
    }
  });

export type GarageSettings = z.infer<typeof garageSettingsSchema>;

const V = {
  frontLeft: { id: "front-left", label: "Avant gauche", hint: "3/4 avant, côté conducteur", required: true },
  frontRight: { id: "front-right", label: "Avant droit", hint: "3/4 avant, côté passager", required: true },
  rearLeft: { id: "rear-left", label: "Arrière gauche", hint: "3/4 arrière, côté conducteur", required: true },
  rearRight: { id: "rear-right", label: "Arrière droit", hint: "3/4 arrière, côté passager", required: true },
  dash1: { id: "dash-1", label: "Tableau de bord", hint: "Centré, depuis la banquette arrière", required: true },
  dash2: { id: "dash-2", label: "Tableau de bord (autre angle)", hint: "Depuis la porte conducteur", required: true },
  seatsFront: { id: "seats-front", label: "Sièges avant", required: true },
  seatsRear: { id: "seats-rear", label: "Sièges arrière", required: true },
  free1: { id: "free-1", label: "Photo libre", hint: "Coffre, jantes, compteur…", required: false },
  free2: { id: "free-2", label: "Photo libre", hint: "Coffre, jantes, compteur…", required: false },
} satisfies Record<string, ViewDef>;

/** Parcours standard du brief : 8 vues + 2 libres. */
export const DEFAULT_SETTINGS: GarageSettings = {
  channels: { instagram: true, facebook: true },
  views: [V.frontLeft, V.frontRight, V.rearLeft, V.rearRight, V.dash1, V.dash2, V.seatsFront, V.seatsRear, V.free1, V.free2],
  bannerViews: ["front-right", "front-left"],
  carouselMax: 10,
  export: { bannerWidth: 1080, storyWidth: 1080, jpegQuality: 92, keepOriginalPhotos: false },
  maskPlates: false,
  storyDelayMinutes: 3,
};

/** Pop Car : Facebook seulement, 5 vues, carrousel ≤ 9, exports 4K. */
export const POPCAR_SETTINGS: GarageSettings = {
  channels: { instagram: false, facebook: true },
  views: [V.frontLeft, V.frontRight, V.rearLeft, V.rearRight, { ...V.dash1, id: "dash-1" }],
  bannerViews: ["front-right", "front-left"],
  carouselMax: 9,
  export: { bannerWidth: 3840, storyWidth: 2160, jpegQuality: 100, keepOriginalPhotos: true },
  maskPlates: false,
  storyDelayMinutes: 3,
};

export function parseGarageSettings(input: unknown): GarageSettings {
  return garageSettingsSchema.parse(input);
}
