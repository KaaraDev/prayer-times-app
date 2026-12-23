// Macht aus den gerenderten PNGs (out/<ansicht>_<tageszeit>.png) die WebP-Bilder
// der App in beiden Größen. Überschreibt public/neubau. Braucht ffmpeg.
// Aufruf: node tools/neubau-render/encode.mjs [ansicht_tageszeit ...]
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const OUT = path.join(import.meta.dirname, "out");
const TARGET = path.resolve(import.meta.dirname, "../../public/neubau");
const SHADE = path.resolve(import.meta.dirname, "../../src/layouts/neubau/shade.json");
const SIZES = [[1920, 1080], [1280, 720]];
const PARALLEL = 6;

// Welche Bilder die App braucht, steht in shade.json
const { pictures } = JSON.parse(fs.readFileSync(SHADE, "utf8"));
const all = Object.entries(pictures).flatMap(([view, phases]) => Object.keys(phases).map((phase) => `${view}_${phase}`));
const names = process.argv.length > 2 ? process.argv.slice(2) : all;
const missing = names.filter((name) => !fs.existsSync(path.join(OUT, `${name}.png`)));
if (missing.length) {
  console.error(`Noch nicht gerendert: ${missing.join(", ")}`);
  process.exit(1);
}

fs.mkdirSync(TARGET, { recursive: true });
const jobs = names.flatMap((name) => SIZES.map(([width, height]) => ({ name, width, height })));
const work = async () => {
  for (let job = jobs.pop(); job; job = jobs.pop()) {
    await run("ffmpeg", [
      "-y", "-v", "error",
      "-i", path.join(OUT, `${job.name}.png`),
      "-vf", `scale=${job.width}:${job.height}:flags=lanczos`,
      "-c:v", "libwebp", "-quality", "86", "-compression_level", "5",
      path.join(TARGET, `${job.name.replace("_", "-")}-${job.width}.webp`),
    ]);
  }
};
await Promise.all(Array.from({ length: PARALLEL }, work));
console.log(`${names.length} Bilder nach public/neubau geschrieben.`);
