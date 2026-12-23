// The patterned surfaces of the prayer hall, 1024 x 1024 each: colour in rgb,
// height in alpha (128 is level). Drawn, not photographed, so they are sharp
// at any distance and repeat without a seam.
const S = 1024, TAU = Math.PI * 2;
let seed = 5; const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const layer = (fill) => { const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = fill; g.fillRect(0, 0, S, S); return g; };
const merge = (colour, height) => { const a = colour.getImageData(0, 0, S, S); if (height) { const h = height.getImageData(0, 0, S, S).data; for (let i = 3; i < a.data.length; i += 4) a.data[i] = h[i - 3]; } return a; };
const poly = (g, points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
// Smooth noise that repeats after `n` cells.
function noise(n) { const v = Array.from({ length: n * n }, random), at = (x, y) => v[((y % n) + n) % n * n + ((x % n) + n) % n]; return (x, y) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; }

// The eight-pointed star whose points touch its neighbours'; between four of
// them stands a cross. The oldest pattern of tiled mihrabs.
export const star = (cx, cy, R, turn = 0) => Array.from({ length: 16 }, (_, i) => { const a = i * TAU / 16 + turn, r = i % 2 ? R * .7654 : R; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

function starsAndCrosses({ crosses, stars, line, ornament, heart, units = 2, joint = 9 }) {
  const g = layer(crosses[0]), h = layer("#969696"), u = S / units;
  const petals = (cx, cy, r, n, w, colour) => { g.fillStyle = colour; for (let i = 0; i < n; i++) { g.save(); g.translate(cx, cy); g.rotate(i * TAU / n); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -r * .45, w * .55, -r * .85, 0, -r); g.bezierCurveTo(-w * .55, -r * .85, -w, -r * .45, 0, 0); g.fill(); g.restore(); } };
  for (let j = 0; j <= units; j++) for (let i = 0; i <= units; i++) { // crosses, at the corners
    const cx = i * u, cy = j * u; g.save(); g.globalAlpha = .55; g.fillStyle = crosses[1]; g.beginPath(); g.arc(cx, cy, u * .12, 0, TAU); g.fill(); g.restore();
    petals(cx, cy, u * .3, 4, u * .075, ornament); petals(cx, cy, u * .15, 8, u * .034, heart); g.fillStyle = ornament; g.beginPath(); g.arc(cx, cy, u * .028, 0, TAU); g.fill();
  }
  for (let j = 0; j < units; j++) for (let i = 0; i < units; i++) {
    const cx = (i + .5) * u, cy = (j + .5) * u;
    poly(g, star(cx, cy, u / 2)); g.fillStyle = stars[(i + j) % stars.length]; g.fill(); g.strokeStyle = line; g.lineWidth = joint; g.lineJoin = "miter"; g.stroke();
    poly(h, star(cx, cy, u / 2)); h.strokeStyle = "#505050"; h.lineWidth = joint * 1.3; h.stroke();
    poly(g, star(cx, cy, u * .4)); g.strokeStyle = heart; g.lineWidth = u * .012; g.stroke();
    petals(cx, cy, u * .33, 8, u * .07, ornament); petals(cx, cy, u * .2, 8, u * .04, heart); petals(cx, cy, u * .11, 8, u * .022, line); g.fillStyle = heart; g.beginPath(); g.arc(cx, cy, u * .026, 0, TAU); g.fill();
  }
  // No two fired tiles are quite alike.
  const a = g.getImageData(0, 0, S, S), n1 = noise(9), n2 = noise(64); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = .93 + .1 * n1(x / S, y / S) + .05 * n2(x / S, y / S), i = (y * S + x) * 4; for (let c = 0; c < 3; c++) a.data[i + c] *= k; } g.putImageData(a, 0, 0);
  return merge(g, h);
}

// Raised strapwork on a plain ground: the same stars, as carved stone.
function strapwork() {
  const g = layer("#ffffff"), h = layer("#606060"), u = S / 2;
  for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) { const cx = (i + .5) * u, cy = (j + .5) * u; for (const [w, c] of [[46, "#808080"], [38, "#a4a4a4"], [30, "#b4b4b4"]]) { poly(h, star(cx, cy, u / 2)); h.strokeStyle = c; h.lineWidth = w; h.stroke(); poly(h, star(cx, cy, u * .22, TAU / 16)); h.lineWidth = w * .6; h.stroke(); } poly(g, star(cx, cy, u / 2)); }
  const a = g.getImageData(0, 0, S, S), hh = h.getImageData(0, 0, S, S).data; for (let i = 0; i < a.data.length; i += 4) { const k = .84 + .16 * Math.min(1, Math.max(0, (hh[i] - 96) / 70)); a.data[i] = 255 * k; a.data[i + 1] = 254 * k; a.data[i + 2] = 251 * k; } g.putImageData(a, 0, 0);
  return merge(g, h);
}

