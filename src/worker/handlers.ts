import type { HandlerMap } from "@/lib/queue";
import { classifyPhoto } from "@/server/photos";
import { failStuckAssets, generateAll, generateVideo } from "@/server/studio";
import { runPublication } from "@/server/publish";

/** Toutes les tâches de fond. Chaque PR ajoute les siennes ici. */
export const handlers: HandlerMap = {
  async ping({ at }) {
    console.info(`[worker] ping reçu (envoyé à ${at})`);
    return { ok: true };
  },
  async classifyPhoto({ photoId }) {
    await classifyPhoto(photoId);
  },
  async generate({ vehicleId }) {
    try {
      await generateAll(vehicleId);
    } catch (e) {
      await failStuckAssets(vehicleId, "Création interrompue : réessayez.").catch(() => undefined);
      throw e;
    }
  },
  async video({ vehicleId }) {
    await generateVideo(vehicleId);
  },
  async publish({ publicationId }) {
    await runPublication(publicationId);
  },
};
