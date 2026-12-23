// Macht aus den gerenderten PNGs (out/) die WebP-Bilder der App in beiden
// Größen. Überschreibt public/neubau. Braucht ffmpeg.
// Aufruf: node tools/neubau-render/encode.mjs [tageszeit ...]
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { PHASES } from "./phases.js";

const run = promisify(execFile);
const OUT = path.join(import.meta.dirname, "out");
const TARGET = path.resolve(import.meta.dirname, "../../public/neubau");
const SIZES = [[1920, 1080], [1280, 720]];

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PHASES);
const missing = names.filter((name) => !fs.existsSync(path.join(OUT, `${name}.png`)));
if (missing.length) {
  console.error(`Noch nicht gerendert: ${missing.join(", ")}`);
  process.exit(1);
}

fs.mkdirSync(TARGET, { recursive: true });
await Promise.all(
  names.flatMap((name) =>
    SIZES.map(([width, height]) =>
      run("ffmpeg", [
        "-y", "-v", "error",
        "-i", path.join(OUT, `${name}.png`),
        "-vf", `scale=${width}:${height}:flags=lanczos`,
        "-c:v", "libwebp", "-quality", "88", "-compression_level", "5",
        path.join(TARGET, `${name}-${width}.webp`),
      ])
    )
  )
);
console.log(`${names.length} Tageszeiten nach public/neubau geschrieben.`);
