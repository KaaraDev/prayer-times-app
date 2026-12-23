// Liefert die Render-Seite aus und nimmt fertige Bilder entgegen (Ordner out/).
// Start: node tools/neubau-render/server.mjs [Port]
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ROOT = import.meta.dirname;
const APP = path.resolve(ROOT, "../..");
const OUT = path.join(ROOT, "out");
const PORT = Number(process.argv[2]) || 5310;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const THREE_VERSION = "0.180.0"; // studio.js ändert Shader-Bausteine genau dieser Version

const THREE = [
  process.env.THREE_DIR && path.resolve(process.env.THREE_DIR),
  path.join(APP, "node_modules/three"),
  path.resolve(APP, "../mescid-website/node_modules/three"),
].find((dir) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version === THREE_VERSION;
  } catch {
    return false;
  }
});
if (!THREE) {
  console.error(`three.js ${THREE_VERSION} nicht gefunden. Einmal ausführen:\n  npm install --no-save three@${THREE_VERSION}`);
  process.exit(1);
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
};

// Adresse -> Datei; null bei allem, was außerhalb der drei Quellen liegt
function resolveFile(pathname) {
  if (pathname === "/") return path.join(ROOT, "index.html");
  if (pathname === "/facade.js") return path.join(APP, "src/layouts/neubau/facade.js");
  const [base, rest] = pathname.startsWith("/three/") ? [THREE, pathname.slice(7)] : [ROOT, pathname.slice(1)];
  const file = path.resolve(base, rest);
  return file.startsWith(base + path.sep) ? file : null;
}

function save(req, res, name) {
  // Nur die eigene Seite darf schreiben, und nur <ansicht>_<tageszeit>.png
  if (req.headers.origin !== ORIGIN || !/^[a-z0-9_]+$/.test(name ?? "")) {
    res.writeHead(403).end("nicht erlaubt");
    return;
  }
  const chunks = [];
  req.on("data", (chunk) => chunks.push(chunk));
  req.on("end", () => {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.concat(chunks));
    res.end("ok");
  });
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, ORIGIN);
    if (req.method === "POST" && url.pathname === "/save") return save(req, res, url.searchParams.get("name"));

    const file = resolveFile(decodeURIComponent(url.pathname));
    if (!file) return res.writeHead(404).end();
    fs.readFile(file, (error, data) => {
      if (error) return res.writeHead(404).end();
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
      res.end(data);
    });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`Render-Seite: ${ORIGIN}`));