function marble() {
  const g = layer("#f4f2ee"), n = [noise(3), noise(6), noise(13), noise(29)], a = g.getImageData(0, 0, S, S);
  const f = (x, y) => n[0](x, y) * .5 + n[1](x, y) * .27 + n[2](x, y) * .15 + n[3](x, y) * .08;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, w = f(u, v), vein = Math.pow(1 - Math.abs(2 * ((f(u + w * .35, v + .31 + w * .2) * 3.1) % 1) - 1), 14), cloud = w - .5, i = (y * S + x) * 4; for (let c = 0; c < 3; c++) a.data[i + c] = 255 * ([.95, .945, .93][c] + cloud * .09 - vein * [.2, .19, .17][c] * (.3 + w)); a.data[i + 3] = 128 + cloud * 26; }
  return a;
}

// Light turquoise with a white line at every row of prayer, as in the design
// film. One repeat is a row: 1.2 m towards the Qibla (x), 1.2 m along it.
function carpet() {
  const g = layer("#5aafc2"), u = S / 8;
  g.lineWidth = 5; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const cx = (i + .5) * u, cy = (j + .5) * u; poly(g, star(cx, cy, u * .44)); g.fillStyle = (i + j) % 2 ? "#52a4b9" : "#63b7c8"; g.fill(); g.strokeStyle = "#7cc6d3"; g.stroke(); poly(g, star(cx, cy, u * .2, TAU / 16)); g.fillStyle = "#94d2db"; g.fill(); }
  g.fillStyle = "#e9f1ee"; g.fillRect(0, 0, 124, S); g.fillStyle = "#2c7f97"; g.fillRect(124, 0, 10, S); g.fillRect(142, 0, 5, S); g.fillRect(S - 10, 0, 10, S); g.fillRect(S - 23, 0, 5, S);
  for (let j = 0; j < 12; j++) { const y = (j + .5) * S / 12; poly(g, star(62, y, 38)); g.fillStyle = "#5fb0c3"; g.fill(); poly(g, star(62, y, 18, TAU / 16)); g.fillStyle = "#e9f1ee"; g.fill(); }
  const a = g.getImageData(0, 0, S, S), n1 = noise(7), n2 = noise(256); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = n2(x / S, y / S) * .6 + random() * .4, k = .84 + .1 * n1(x / S, y / S) + .16 * p, i = (y * S + x) * 4; for (let c = 0; c < 3; c++) a.data[i + c] = Math.min(255, a.data[i + c] * k); a.data[i + 3] = 90 + p * 90; }
  return a;
}

function walnut() {
  const g = layer("#6b4326"), n1 = noise(5), n2 = noise(40), a = g.getImageData(0, 0, S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, r = (n1(u * 2 % 1, v * .4) * 9 + n2(u, v * .12) * .7) % 1, k = .72 + .3 * r + .1 * n2(u, (v * .06) % 1), i = (y * S + x) * 4; a.data[i] = 104 * k; a.data[i + 1] = 64 * k; a.data[i + 2] = 38 * k; a.data[i + 3] = 128 + 20 * r; }
  return a;
}

