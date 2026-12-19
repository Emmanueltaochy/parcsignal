/**
 * Chiffres du tableau de bord d'un garage, calculés à partir des lignes déjà chargées.
 * Fonctions pures : testées sans base de données.
 */

export interface DashVehicle {
  id: string;
  status: "DRAFT" | "READY" | "PUBLISHED" | "RESERVED" | "SOLD" | "ARCHIVED";
  createdAt: Date;
  generatedAt: Date | null;
  validatedAt: Date | null;
  soldAt: Date | null;
  priceCents: number | null;
  siteViews: number;
}

export interface DashLead {
  kind: "FORM" | "CALL" | "WHATSAPP" | "DIRECTIONS";
  createdAt: Date;
  handledAt: Date | null;
}

/** Temps de préparation d'un VO à la main, et avec ParcSignal (mêmes hypothèses que le simulateur de la landing). */
export const MINUTES_BY_HAND = 90;
export const MINUTES_WITH_PARCSIGNAL = 10;

const IN_STOCK = new Set(["DRAFT", "READY", "PUBLISHED", "RESERVED"]);
const within = (d: Date | null, start: Date, end: Date) => d !== null && d >= start && d < end;

export function dashboardStats(vehicles: DashVehicle[], leads: DashLead[], month: { start: Date; end: Date }) {
  const stock = vehicles.filter((v) => IN_STOCK.has(v.status));
  const soldThisMonth = vehicles.filter((v) => v.status === "SOLD" && within(v.soldAt, month.start, month.end));
  const daysToSell = soldThisMonth.map((v) => (v.soldAt!.getTime() - v.createdAt.getTime()) / 86_400_000);
  const generated = vehicles.filter((v) => within(v.generatedAt, month.start, month.end)).length;
  const monthLeads = leads.filter((l) => within(l.createdAt, month.start, month.end));
  return {
    stockCount: stock.length,
    stockValueCents: stock.reduce((t, v) => t + (v.priceCents ?? 0), 0),
    onlineCount: stock.filter((v) => v.status === "PUBLISHED").length,
    soldCount: soldThisMonth.length,
    avgDaysToSell: daysToSell.length ? Math.round(daysToSell.reduce((a, b) => a + b, 0) / daysToSell.length) : null,
    generatedCount: generated,
    /** Heures récupérées ce mois (estimation) : VO préparés × temps gagné par VO. */
    hoursSaved: Math.round((generated * (MINUTES_BY_HAND - MINUTES_WITH_PARCSIGNAL)) / 6) / 10,
    contactsCount: monthLeads.length,
    formsCount: monthLeads.filter((l) => l.kind === "FORM").length,
    callsCount: monthLeads.filter((l) => l.kind === "CALL" || l.kind === "WHATSAPP").length,
    stockViews: stock.reduce((t, v) => t + v.siteViews, 0),
  };
}

export interface TodoInput {
  vehicles: DashVehicle[];
  leadsToCall: number;
  staleCount: number;
  failedPublications: number;
}

export interface Todo {
  id: string;
  label: string;
  count: number;
  href: string;
  tone: "alert" | "warn" | "info";
}

/** Ce que le garage a à faire aujourd'hui, du plus urgent au moins urgent. Vide : tout est à jour. */
export function todoList(i: TodoInput): Todo[] {
  const toComplete = i.vehicles.filter((v) => v.status === "DRAFT" && !v.generatedAt).length;
  const toValidate = i.vehicles.filter((v) => v.generatedAt && !v.validatedAt && IN_STOCK.has(v.status)).length;
  const items: Todo[] = [
    { id: "leads", label: "prospects à rappeler", count: i.leadsToCall, href: "/prospects", tone: "alert" },
    { id: "failed", label: "publications en échec", count: i.failedPublications, href: "/#publications", tone: "alert" },
    { id: "validate", label: "VO à relire et valider", count: toValidate, href: "/stock?filtre=valider", tone: "warn" },
    { id: "complete", label: "fiches à compléter", count: toComplete, href: "/stock?filtre=brouillon", tone: "warn" },
    { id: "stale", label: "VO en ligne depuis 3 semaines à relancer", count: i.staleCount, href: "/stock?filtre=relancer", tone: "info" },
  ];
  return items.filter((t) => t.count > 0);
}
