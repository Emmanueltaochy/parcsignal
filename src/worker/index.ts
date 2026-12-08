import "dotenv/config";
import { Worker } from "bullmq";
import { QUEUE_NAME, type JobName } from "@/lib/queue";
import { env } from "@/lib/env";
import { handlers } from "./handlers";

/**
 * Processus worker : rendus (Playwright), vidéo (ffmpeg), publications programmées.
 * Sans REDIS_URL, les tâches tournent dans le processus Next.js (file en mémoire) : ce worker est inutile.
 */
async function main() {
  if (!env.REDIS_URL) {
    console.info("[worker] REDIS_URL absent : file en mémoire dans l'application, rien à faire ici.");
    return;
  }
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      const handler = handlers[job.name as JobName];
      if (!handler) throw new Error(`Tâche inconnue : ${job.name}`);
      return handler(job.data);
    },
    { connection: { url: env.REDIS_URL }, concurrency: Math.max(1, Number(process.env.WORKER_CONCURRENCY) || 2) },
  );
  worker.on("failed", (job, err) => console.error(`[worker] ${job?.name} ${job?.id} en échec :`, err.message));
  console.info("[worker] prêt");
  const { recoverPublications } = await import("@/server/publish");
  const n = await recoverPublications();
  if (n) console.info(`[worker] ${n} publication(s) en retard relancée(s)`);
  const stop = async () => {
    await worker.close();
    process.exit(0);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

void main();
