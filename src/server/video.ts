import "server-only";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { filterGraph, VIDEO_TIMELINE } from "@/domain/video/timeline";

const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";

/** Images 1080×1920 (JPEG) → MP4 H.264 vertical, sans son, lisible partout (faststart). */
export async function renderVideo(frames: Buffer[]): Promise<{ mp4: Buffer; cpuSeconds: number }> {
  const dir = await mkdtemp(join(tmpdir(), "ps-video-"));
  try {
    const inputs: string[] = [];
    for (const [i, f] of frames.entries()) {
      const p = join(dir, `${String(i).padStart(2, "0")}.jpg`);
      await writeFile(p, f);
      inputs.push("-i", p);
    }
    const out = join(dir, "video.mp4");
    const args = [
      "-hide_banner", "-loglevel", "error", "-y",
      ...inputs,
      "-filter_complex", filterGraph(frames.length),
      "-map", "[out]",
      "-r", String(VIDEO_TIMELINE.fps),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
      out,
    ];
    const started = process.cpuUsage();
    const t0 = Date.now();
    await new Promise<void>((resolve, reject) => {
      const p = spawn(/* turbopackIgnore: true */ FFMPEG, args, { stdio: ["ignore", "ignore", "pipe"] });
      let err = "";
      p.stderr.on("data", (d) => (err += d));
      p.on("error", reject);
      p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${err.slice(-500)}`))));
    });
    void started;
    return { mp4: await readFile(out), cpuSeconds: (Date.now() - t0) / 1000 };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