const FONT = "'Hall Amiri'";
// Gold letters on a deep turquoise ground, stretched to `w` by `h` metres.
function inscription(text, w, h, { round = false } = {}) {
  const g = layer("#0d4a55"), e = layer("#707070"), k = S / Math.max(w, h);
  for (const c of [g, e]) { c.save(); c.scale(S / (w * k), S / (h * k)); }
  const W = w * k, H = h * k, gold = g.createLinearGradient(0, H * .2, 0, H * .85); gold.addColorStop(0, "#f7dc93"); gold.addColorStop(.5, "#d9ab4c"); gold.addColorStop(1, "#efcd7c");
  if (round) for (const [c, colour] of [[g, "#d9ab4c"], [e, "#a8a8a8"]]) { c.strokeStyle = colour; c.lineWidth = W * .012; for (const r of [.455, .43]) { c.beginPath(); c.arc(W / 2, H / 2, W * r, 0, TAU); c.stroke(); } }
  else for (const [c, colour] of [[g, "#d9ab4c"], [e, "#a8a8a8"]]) { c.strokeStyle = colour; c.lineWidth = H * .022; c.strokeRect(H * .09, H * .09, W - H * .18, H * .82); }
  let size = round ? H * .5 : H * .62; const set = (c) => { c.font = `700 ${size}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.direction = "rtl"; }; set(g);
  while (g.measureText(text).width > W * (round ? .66 : .86)) { size *= .96; set(g); } set(e);
  const m = g.measureText(text), y = H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  g.fillStyle = gold; g.fillText(text, W / 2, y); e.fillStyle = "#c8c8c8"; e.fillText(text, W / 2, y);
  for (const c of [g, e]) c.restore(); return merge(g, e);
}

// The screen by the mihrab: only its glow, the app lays its verse panel over it.
function screen() { const g = layer("#0a2c33"), l = g.createLinearGradient(0, 0, S, S); l.addColorStop(0, "#0c3a44"); l.addColorStop(1, "#06222a"); g.fillStyle = l; g.fillRect(0, 0, S, S); return merge(g, null); }

export async function drawMaps() {
  const font = new FontFace("Hall Amiri", "url(/data/amiri-arabic-700.woff2)", { weight: "700" }); await font.load(); document.fonts.add(font);
  const list = {
    // White ground for the borders, turquoise for the field, deep for the niche.
    border: starsAndCrosses({ crosses: ["#e8efec", "#cfe4e2"], stars: ["#7cc4cf"], line: "#f6f7f3", ornament: "#3f9fb3", heart: "#d8b365" }),
    field: starsAndCrosses({ crosses: ["#5fb6c6", "#4aa6b8"], stars: ["#f0f4f0", "#e6efec"], line: "#d9bd7c", ornament: "#2f8ba2", heart: "#d3a850" }),
    niche: starsAndCrosses({ crosses: ["#1f8199", "#176f88"], stars: ["#2f9db2", "#2790a8"], line: "#dcc081", ornament: "#bfe3e4", heart: "#e0bb67", joint: 7 }),
    strapwork: strapwork(), marble: marble(), carpet: carpet(), walnut: walnut(), screen: screen(),
    // Al-Baqara 144, over the mihrab of today's mosque too, and the two names beside it.
    verse: inscription("فَوَلِّ وَجْهَكَ شَطْرَ ٱلْمَسْجِدِ ٱلْحَرَامِ", 2.5, .46),
    allah: inscription("ٱللَّٰه", 1, 1, { round: true }), muhammad: inscription("مُحَمَّد", 1, 1, { round: true }),
  };
  return { names: Object.fromEntries(Object.keys(list).map((k, i) => [k, i])), images: Object.values(list) };
}
