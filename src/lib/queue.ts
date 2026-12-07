import { randomUUID } from "node:crypto";

/**
 * File de tâches : BullMQ (Redis) en production, file en mémoire sinon.
 * En mémoire, les tâches tournent dans le processus Next.js : pratique pour la démo,
 * mais perdues au redémarrage. Ne pas utiliser en production.
 */

export const QUEUE_NAME = "parcsignal";

export type JobPayloads = {
  ping: { at: string };
  /** Analyse IA d'une photo (vue reconnue, qualité). */
  classifyPhoto: { photoId: string };
  /** Production de tous les supports d'un VO (bannières, story, carrousel, affichette, texte). */
  generate: { vehicleId: string };
  /** Publication programmée (Instagram / Facebook). */
  publish: { publicationId: string };
  /** Vidéo verticale (ffmpeg). */
  video: { vehicleId: string };
  // Ajoutés par les PR suivantes : render, publish, video…
};
export type JobName = keyof JobPayloads;
export type JobHandler<N extends JobName> = (data: JobPayloads[N]) => Promise<unknown>;
export type HandlerMap = { [N in JobName]: JobHandler<N> };

export interface AddOptions {
  delayMs?: number;
  jobId?: string;
  attempts?: number;
}

export interface JobQueue {
  readonly kind: "redis" | "memory";
  add<N extends JobName>(name: N, data: JobPayloads[N], opts?: AddOptions): Promise<string>;
  close(): Promise<void>;
}

/** Plus grand délai accepté par setTimeout (2^31 - 1 ms). */
export const MAX_TIMEOUT_MS = 2_147_483_647;

export class MemoryQueue implements JobQueue {
  readonly kind = "memory" as const;
  private timers = new Set<NodeJS.Timeout>();
  constructor(private readonly handlers: () => Promise<HandlerMap>) {}

  async add<N extends JobName>(name: N, data: JobPayloads[N], opts: AddOptions = {}): Promise<string> {
    const id = opts.jobId ?? randomUUID();
    const attempts = Math.max(1, opts.attempts ?? 3);
    const run = async (attempt: number): Promise<void> => {
      const handler = (await this.handlers())[name] as JobHandler<N>;
      try {
        await handler(data);
      } catch (err) {
        if (attempt < attempts) return run(attempt + 1);
        console.error(`[queue:memory] ${name} ${id} en échec après ${attempts} essais`, err);
      }
    };
    // setTimeout déborde au-delà de ~24,8 jours (et part alors tout de suite) : on attend par paliers.
    const schedule = (remaining: number) => {
      const step = Math.min(remaining, MAX_TIMEOUT_MS);
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        if (remaining > step) schedule(remaining - step);
        else void run(1);
      }, step);
      this.timers.add(timer);
    };
    schedule(Math.max(0, opts.delayMs ?? 0));
    return id;
  }

  async close(): Promise<void> {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
  }
}

export class RedisQueue implements JobQueue {
  readonly kind = "redis" as const;
  private queuePromise: Promise<import("bullmq").Queue>;
  constructor(redisUrl: string) {
    this.queuePromise = import("bullmq").then(
      ({ Queue }) => new Queue(QUEUE_NAME, { connection: { url: redisUrl } }),
    );
  }

  async add<N extends JobName>(name: N, data: JobPayloads[N], opts: AddOptions = {}): Promise<string> {
    const q = await this.queuePromise;
    const job = await q.add(name, data, {
      delay: opts.delayMs,
      jobId: opts.jobId,
      attempts: opts.attempts ?? 3,
      backoff: { type: "exponential", delay: 10_000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
    return job.id ?? opts.jobId ?? "";
  }

  async close(): Promise<void> {
    await (await this.queuePromise).close();
  }
}

let instance: JobQueue | undefined;

export async function getQueue(): Promise<JobQueue> {
  if (instance) return instance;
  const { env } = await import("./env");
  instance = env.REDIS_URL
    ? new RedisQueue(env.REDIS_URL)
    : new MemoryQueue(async () => (await import("@/worker/handlers")).handlers);
  return instance;
}
