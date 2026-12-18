import type { GarageSettings } from "@/domain/garage/settings";

export type Channel = "INSTAGRAM_FEED" | "INSTAGRAM_STORY" | "FACEBOOK_FEED" | "FACEBOOK_STORY";

export const CHANNEL_LABELS: Record<Channel, string> = {
  INSTAGRAM_FEED: "Instagram (carrousel)",
  INSTAGRAM_STORY: "Story Instagram",
  FACEBOOK_FEED: "Facebook (publication)",
  FACEBOOK_STORY: "Story Facebook",
};

/** La Réunion : UTC+4 toute l'année, sans heure d'été. */
export const REUNION_OFFSET = "+04:00";

/** « 2026-12-08T18:30 » saisi à La Réunion → instant UTC. null si invalide. */
export function parseReunionLocal(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00${REUNION_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatReunion(d: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Indian/Reunion", dateStyle: "full", timeStyle: "short" }).format(d);
}

/**
 * Canaux et horaires : publication principale à l'heure choisie, story quelques minutes après
 * (elle renvoie au carrousel). Seuls les réseaux activés par le garage.
 */
export function planPublications(
  settings: Pick<GarageSettings, "channels" | "storyDelayMinutes">,
  at: Date,
  /** Réseaux cochés par le vendeur pour ce VO (par défaut : tous ceux du garage). */
  only: { instagram: boolean; facebook: boolean } = { instagram: true, facebook: true },
): { channel: Channel; scheduledAt: Date }[] {
  const story = new Date(at.getTime() + settings.storyDelayMinutes * 60_000);
  const out: { channel: Channel; scheduledAt: Date }[] = [];
  const instagram = settings.channels.instagram && only.instagram;
  const facebook = settings.channels.facebook && only.facebook;
  if (instagram) out.push({ channel: "INSTAGRAM_FEED", scheduledAt: at }, { channel: "INSTAGRAM_STORY", scheduledAt: story });
  if (facebook) out.push({ channel: "FACEBOOK_FEED", scheduledAt: at }, { channel: "FACEBOOK_STORY", scheduledAt: story });
  return out;
}

/** Délai avant un nouvel essai : 1 min, 5 min, 15 min, puis abandon. */
export function retryDelayMs(attempt: number): number | null {
  return [60_000, 5 * 60_000, 15 * 60_000][attempt - 1] ?? null;
}
