import { z } from "zod";
import { unknownVariables } from "@/domain/text/template";

/** Gabarit de texte d'un garage qui vient de s'inscrire (modifiable ensuite dans les réglages). */
export const STARTER_TEXT_TEMPLATE = `🚗 {MARQUE} {MODELE} {version}
📅 {annee} – 1re mise en circulation : {mec}
🛣️ {km} km
⛽ {energie} – boîte {boite}

💰 Prix : {prix} €

📞 {telephone}
📍 {garage} – {adresse}`;

// Un gabarit faux casserait la génération de tous les VO du garage : on le vérifie au chargement.
if (unknownVariables(STARTER_TEXT_TEMPLATE).length) throw new Error("STARTER_TEXT_TEMPLATE : variable inconnue");

/** Couleurs de départ (charte neutre), avant que le garage n'envoie son logo et ses couleurs. */
export const STARTER_BRAND = {
  templateSlug: "generic",
  bannerStyle: "epure",
  colors: { primary: "#1f6f43", dark: "#0f1a14", light: "#ffffff" },
  fonts: { display: "Montserrat", body: "Montserrat" },
  fixedMentions: [] as string[],
};

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Le nom du garage est obligatoire.").max(80),
  city: z.string().trim().min(2, "La ville est obligatoire.").max(80),
  phone: z
    .string()
    .trim()
    .min(1, "Le téléphone est obligatoire.")
    .refine((v) => v.replace(/\D/g, "").length >= 9, "Numéro de téléphone incomplet."),
  postalAddress: z.string().trim().min(5, "L'adresse est obligatoire.").max(200),
  legalName: z.string().trim().max(120).optional().transform((v) => v || undefined),
  siret: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/\s/g, "") : undefined))
    .refine((v) => !v || /^\d{14}$/.test(v), "Le SIRET fait 14 chiffres."),
});

export type SignupInput = z.infer<typeof signupSchema>;
