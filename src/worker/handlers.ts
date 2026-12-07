import type { HandlerMap } from "@/lib/queue";
import { classifyPhoto } from "@/server/photos";

/** Toutes les tâches de fond. Chaque PR ajoute les siennes ici. */
export const handlers: HandlerMap = {
  async ping({ at }) {
    console.info(`[worker] ping reçu (envoyé à ${at})`);
    return { ok: true };
  },
  async classifyPhoto({ photoId }) {
    await classifyPhoto(photoId);
  },
};
