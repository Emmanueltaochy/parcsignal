import "server-only";
import { env, services } from "@/lib/env";

/**
 * Détourage de la voiture pour la bannière.
 * Production : Photoroom (PNG transparent recadré sur la voiture, ~0,02 $ l'image).
 * Démo : pas de détourage (null) ; les gabarits posent alors la photo entière dans le cadre.
 */
export interface CutoutResult {
  png: Buffer | null;
  provider: string;
  costMicros: number;
}

export interface BackgroundRemover {
  remove(jpeg: Buffer): Promise<CutoutResult>;
}

export class DemoBackgroundRemover implements BackgroundRemover {
  async remove(): Promise<CutoutResult> {
    return { png: null, provider: "demo", costMicros: 0 };
  }
}

/** 0,02 $ ≈ 0,0184 € par image. */
const PHOTOROOM_COST_MICROS = 18_400;

export class PhotoroomBackgroundRemover implements BackgroundRemover {
  constructor(private readonly apiKey: string) {}
  async remove(jpeg: Buffer): Promise<CutoutResult> {
    const form = new FormData();
    form.set("image_file", new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }), "photo.jpg");
    form.set("format", "png");
    form.set("crop", "true");
    const res = await fetch("https://sdk.photoroom.com/v1/segment", {
      method: "POST",
      headers: { "x-api-key": this.apiKey },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Photoroom ${res.status} : ${(await res.text()).slice(0, 200)}`);
    return { png: Buffer.from(await res.arrayBuffer()), provider: "photoroom", costMicros: PHOTOROOM_COST_MICROS };
  }
}

let instance: BackgroundRemover | undefined;
export function backgroundRemover(): BackgroundRemover {
  instance ??=
    services.backgroundRemoval === "live" && env.PHOTOROOM_API_KEY
      ? new PhotoroomBackgroundRemover(env.PHOTOROOM_API_KEY)
      : new DemoBackgroundRemover();
  return instance;
}
