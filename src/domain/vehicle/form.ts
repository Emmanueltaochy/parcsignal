import { z } from "zod";

/** Options proposées en cases à cocher. Le texte libre complète. */
export const OPTION_CHOICES = [
  "Climatisation",
  "Climatisation automatique",
  "GPS",
  "Apple CarPlay / Android Auto",
  "Bluetooth",
  "Caméra de recul",
  "Radar de recul",
  "Régulateur de vitesse",
  "Jantes alliage",
  "Feux LED",
  "Démarrage sans clé",
  "Sièges chauffants",
  "Toit ouvrant",
  "Vitres teintées",
  "Attelage",
] as const;

const optInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(String(v).replace(/\s/g, ""))),
    z.number({ message: "Nombre attendu" }).int("Nombre entier attendu").min(min, `Minimum ${min}`).max(max, `Maximum ${max}`).optional(),
  );
const optText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());

/** Fiche VO saisie par le vendeur. Tout est facultatif à l'enregistrement : le contrôle « prêt à générer » est à part. */
export const vehicleFormSchema = z
  .object({
    make: z.string().trim().max(40).default(""),
    model: z.string().trim().max(40).default(""),
    engine: optText(80),
    trim: optText(60),
    year: optInt(1950, 2100),
    firstRegistration: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide").optional(),
    ),
    energy: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.enum(["ESSENCE", "DIESEL", "HYBRIDE", "HYBRIDE_RECHARGEABLE", "ELECTRIQUE", "GPL", "AUTRE"]).optional(),
    ),
    fiscalPower: optInt(1, 100),
    powerHp: optInt(10, 2000),
    gearbox: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["MANUAL", "AUTOMATIC"]).optional()),
    gears: optInt(1, 12),
    seats: optInt(1, 9),
    color: optText(40),
    mileage: optInt(0, 2_000_000),
    priceEur: optInt(100, 1_000_000),
    strikePriceEur: optInt(100, 1_000_000),
    options: z.array(z.string()).default([]),
    optionsFreeText: optText(1000),
  })
  .superRefine((v, ctx) => {
    if (v.strikePriceEur !== undefined && v.priceEur !== undefined && v.strikePriceEur <= v.priceEur) {
      ctx.addIssue({ code: "custom", path: ["strikePriceEur"], message: "Le prix barré doit être supérieur au prix" });
    }
    if (v.firstRegistration && v.year && Number(v.firstRegistration.slice(0, 4)) < v.year - 1) {
      ctx.addIssue({ code: "custom", path: ["year"], message: "Année incohérente avec la mise en circulation" });
    }
  });

export type VehicleFormValues = z.output<typeof vehicleFormSchema>;

export function vehicleFormFromData(fd: FormData) {
  const o: Record<string, unknown> = {};
  for (const k of Object.keys(vehicleFormSchema.shape)) {
    if (k === "options") o[k] = fd.getAll("options").map(String);
    else o[k] = fd.get(k) ?? undefined;
  }
  return o;
}
