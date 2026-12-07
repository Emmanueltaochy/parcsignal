import type { HandlerMap } from "@/lib/queue";

/** Toutes les tâches de fond. Chaque PR ajoute les siennes ici. */
export const handlers: HandlerMap = {
  async ping({ at }) {
    console.info(`[worker] ping reçu (envoyé à ${at})`);
    return { ok: true };
  },
};
