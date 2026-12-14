import { mkdir, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";

const sharp = createRequire(import.meta.url)("sharp");
const input = join(import.meta.dirname, "public", "art", "intro");
const output = join(input, "web");
const entries = await readdir(input, { withFileTypes: true });
const photos = new Map();

for (const entry of entries) {
  if (!entry.isFile()) continue;
  const match = /^0?([1-9]|1[0-6])\.(png|jpe?g|webp)$/i.exec(entry.name);
  if (!match) continue;

  const number = Number(match[1]);
  if (photos.has(number)) throw new Error("More than one original for image " + number);
  photos.set(number, join(input, entry.name));
}

const missing = Array.from({ length: 15 }, (_, i) => i + 1).filter(i => !photos.has(i));
if (missing.length) throw new Error("Missing numbered intro images: " + missing.join(", "));

await mkdir(output, { recursive: true });

async function save(source, target, width, height, quality) {
  return sharp(source)
    .rotate()
    .resize({ width, height, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .webp({ quality, alphaQuality: 100, effort: 5 })
    .toFile(target);
}

let originals = 0;
let thumbnails = 0;

for (const [number, source] of [...photos].sort(([a], [b]) => a - b)) {
  originals += (await stat(source)).size;
  thumbnails += (await save(source, join(output, number + ".webp"), 480, 640, 83)).size;
}

const hero = await save(photos.get(13), join(output, "13-hero.webp"), 2560, 2560, 94);
const size = bytes => (bytes / 1_000_000).toFixed(2) + " MB";

console.log("Originals: " + size(originals));
console.log(photos.size + " collage tiles: " + size(thumbnails));
console.log("High-resolution hero: " + size(hero.size));
console.log("Created public/art/intro/web. Original PNG and JPG files are untouched.");
