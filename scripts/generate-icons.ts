/** Génère les icônes PWA dans public/icons à partir d'un SVG simple. Usage : npm run icons */
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const svg = (size: number, padding: number) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#20252a"/>
  <g transform="translate(${padding} ${padding}) scale(${(100 - 2 * padding) / 100})">
    <path d="M18 72 L38 28 M38 72 L58 28 M58 72 L78 28" stroke="#c4f172" stroke-width="10" stroke-linecap="round"/>
  </g>
</svg>`;

await mkdir("public/icons", { recursive: true });
const jobs: [string, number, number][] = [
  ["icon-192.png", 192, 4],
  ["icon-512.png", 512, 4],
  ["icon-maskable-512.png", 512, 14],
  ["apple-touch-icon.png", 180, 8],
];
for (const [name, size, padding] of jobs) {
  await sharp(Buffer.from(svg(size, padding))).resize(size, size).png().toFile(`public/icons/${name}`);
}
console.info("Icônes générées dans public/icons");
