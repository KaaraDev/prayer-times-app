import * as THREE from "three";
import { ENTRANCE_ALIF, ENTRANCE_WAW, FACADE_EMBLEM, GABLE_BASMALA } from "../data/mosqueExteriorOrnaments.js";

// The surfaces of the mosque model, painted on canvases in the browser: stone
// cladding, the diamond-shingled roof, the minaret's lattice, the carpet, the
// calligraphy and the signs. Nothing is downloaded — every pattern is drawn
// here, at the scale lib/mosqueModelViewer.js maps it at (noted per texture as
// metres per repeat).
//
// The Arabic lettering is set with whatever Arabic typeface the visitor's
// system has (every current desktop and phone system ships one). It is a
// stand-in for the calligraphy in the design film, which has not been drawn yet
// either: the words are right, the hand is not.

// Naskh faces first; the sans fallbacks set و like a 9.
const ARABIC = "'Amiri', 'Traditional Arabic', 'Arabic Typesetting', 'Noto Naskh Arabic', 'Scheherazade New', 'Geeza Pro', 'Sakkal Majalla', 'Segoe UI', 'Tahoma', serif";
export const BASMALA = "بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
export const AYAT_AL_KURSI = "ٱللَّٰهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ ۚ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُۥ مَا فِى ٱلسَّمَٰوَٰتِ وَمَا فِى ٱلْأَرْضِ";

const THE_NAME = "ٱللَّٰه";

let seed = 1;
const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function canvas(width, height = width) {
  const c = document.createElement("canvas");
  c.width = width; c.height = height;
  return [c, c.getContext("2d")];
}

function texture(c, { repeat = true, colour = true, anisotropy = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

// Fine grain over a whole canvas, so no surface is a flat fill up close.
function grain(ctx, w, h, amount = 10, count = w * h * 0.12) {
  const image = ctx.getImageData(0, 0, w, h), d = image.data;
  for (let i = 0; i < count; i++) {
    const p = (Math.floor(random() * w) + Math.floor(random() * h) * w) * 4, n = (random() - 0.5) * amount * 2;
    d[p] += n; d[p + 1] += n; d[p + 2] += n;
  }
  ctx.putImageData(image, 0, 0);
}

function blotches(ctx, w, h, colours, count, size) {
  for (let i = 0; i < count; i++) {
    const x = random() * w, y = random() * h, r = size * (0.4 + random());
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colours[Math.floor(random() * colours.length)]); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// Large-format façade panels, 1.8 m × 1.6 m, matching the broad courses in
// film stills 01, 02 and 10. The plinth uses its own, smaller repeat.
function stonePanels(base, veins) {
  seed = 11;
  const W = 1024, H = 738, [c, ctx] = canvas(W, H), [b, bctx] = canvas(W, H);
  const cols = 4, rows = 4, pw = W / cols, ph = H / rows;
  bctx.fillStyle = "#fff"; bctx.fillRect(0, 0, W, H);
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const shade = (random() - 0.5) * 7;
    ctx.fillStyle = `rgb(${base[0] + shade},${base[1] + shade},${base[2] + shade})`;
    ctx.fillRect(q * pw, r * ph, pw, ph);
    ctx.save(); ctx.beginPath(); ctx.rect(q * pw, r * ph, pw, ph); ctx.clip();
    blotches(ctx, W, H, veins, 5, 60);
    ctx.restore();
  }
  grain(ctx, W, H, 6);
  ctx.strokeStyle = "rgba(115,116,112,0.48)"; ctx.lineWidth = 2;
  bctx.strokeStyle = "#555"; bctx.lineWidth = 3;
  for (let q = 0; q <= cols; q++) { ctx.beginPath(); ctx.moveTo(q * pw, 0); ctx.lineTo(q * pw, H); ctx.stroke(); bctx.beginPath(); bctx.moveTo(q * pw, 0); bctx.lineTo(q * pw, H); bctx.stroke(); }
  for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * ph); ctx.lineTo(W, r * ph); ctx.stroke(); bctx.beginPath(); bctx.moveTo(0, r * ph); bctx.lineTo(W, r * ph); bctx.stroke(); }
  return { map: texture(c), bump: texture(b, { colour: false }), size: [7.2, 6.4] };
}

// Zinc shingles laid on the diagonal, the pattern of the prayer hall's roof.
// 2.8 m × 2.8 m per repeat: four rows of diamonds. The film's aerials (~1:12)
// show the grid plainly even from high up, so the joints are drawn a few
// centimetres wide and dark, and the shingles vary in tone.
function diamondShingles() {
  seed = 23;
  const S = 1024, [c, ctx] = canvas(S), [b, bctx] = canvas(S), [r, rctx] = canvas(S);
  ctx.fillStyle = "#8f989f"; ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = "#808080"; bctx.fillRect(0, 0, S, S);
  rctx.fillStyle = "#6e6e6e"; rctx.fillRect(0, 0, S, S);
  const n = 4, d = S / n;
  for (let i = -1; i <= n; i++) for (let j = -1; j <= n * 2; j++) {
    const cx = i * d + (j % 2 ? d / 2 : 0), cy = (j * d) / 2;
    const tone = 166 + (random() - 0.5) * 22, blue = tone + 6;
    const path = () => { const p = new Path2D(); p.moveTo(cx, cy - d / 2); p.lineTo(cx + d / 2, cy); p.lineTo(cx, cy + d / 2); p.lineTo(cx - d / 2, cy); p.closePath(); return p; };
    const g = ctx.createLinearGradient(cx - d / 2, cy - d / 2, cx + d / 2, cy + d / 2);
    g.addColorStop(0, `rgb(${tone + 10},${tone + 13},${blue + 14})`); g.addColorStop(1, `rgb(${tone - 10},${tone - 7},${blue - 6})`);
    ctx.fillStyle = g; ctx.fill(path());
    const bg = bctx.createLinearGradient(cx, cy - d / 2, cx, cy + d / 2);
    bg.addColorStop(0, "#888888"); bg.addColorStop(1, "#787878");
    bctx.fillStyle = bg; bctx.fill(path());
    const rough = 155 + random() * 24;
    rctx.fillStyle = `rgb(${rough},${rough},${rough})`; rctx.fill(path());
  }
  grain(ctx, S, S, 3);
  ctx.strokeStyle = "rgba(52,60,70,0.85)"; ctx.lineWidth = 9;
  bctx.strokeStyle = "#505050"; bctx.lineWidth = 10;
  for (let k = -n * 2; k <= n * 2; k++) {
    for (const g of [ctx, bctx]) {
      // Joints run through the diamonds' corners, half a diamond off the grid.
      g.beginPath(); g.moveTo(k * d + d / 2, 0); g.lineTo(k * d + d / 2 + S, S); g.stroke();
      g.beginPath(); g.moveTo(k * d + d / 2, S); g.lineTo(k * d + d / 2 + S, 0); g.stroke();
    }
  }
  return { map: texture(c, { anisotropy: 8 }), bump: texture(b, { colour: false, anisotropy: 8 }), roughness: texture(r, { colour: false }), size: [2.8, 2.8] };
}

// The minaret's crown: green glass behind a gold diamond lattice. One repeat
// wraps a quarter of the drum and 1.7 m of its height. The emissive map lights
// only the glass, so at night the lattice stays dark gold against turquoise.
function lattice() {
  const W = 512, H = 512, [c, ctx] = canvas(W, H), [e, ectx] = canvas(W, H), [m, mctx] = canvas(W, H);
  const glass = ctx.createLinearGradient(0, 0, W, H);
  glass.addColorStop(0, "#1e7a5c"); glass.addColorStop(1, "#136048");
  ctx.fillStyle = glass; ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = "#6ff2ec"; ectx.fillRect(0, 0, W, H);
  mctx.fillStyle = "#000"; mctx.fillRect(0, 0, W, H);
  const draw = (g, style, width) => {
    g.strokeStyle = style; g.lineWidth = width; g.lineCap = "round";
    for (let k = -4; k <= 8; k++) {
      g.beginPath(); g.moveTo(k * 128 - 256, 0); g.lineTo(k * 128 + 256, H); g.stroke();
      g.beginPath(); g.moveTo(k * 128 + 256, 0); g.lineTo(k * 128 - 256, H); g.stroke();
    }
  };
  draw(ctx, "#d6a843", 22);
  draw(ectx, "#000", 26);
  draw(mctx, "#fff", 22);
  const highlight = ctx.createLinearGradient(0, 0, W, 0);
  highlight.addColorStop(0, "rgba(255,255,255,0)"); highlight.addColorStop(0.5, "rgba(255,255,255,0.08)"); highlight.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = highlight; ctx.fillRect(0, 0, W, H);
  return { map: texture(c), emissive: texture(e), metal: texture(m, { colour: false }) };
}

// Prayer carpet, light turquoise as in the film's hall (~1:08): one row per
// line of worshippers (1.2 m) with a cream line between rows, each place an
// arched prayer niche with a small medallion and a field of fine flowers.
// 2.4 m × 0.8 m per repeat (two rows, three places); the arches point to the
// Qibla. A bump map gives the pile and the carved outlines some relief.
function carpet() {
  seed = 41;
  const W = 1536, H = 512, [c, ctx] = canvas(W, H), [b, bctx] = canvas(W, H);
  ctx.fillStyle = "#3fa6bb"; ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = "#808080"; bctx.fillRect(0, 0, W, H);
  const row = W / 2, place = H / 3;
  for (let r = 0; r < 2; r++) {
    const x0 = r * row;
    ctx.fillStyle = "#e9f1ee"; ctx.fillRect(x0, 0, 16, H);
    ctx.fillStyle = "#c8a45a"; ctx.fillRect(x0 + 18, 0, 3, H);
    bctx.fillStyle = "#5a5a5a"; bctx.fillRect(x0, 0, 22, H);
    for (let k = 0; k < 3; k++) {
      const y0 = k * place + 10, h = place - 20, x1 = x0 + 50, x2 = x0 + row - 26, apex = x2, spring = x2 - h * 0.55;
      const niche = () => {
        const path = new Path2D();
        path.moveTo(x1, y0); path.lineTo(spring, y0);
        path.bezierCurveTo(apex - h * 0.18, y0, apex - 4, y0 + h * 0.28, apex, y0 + h / 2);
        path.bezierCurveTo(apex - 4, y0 + h * 0.72, apex - h * 0.18, y0 + h, spring, y0 + h);
        path.lineTo(x1, y0 + h); path.closePath();
        return path;
      };
      ctx.fillStyle = "#2f93a9"; ctx.fill(niche());
      ctx.strokeStyle = "#a9dde4"; ctx.lineWidth = 5; ctx.stroke(niche());
      bctx.strokeStyle = "#b0b0b0"; bctx.lineWidth = 6; bctx.stroke(niche());
      // Flowers in the field, a medallion in the arch.
      for (let n = 0; n < 60; n++) {
        const fx = x1 + 20 + random() * (spring - x1 - 30), fy = y0 + 14 + random() * (h - 28);
        ctx.fillStyle = random() < 0.5 ? "#6cc3d2" : "#246f82";
        ctx.beginPath(); for (let q = 0; q < 4; q++) { const a = (q / 4) * Math.PI * 2; ctx.ellipse(fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 3, 1.6, a, 0, Math.PI * 2); } ctx.fill();
      }
      const mx = spring + h * 0.12, my = y0 + h / 2;
      ctx.fillStyle = "#d4b062"; ctx.beginPath();
      for (let q = 0; q < 16; q++) { const a = (q / 16) * Math.PI * 2, rr = q % 2 ? 9 : 17; ctx.lineTo(mx + Math.cos(a) * rr, my + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#2f93a9"; ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  grain(ctx, W, H, 10, W * H * 0.5);
  grain(bctx, W, H, 40, W * H * 0.8);
  return { map: texture(c, { anisotropy: 8 }), bump: texture(b, { colour: false, anisotropy: 8 }), size: [2.4, 0.8] };
}

// Text on a transparent canvas, fitted to the width: the Basmala band, the two
// letters on the entrance building, the medallions and the frieze inside.
function lettering(text, { width = 2048, height = 256, colour = "#1d7a52", weight = 700, font = ARABIC, align = "center", glow = null, background = null, padding = 0.04 } = {}) {
  const [c, ctx] = canvas(width, height);
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, width, height); }
  let size = height * 0.8;
  ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.direction = /[؀-ۿ]/.test(text) ? "rtl" : "ltr";
  do { ctx.font = `${weight} ${size}px ${font}`; size *= 0.94; } while (ctx.measureText(text).width > width * (1 - padding * 2) && size > 8);
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = height * 0.08; }
  ctx.fillStyle = colour;
  ctx.fillText(text, align === "center" ? width / 2 : align === "left" ? width * padding : width * (1 - padding), height * 0.54);
  return texture(c, { repeat: false });
}

// The green emblem in the niche of the Qibla façade: tall strokes gathered
// like a tulip over a sweeping base, after the mark in the film (~0:42).
function referenceMark(mark, width, height) {
  const [c, ctx] = canvas(width, height);
  ctx.scale(width / mark.width, height / mark.height);
  ctx.fillStyle = "#166e53";
  ctx.fill(new Path2D(mark.path), mark.rule || "nonzero");
  return texture(c, { repeat: false });
}

// The mihrab's niche, as in the film (~1:08): turquoise tiles in a field of
// small eight-pointed stars, a cream border with a gold line, and a gold star
// high in the arch. Mapped once over the opening (1.9 m × 4.9 m).
function mihrab() {
  seed = 53;
  const W = 512, H = 1320, [c, ctx] = canvas(W, H), [e, ectx] = canvas(W, H);
  ctx.fillStyle = "#e9e1cf"; ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = "#000"; ectx.fillRect(0, 0, W, H);
  const m = 34;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1f8e9c"); g.addColorStop(1, "#136d7b");
  ctx.fillStyle = g; ctx.fillRect(m, m, W - 2 * m, H - 2 * m);
  const tile = 48;
  for (let y = m; y < H - m; y += tile) for (let x = m; x < W - m; x += tile) {
    const t = (random() - 0.5) * 16;
    ctx.fillStyle = `rgba(${40 + t},${160 + t},${170 + t},0.35)`; ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
    ctx.fillStyle = "rgba(215,240,238,0.75)";
    ctx.beginPath();
    for (let q = 0; q < 16; q++) { const a = (q / 16) * Math.PI * 2, r = q % 2 ? 6 : 13; ctx.lineTo(x + tile / 2 + Math.cos(a) * r, y + tile / 2 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = "rgba(10,70,80,0.6)"; ctx.lineWidth = 2;
  for (let y = m; y <= H - m; y += tile) { ctx.beginPath(); ctx.moveTo(m, y); ctx.lineTo(W - m, y); ctx.stroke(); }
  for (let x = m; x <= W - m; x += tile) { ctx.beginPath(); ctx.moveTo(x, m); ctx.lineTo(x, H - m); ctx.stroke(); }
  ctx.strokeStyle = "#c9a14e"; ctx.lineWidth = 8; ctx.strokeRect(m - 6, m - 6, W - 2 * m + 12, H - 2 * m + 12);
  // The gold star, lit from within at night.
  const star = (g2, fill) => {
    g2.fillStyle = fill; g2.beginPath();
    for (let q = 0; q < 16; q++) { const a = (q / 16) * Math.PI * 2 - Math.PI / 2, r = q % 2 ? 42 : 92; g2.lineTo(W / 2 + Math.cos(a) * r, 250 + Math.sin(a) * r); }
    g2.closePath(); g2.fill();
  };
  star(ctx, "#d9b35a"); star(ectx, "#7a5a1c");
  ctx.fillStyle = "#1f8e9c"; ctx.beginPath(); ctx.arc(W / 2, 250, 28, 0, Math.PI * 2); ctx.fill();
  grain(ctx, W, H, 6);
  return { map: texture(c, { repeat: false }), emissive: texture(e, { repeat: false }) };
}

// The underside of the roof, painted in the manner of Turkish kalem işi: a
// central star medallion in turquoise ringed by Ayat al-Kursi in gold, eight
// smaller medallions round it, gold ribs to the walls, quarter medallions in
// the corners and a border of interlaced tulips along the edges. Mapped once
// over the whole ceiling (21 m × 20 m).
function ceiling() {
  seed = 61;
  const W = 2048, H = 1950, [c, ctx] = canvas(W, H), [e, ectx] = canvas(W, H), cx = W / 2, cy = H / 2;
  const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, W * 0.62);
  g.addColorStop(0, "#fbf8f0"); g.addColorStop(1, "#ebe6da");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = "#000"; ectx.fillRect(0, 0, W, H);
  const gold = "#c39a48", teal = "#1b8fa0", deep = "#13606d";
  // Ribs from the ring to the walls.
  ctx.strokeStyle = "rgba(190,150,70,0.5)"; ctx.lineWidth = 4;
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 480, cy + Math.sin(a) * 480); ctx.lineTo(cx + Math.cos(a) * W, cy + Math.sin(a) * W); ctx.stroke();
  }
  // A tulip, the motif of the border and the small medallions.
  const tulip = (x, y, size, angle, fill) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = fill;
    ctx.beginPath(); ctx.moveTo(0, size); ctx.bezierCurveTo(-size * 0.9, size * 0.2, -size * 0.6, -size * 0.7, -size * 0.25, -size);
    ctx.lineTo(0, -size * 0.45); ctx.lineTo(size * 0.25, -size); ctx.bezierCurveTo(size * 0.6, -size * 0.7, size * 0.9, size * 0.2, 0, size); ctx.fill();
    ctx.restore();
  };
  // Border: a band of alternating tulips and rosettes between gold lines.
  const band = 70;
  ctx.fillStyle = "#f3ecdc"; ctx.fillRect(0, 0, W, band); ctx.fillRect(0, H - band, W, band); ctx.fillRect(0, 0, band, H); ctx.fillRect(W - band, 0, band, H);
  ctx.strokeStyle = gold; ctx.lineWidth = 5; ctx.strokeRect(band, band, W - 2 * band, H - 2 * band); ctx.strokeRect(8, 8, W - 16, H - 16);
  for (let x = band; x < W - band; x += 60) for (const [y, a] of [[band / 2, 0], [H - band / 2, Math.PI]]) tulip(x + 30, y, 22, a, (x / 60) % 2 ? teal : "#b8413a");
  for (let y = band; y < H - band; y += 60) for (const [x, a] of [[band / 2, -Math.PI / 2], [W - band / 2, Math.PI / 2]]) tulip(x, y + 30, 22, a, (y / 60) % 2 ? teal : "#b8413a");
  // Quarter medallions in the corners.
  for (const [x, y] of [[band, band], [W - band, band], [band, H - band], [W - band, H - band]]) {
    ctx.fillStyle = deep; ctx.beginPath(); ctx.arc(x, y, 190, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = gold; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, 190, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 12; k++) tulip(x + Math.cos((k / 12) * Math.PI * 2) * 120, y + Math.sin((k / 12) * Math.PI * 2) * 120, 34, (k / 12) * Math.PI * 2 + Math.PI / 2, "#e7c877");
  }
  // Eight small medallions round the centre.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8, x = cx + Math.cos(a) * 700, y = cy + Math.sin(a) * 700;
    ctx.fillStyle = teal; ctx.beginPath(); ctx.arc(x, y, 95, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = gold; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x, y, 95, 0, Math.PI * 2); ctx.stroke();
    for (let q = 0; q < 8; q++) tulip(x + Math.cos((q / 8) * Math.PI * 2) * 52, y + Math.sin((q / 8) * Math.PI * 2) * 52, 24, (q / 8) * Math.PI * 2 + Math.PI / 2, "#f1dca0");
    ectx.fillStyle = "#3a2c10"; ectx.beginPath(); ectx.arc(x, y, 100, 0, Math.PI * 2); ectx.fill();
  }
  // The centre: rings, Ayat al-Kursi, a sixteen-point star, the Name.
  for (const [r, w] of [[330, 10], [455, 6], [470, 3]]) { ctx.strokeStyle = gold; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = teal; ctx.beginPath(); ctx.arc(cx, cy, 320, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.font = `700 64px ${ARABIC}`; ctx.fillStyle = "#c9a14e"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const words = AYAT_AL_KURSI.split(" ");
  words.forEach((word, i) => { ctx.save(); ctx.rotate((i / words.length) * Math.PI * 2); ctx.translate(0, -392); ctx.fillText(word, 0, 0); ctx.restore(); });
  for (let k = 0; k < 16; k++) {
    ctx.save(); ctx.rotate((k / 16) * Math.PI * 2);
    ctx.fillStyle = k % 2 ? "#e2c06f" : "#f3e3b0";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(60, -240); ctx.lineTo(0, -300); ctx.lineTo(-60, -240); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.font = `700 150px ${ARABIC}`; ctx.fillStyle = "#1f6f5a"; ctx.fillText("ٱللَّٰه", 0, 10);
  ctx.restore();
  ectx.fillStyle = "#4d3a14"; ectx.beginPath(); ectx.arc(cx, cy, 480, 0, Math.PI * 2); ectx.fill();
  grain(ctx, W, H, 4, W * H * 0.05);
  return { map: texture(c, { repeat: false, anisotropy: 8 }), emissive: texture(e, { repeat: false }) };
}

// Stained glass (vitray) for the arched heads over the windows inside: a
// fan of turquoise, blue, gold and ruby panes in lead, a rosette at the foot.
// Mapped once over each arch.
function vitray() {
  seed = 173;
  const W = 256, H = 256, [c, ctx] = canvas(W, H);
  const colours = ["#2fb3c0", "#1f6fb3", "#e0b24a", "#b8413a", "#3a9a6a", "#6fd0d8"];
  ctx.fillStyle = "#1a1a1a"; ctx.fillRect(0, 0, W, H);
  const n = 11;
  for (let k = 0; k < n; k++) {
    const a0 = Math.PI + (k / n) * Math.PI, a1 = Math.PI + ((k + 1) / n) * Math.PI;
    for (const [r0, r1] of [[40, 120], [120, 200], [200, 300]]) {
      ctx.fillStyle = colours[Math.floor(random() * colours.length)];
      ctx.beginPath(); ctx.arc(W / 2, H, r1, a0, a1); ctx.arc(W / 2, H, r0, a1, a0, true); ctx.closePath(); ctx.fill();
    }
  }
  ctx.fillStyle = "#e0b24a"; ctx.beginPath(); ctx.arc(W / 2, H, 40, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = "#1a1a1a"; ctx.lineWidth = 5;
  for (let k = 0; k <= n; k++) { const a = Math.PI + (k / n) * Math.PI; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * 40, H + Math.sin(a) * 40); ctx.lineTo(W / 2 + Math.cos(a) * 320, H + Math.sin(a) * 320); ctx.stroke(); }
  for (const r of [40, 120, 200]) { ctx.beginPath(); ctx.arc(W / 2, H, r, Math.PI, 0); ctx.stroke(); }
  const light = ctx.createRadialGradient(W / 2, H * 0.8, 10, W / 2, H * 0.8, W);
  light.addColorStop(0, "rgba(255,255,255,0.25)"); light.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = light; ctx.fillRect(0, 0, W, H);
  return texture(c, { repeat: false });
}

// A round calligraphy panel (levha): gold letters on green, ringed in gold —
// the names of the four caliphs and of Hasan and Husayn, as they hang in
// Turkish mosques.
function levha(word) {
  const S = 512, [c, ctx] = canvas(S);
  ctx.fillStyle = "#c79a45"; ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#15594a"; ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#e8cd82"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 40, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#e8cd82";
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; ctx.beginPath(); ctx.arc(S / 2 + Math.cos(a) * (S / 2 - 14), S / 2 + Math.sin(a) * (S / 2 - 14), 5, 0, Math.PI * 2); ctx.fill(); }
  let size = 190;
  const set = () => { ctx.font = `700 ${size}px ${ARABIC}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "rtl"; };
  set(); while (ctx.measureText(word).width > S * 0.66 && size > 30) { size *= 0.94; set(); }
  ctx.fillStyle = "#f0d58a"; ctx.fillText(word, S / 2, S / 2 + 10);
  return texture(c, { repeat: false });
}

// White marble with soft grey veins: the piers, the mihrab, the minbar, the
// window surrounds. 2.4 m per repeat.
function marble() {
  seed = 223;
  const S = 512, [c, ctx] = canvas(S);
  ctx.fillStyle = "#f1ede5"; ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, ["rgba(206,202,194,0.16)", "rgba(252,251,247,0.22)", "rgba(190,188,184,0.1)"], 46, 90);
  // Veins: wandering lines, each drawn wide and faint, then narrow and firmer.
  for (let i = 0; i < 13; i++) {
    let x = random() * S, y = random() * S, a = random() * Math.PI * 2;
    const points = [[x, y]];
    for (let k = 0; k < 26; k++) { a += (random() - 0.5) * 0.9; x += Math.cos(a) * 22; y += Math.sin(a) * 22; points.push([x, y]); }
    for (const [width, alpha] of [[7, 0.035], [3, 0.07], [1, 0.16]]) for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      ctx.strokeStyle = `rgba(128,126,122,${alpha})`; ctx.lineWidth = width; ctx.lineJoin = "round";
      ctx.beginPath(); points.forEach(([px, py], k) => (k ? ctx.lineTo(px + dx, py + dy) : ctx.moveTo(px + dx, py + dy))); ctx.stroke();
    }
  }
  grain(ctx, S, S, 4);
  return { map: texture(c, { anisotropy: 8 }), size: [2.4, 2.4] };
}

// İznik tiles, 25 cm square, white-ground: a turquoise rosette with a red
// heart on each, cobalt leaves along its diagonals, and quarter flowers in
// the corners that join into whole ones where four tiles meet. Two tiles a
// side, 0.5 m per repeat.
function iznik() {
  seed = 211;
  const S = 512, [c, ctx] = canvas(S), t = S / 2;
  ctx.fillStyle = "#f3f2ec"; ctx.fillRect(0, 0, S, S);
  const cobalt = "#1f4fa0", turquoise = "#1ea7b4", red = "#c2402f", green = "#2f8f6a";
  const petal = (x, y, angle, length, width, fill) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = fill;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(width, -length * 0.3, width * 0.8, -length * 0.8, 0, -length); ctx.bezierCurveTo(-width * 0.8, -length * 0.8, -width, -length * 0.3, 0, 0); ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const cx = i * t + t / 2, cy = j * t + t / 2;
    // Leaves along the diagonals, a stem down each.
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      petal(cx + Math.sin(a) * 38, cy - Math.cos(a) * 38, a, 74, 20, cobalt);
      petal(cx + Math.sin(a) * 46, cy - Math.cos(a) * 46, a, 50, 9, "#f3f2ec");
      petal(cx + Math.sin(a - 0.5) * 30, cy - Math.cos(a - 0.5) * 30, a - 0.9, 34, 9, green);
      petal(cx + Math.sin(a + 0.5) * 30, cy - Math.cos(a + 0.5) * 30, a + 0.9, 34, 9, green);
    }
    // Tulips on the tile's axes.
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      petal(cx + Math.sin(a) * 52, cy - Math.cos(a) * 52, a, 46, 13, red);
      petal(cx + Math.sin(a) * 56, cy - Math.cos(a) * 56, a, 26, 5, "#f3f2ec");
    }
    // The rosette.
    for (let k = 0; k < 8; k++) petal(cx, cy, (k * Math.PI) / 4, 44, 15, turquoise);
    ctx.fillStyle = cobalt; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = red; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
    // Quarter flowers in the corners.
    for (const [x, y] of [[i * t, j * t], [i * t + t, j * t], [i * t, j * t + t], [i * t + t, j * t + t]]) {
      ctx.save(); ctx.beginPath(); ctx.rect(i * t, j * t, t, t); ctx.clip();
      for (let k = 0; k < 8; k++) petal(x, y, (k * Math.PI) / 4 + Math.PI / 8, 40, 13, cobalt);
      ctx.fillStyle = turquoise; ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  grain(ctx, S, S, 5);
  ctx.strokeStyle = "rgba(120,132,140,0.55)"; ctx.lineWidth = 2;
  for (let k = 0; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * t, 0); ctx.lineTo(k * t, S); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, k * t); ctx.lineTo(S, k * t); ctx.stroke(); }
  return { map: texture(c, { anisotropy: 8 }), size: [0.5, 0.5] };
}

// The arches' voussoirs, alternately pale stone and a soft red one, with a
// joint between: two stones (0.84 m of the arc) per repeat, running in u.
function voussoir() {
  seed = 229;
  const W = 256, H = 64, [c, ctx] = canvas(W, H);
  for (const [x, colour] of [[0, [236, 228, 212]], [W / 2, [178, 106, 88]]]) {
    ctx.fillStyle = `rgb(${colour.join(",")})`; ctx.fillRect(x, 0, W / 2, H);
  }
  blotches(ctx, W, H, ["rgba(255,255,255,0.1)", "rgba(90,60,50,0.08)"], 24, 30);
  grain(ctx, W, H, 7, W * H * 0.4);
  ctx.fillStyle = "rgba(96,84,74,0.7)";
  for (const x of [0, W / 2]) ctx.fillRect(x - 1.5, 0, 3, H);
  ctx.fillRect(W - 1.5, 0, 1.5, H);
  return { map: texture(c, { anisotropy: 8 }), size: [0.84, 1] };
}

// The dome from below, painted in the manner of Turkish kalem işi: the Name
// in a turquoise roundel at the crown inside a sixteen-pointed star, Ayat
// al-Kursi round it, sixteen gold ribs running down between tulips and small
// medallions, and a deep turquoise band of palmettes at the rim. Mapped once
// over the dome, the circle touching the image's edges.
function dome() {
  seed = 67;
  const S = 1536, [c, ctx] = canvas(S), cx = S / 2, R = S / 2;
  const gold = "#c39a48", teal = "#1b8fa0", deep = "#13606d", red = "#b8413a";
  ctx.fillStyle = "#ece6d8"; ctx.fillRect(0, 0, S, S);
  const ground = ctx.createRadialGradient(cx, cx, R * 0.2, cx, cx, R);
  ground.addColorStop(0, "#fbf8f0"); ground.addColorStop(1, "#efe9dc");
  ctx.fillStyle = ground; ctx.beginPath(); ctx.arc(cx, cx, R, 0, Math.PI * 2); ctx.fill();
  const tulip = (r, a, size, fill) => {
    ctx.save(); ctx.translate(cx + Math.cos(a) * r, cx + Math.sin(a) * r); ctx.rotate(a + Math.PI / 2); ctx.fillStyle = fill;
    ctx.beginPath(); ctx.moveTo(0, size); ctx.bezierCurveTo(-size * 0.9, size * 0.2, -size * 0.6, -size * 0.7, -size * 0.25, -size);
    ctx.lineTo(0, -size * 0.45); ctx.lineTo(size * 0.25, -size); ctx.bezierCurveTo(size * 0.6, -size * 0.7, size * 0.9, size * 0.2, 0, size); ctx.fill();
    ctx.restore();
  };
  // The rim.
  ctx.fillStyle = deep; ctx.beginPath(); ctx.arc(cx, cx, R, 0, Math.PI * 2); ctx.arc(cx, cx, R * 0.87, 0, Math.PI * 2, true); ctx.fill();
  for (let k = 0; k < 64; k++) tulip(R * 0.935, (k / 64) * Math.PI * 2, 26, k % 2 ? "#e7c877" : "#9fd6d2");
  for (const r of [0.87, 0.845]) { ctx.strokeStyle = gold; ctx.lineWidth = r > 0.86 ? 8 : 4; ctx.beginPath(); ctx.arc(cx, cx, R * r, 0, Math.PI * 2); ctx.stroke(); }
  // Ribs, with tulips and medallions between them.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, b = a + Math.PI / 16;
    ctx.strokeStyle = "rgba(190,150,70,0.75)"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 0.4, cx + Math.sin(a) * R * 0.4); ctx.lineTo(cx + Math.cos(a) * R * 0.845, cx + Math.sin(a) * R * 0.845); ctx.stroke();
    const mx = cx + Math.cos(b) * R * 0.7, my = cx + Math.sin(b) * R * 0.7;
    ctx.fillStyle = teal; ctx.beginPath(); ctx.arc(mx, my, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = gold; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(mx, my, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#f1dca0"; ctx.beginPath();
    for (let q = 0; q < 16; q++) { const t = (q / 16) * Math.PI * 2, rr = q % 2 ? 12 : 27; ctx.lineTo(mx + Math.cos(t) * rr, my + Math.sin(t) * rr); }
    ctx.closePath(); ctx.fill();
    tulip(R * 0.55, b, 30, red); tulip(R * 0.8, b, 22, teal);
    tulip(R * 0.62, a + Math.PI / 32, 16, teal); tulip(R * 0.62, a - Math.PI / 32, 16, teal);
  }
  // The crown: rings, the verse, the star, the Name.
  for (const [r, w] of [[0.4, 7], [0.385, 3], [0.255, 8]]) { ctx.strokeStyle = gold; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cx, R * r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = teal; ctx.beginPath(); ctx.arc(cx, cx, R * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cx);
  ctx.font = `700 ${Math.round(R * 0.075)}px ${ARABIC}`; ctx.fillStyle = "#b08a3c"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const words = AYAT_AL_KURSI.split(" ");
  words.forEach((word, i) => { ctx.save(); ctx.rotate((i / words.length) * Math.PI * 2); ctx.translate(0, -R * 0.32); ctx.fillText(word, 0, 0); ctx.restore(); });
  for (let k = 0; k < 16; k++) {
    ctx.save(); ctx.rotate((k / 16) * Math.PI * 2);
    ctx.fillStyle = k % 2 ? "#e2c06f" : "#f3e3b0";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * 0.045, -R * 0.185); ctx.lineTo(0, -R * 0.235); ctx.lineTo(-R * 0.045, -R * 0.185); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = teal; ctx.beginPath(); ctx.arc(0, 0, R * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.font = `700 ${Math.round(R * 0.13)}px ${ARABIC}`; ctx.fillStyle = "#f3e3b0"; ctx.fillText(THE_NAME, 0, R * 0.012);
  ctx.restore();
  grain(ctx, S, S, 4, S * S * 0.05);
  return texture(c, { repeat: false, anisotropy: 8 });
}

// Shade for the hall, as alpha masks: a strip that is dark along its upper
// edge and fades out across, and a round spot.
function shade() {
  const [e, ectx] = canvas(8, 128), strip = ectx.createImageData(8, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 8; x++) {
    const t = 1 - y / 127, v = Math.round(255 * t * t * t), i = (y * 8 + x) * 4;
    strip.data[i] = strip.data[i + 1] = strip.data[i + 2] = v; strip.data[i + 3] = 255;
  }
  ectx.putImageData(strip, 0, 0);
  const S = 128, [s, sctx] = canvas(S), spot = sctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.min(1, Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2)), t = 1 - d, v = Math.round(255 * t * t), i = (y * S + x) * 4;
    spot.data[i] = spot.data[i + 1] = spot.data[i + 2] = v; spot.data[i + 3] = 255;
  }
  sctx.putImageData(spot, 0, 0);
  const clamp = t => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  return { edge: clamp(texture(e, { repeat: false, colour: false })), spot: clamp(texture(s, { repeat: false, colour: false })) };
}

// Ground: asphalt, concrete paving, lawn, red safety surface, and the white
// porcelain tiles under the canopy. Metres per repeat in `size`.
function asphalt() {
  seed = 57;
  const S = 512, [c, ctx] = canvas(S);
  // Worn asphalt is a mid grey, not black: lighter patches where it has
  // weathered, darker ones where it was mended, and the stone in it showing.
  ctx.fillStyle = "#6b6e70"; ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, ["rgba(40,42,44,0.13)", "rgba(150,150,146,0.09)", "rgba(88,84,78,0.08)"], 46, 80);
  for (let i = 0; i < 2600; i++) {
    const light = random() < 0.55;
    ctx.fillStyle = light ? `rgba(196,194,188,${0.12 + random() * 0.25})` : `rgba(34,36,38,${0.15 + random() * 0.25})`;
    ctx.fillRect(random() * S, random() * S, 1 + random() * 1.6, 1 + random() * 1.6);
  }
  grain(ctx, S, S, 14, S * S * 0.6);
  return { map: texture(c), size: [6, 6] };
}

function paving(colour = [196, 193, 186], tile = 0.6, joint = "rgba(110,106,98,0.55)") {
  seed = 71;
  const S = 512, [c, ctx] = canvas(S), n = 4, p = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const s = (random() - 0.5) * 12;
    ctx.fillStyle = `rgb(${colour[0] + s},${colour[1] + s},${colour[2] + s})`; ctx.fillRect(i * p, j * p, p, p);
  }
  grain(ctx, S, S, 10);
  ctx.strokeStyle = joint; ctx.lineWidth = 3;
  for (let k = 0; k <= n; k++) { ctx.beginPath(); ctx.moveTo(k * p, 0); ctx.lineTo(k * p, S); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, k * p); ctx.lineTo(S, k * p); ctx.stroke(); }
  return { map: texture(c), size: [tile * n, tile * n] };
}

function lawn() {
  seed = 83;
  const S = 512, [c, ctx] = canvas(S);
  ctx.fillStyle = "#687c50"; ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, ["rgba(105,127,78,0.12)", "rgba(78,99,62,0.1)", "rgba(136,144,94,0.08)"], 40, 65);
  for (let i = 0; i < 9000; i++) {
    const x = random() * S, y = random() * S, l = 2 + random() * 5, g = 90 + random() * 70;
    ctx.strokeStyle = `rgba(${g * 0.75},${g},${g * 0.55},0.22)`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (random() - 0.5) * 2, y - l); ctx.stroke();
  }
  return { map: texture(c), size: [5, 5] };
}

function rubber() {
  seed = 97;
  const S = 256, [c, ctx] = canvas(S);
  ctx.fillStyle = "#8e3a2c"; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 6000; i++) { ctx.fillStyle = random() < 0.5 ? "#a44a38" : "#6f2c22"; ctx.fillRect(random() * S, random() * S, 2, 2); }
  return { map: texture(c), size: [2, 2] };
}

function wood() {
  seed = 101;
  const W = 256, H = 256, [c, ctx] = canvas(W, H);
  for (let y = 0; y < H; y += 32) {
    const t = 150 + (random() - 0.5) * 30;
    ctx.fillStyle = `rgb(${t},${t * 0.72},${t * 0.47})`; ctx.fillRect(0, y, W, 31);
    ctx.fillStyle = "rgba(60,35,20,0.5)"; ctx.fillRect(0, y + 31, W, 1);
    for (let k = 0; k < 14; k++) { ctx.strokeStyle = `rgba(90,55,30,${0.1 + random() * 0.2})`; ctx.beginPath(); ctx.moveTo(0, y + random() * 31); ctx.bezierCurveTo(W / 3, y + random() * 31, (2 * W) / 3, y + random() * 31, W, y + random() * 31); ctx.stroke(); }
  }
  return { map: texture(c), size: [1.2, 1.2] };
}

// The community building: horizontal fibre-cement boards (white) and the
// charcoal brick of the accent volume. Metres per repeat in `size`.
function boards() {
  seed = 113;
  const S = 512, [c, ctx] = canvas(S), [b, bctx] = canvas(S);
  for (let y = 0; y < S; y += 32) {
    const t = 236 + (random() - 0.5) * 8;
    ctx.fillStyle = `rgb(${t},${t},${t - 2})`; ctx.fillRect(0, y, S, 32);
    ctx.fillStyle = "rgba(120,120,118,0.45)"; ctx.fillRect(0, y + 30, S, 2);
    bctx.fillStyle = "#999"; bctx.fillRect(0, y, S, 32); bctx.fillStyle = "#333"; bctx.fillRect(0, y + 29, S, 3);
  }
  grain(ctx, S, S, 5);
  return { map: texture(c), bump: texture(b, { colour: false }), size: [3, 3] };
}

function brick() {
  seed = 127;
  const W = 512, H = 512, [c, ctx] = canvas(W, H), [b, bctx] = canvas(W, H), bw = 64, bh = 21;
  ctx.fillStyle = "#26282a"; ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = "#222"; bctx.fillRect(0, 0, W, H);
  for (let r = 0; r * bh < H; r++) for (let k = -1; k * bw < W; k++) {
    const x = k * bw + (r % 2 ? bw / 2 : 0), t = 52 + (random() - 0.5) * 22;
    ctx.fillStyle = `rgb(${t},${t - 2},${t - 4})`; ctx.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
    bctx.fillStyle = "#aaa"; bctx.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
  }
  grain(ctx, W, H, 10);
  return { map: texture(c), bump: texture(b, { colour: false }), size: [2, 1.4] };
}

// A sign on a transparent canvas: the community building's lettering with the
// red DİTİB oval, and the entrance canopy's name board.
function communitySign() {
  const W = 1024, H = 512, [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#c8102e"; ctx.beginPath(); ctx.ellipse(170, 250, 130, 88, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(170, 250, 116, 76, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = "800 64px 'Arial Black', 'Segoe UI', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("DİTİB", 170, 254);
  ctx.textAlign = "left"; ctx.fillStyle = "#f4f4f2";
  ctx.font = "800 96px 'Arial', 'Segoe UI', sans-serif"; ctx.fillText("GEISLINGEN", 330, 150);
  ctx.font = "600 82px 'Arial', 'Segoe UI', sans-serif"; ctx.fillText("Merkez Camii", 330, 262);
  ctx.font = "600 70px 'Arial', 'Segoe UI', sans-serif"; ctx.fillText("Zentral Moschee", 330, 364);
  return texture(c, { repeat: false });
}


// Eight-fold strapwork (girih) on a square grid: stars at the grid points,
// joined into the familiar interlace. Drawn with `stroke` lines of `width`
// (both in canvas pixels) on a canvas of `size`, with `n` cells a side.
function girih(g, size, n, width, style) {
  const s = size / n;
  g.strokeStyle = style; g.lineWidth = width; g.lineJoin = "round"; g.lineCap = "round";
  for (let i = -1; i <= n + 1; i++) for (let j = -1; j <= n + 1; j++) {
    const cx = i * s, cy = j * s, r = s * 0.42;
    for (const turn of [0, Math.PI / 4]) {
      g.beginPath();
      for (let k = 0; k <= 4; k++) { const a = turn + (k / 4) * Math.PI * 2; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.stroke();
    }
    // The links between neighbouring stars, through the cell centres.
    g.beginPath(); g.moveTo(cx + r * Math.cos(Math.PI / 8), cy + r * Math.sin(Math.PI / 8)); g.lineTo(cx + s / 2, cy + s / 2); g.lineTo(cx + s - r * Math.cos(Math.PI / 8), cy + s - r * Math.sin(Math.PI / 8)); g.stroke();
    g.beginPath(); g.moveTo(cx + s - r * Math.cos(Math.PI / 8), cy + r * Math.sin(Math.PI / 8)); g.lineTo(cx + s / 2, cy + s / 2); g.lineTo(cx + r * Math.cos(Math.PI / 8), cy + s - r * Math.sin(Math.PI / 8)); g.stroke();
  }
}

// White relief panels with raised strapwork, the wall finish in the film's
// interior (~0:14): the height map for a bump map. 1.2 m per repeat.
function relief() {
  const S = 512, [b, bctx] = canvas(S);
  bctx.fillStyle = "#6a6a6a"; bctx.fillRect(0, 0, S, S);
  bctx.filter = "blur(2px)";
  girih(bctx, S, 2, 13, "#d8d8d8");
  bctx.filter = "none";
  return { bump: texture(b, { colour: false, anisotropy: 8 }), size: [1.2, 1.2] };
}

// A pierced gold screen of the same strapwork: the lattice over the mihrab,
// on the minbar's sides, round the chandelier and along the gallery. The
// alpha channel cuts the holes. 0.6 m per repeat.
function screen() {
  const S = 512, [c, ctx] = canvas(S);
  ctx.clearRect(0, 0, S, S);
  girih(ctx, S, 2, 20, "#c99d45");
  ctx.globalCompositeOperation = "source-atop";
  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, "#f0cf7c"); g.addColorStop(0.5, "#b88a38"); g.addColorStop(1, "#e6c06a");
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#b08433"; ctx.lineWidth = 10; ctx.strokeRect(0, 0, S, S);
  return { map: texture(c, { anisotropy: 8 }), size: [0.6, 0.6] };
}

// A word in gold, lit from behind: the large "Allah" and "Muhammad" on the
// Qibla wall (film ~0:13). The emissive map is the halo round the letters.
function glowWord(word) {
  const S = 768, [c, ctx] = canvas(S), [e, ectx] = canvas(S);
  const set = (g, size) => { g.font = `700 ${size}px ${ARABIC}`; g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl"; };
  let size = 420;
  set(ctx, size);
  while (ctx.measureText(word).width > S * 0.86 && size > 40) { size *= 0.94; set(ctx, size); }
  set(ectx, size);
  ectx.fillStyle = "#000"; ectx.fillRect(0, 0, S, S);
  ectx.shadowColor = "#ffd48a"; ectx.shadowBlur = 40; ectx.fillStyle = "#ffcf7a";
  ectx.fillText(word, S / 2, S * 0.55); ectx.fillText(word, S / 2, S * 0.55);
  ctx.fillStyle = "rgba(90,60,20,0.55)"; ctx.fillText(word, S / 2 + 5, S * 0.55 + 6);
  const g = ctx.createLinearGradient(0, S * 0.25, 0, S * 0.8);
  g.addColorStop(0, "#f7dd92"); g.addColorStop(0.5, "#c9973c"); g.addColorStop(1, "#e9c46f");
  ctx.fillStyle = g; ctx.fillText(word, S / 2, S * 0.55);
  return { map: texture(c, { repeat: false }), emissive: texture(e, { repeat: false }) };
}

// The prayer times board beside the mihrab, as in Turkish mosques: amber
// figures on dark glass. Illustrative times; the page's own table is the source.
function prayerBoard() {
  const W = 512, H = 384, [c, ctx] = canvas(W, H), [e, ectx] = canvas(W, H);
  ctx.fillStyle = "#0e1a1f"; ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = "#000"; ectx.fillRect(0, 0, W, H);
  const rows = [["İmsak", "05:21"], ["Güneş", "07:02"], ["Öğle", "13:21"], ["İkindi", "16:52"], ["Akşam", "19:28"], ["Yatsı", "20:58"]];
  for (const g of [ctx, ectx]) {
    g.fillStyle = "#ffb347"; g.font = "600 34px 'Segoe UI', Arial, sans-serif"; g.textBaseline = "middle";
    g.textAlign = "center"; g.fillText("GEISLINGEN", W / 2, 34);
    rows.forEach(([name, time], i) => {
      g.textAlign = "left"; g.font = "500 30px 'Segoe UI', Arial, sans-serif"; g.fillText(name, 40, 92 + i * 48);
      g.textAlign = "right"; g.font = "700 34px 'Consolas', 'Courier New', monospace"; g.fillText(time, W - 40, 92 + i * 48);
    });
  }
  ctx.strokeStyle = "#c9a14e"; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
  return { map: texture(c, { repeat: false }), emissive: texture(e, { repeat: false }) };
}

// Book spines for the shelves under the gallery: Qur'ans in green, red and
// blue with gold bands. 1 m × 0.3 m per repeat.
function books() {
  seed = 149;
  const W = 512, H = 160, [c, ctx] = canvas(W, H), colours = ["#1d5b45", "#7a1f24", "#1f3b63", "#5b3a1e", "#2c6b5a"];
  for (let x = 0; x < W;) {
    const w = 12 + random() * 10, h = H * (0.78 + random() * 0.2);
    ctx.fillStyle = colours[Math.floor(random() * colours.length)]; ctx.fillRect(x, H - h, w - 1, h);
    ctx.fillStyle = "#d6b25e"; ctx.fillRect(x + 1, H - h + 12, w - 3, 3); ctx.fillRect(x + 1, H - 20, w - 3, 3);
    x += w;
  }
  return { map: texture(c), size: [1, 0.3] };
}

// What a tall pane of tinted glazing shows from outside by day: the sky it
// mirrors, brightest at the top with soft clouds, the dark band of the trees
// and hills at the horizon, the ground below it darker still, and a faint
// diagonal sheen. One image per window, stretched over it (UV 0-1), so the
// reflection runs on unbroken behind the transoms, as a real one does. The
// glass materials tint it with their own colour.
function glazing() {
  seed = 41;
  const W = 128, H = 512, [c, ctx] = canvas(W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#f4f8fb"); sky.addColorStop(0.42, "#d3e3ea"); sky.addColorStop(0.6, "#a9c2cb");
  sky.addColorStop(0.64, "#5f7773"); sky.addColorStop(0.72, "#4b605f"); sky.addColorStop(1, "#33454a");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // Clouds, soft and wide.
  for (let i = 0; i < 9; i++) {
    const x = random() * W, y = 30 + random() * 190, r = 26 + random() * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.32)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.save(); ctx.scale(1.8, 0.55); ctx.fillRect((x - r) / 1.8, (y - r) / 0.55, (2 * r) / 1.8, (2 * r) / 0.55); ctx.restore();
  }
  // The treeline and hills: an uneven dark edge rising from the horizon.
  ctx.fillStyle = "rgba(38,58,50,0.55)"; ctx.beginPath(); ctx.moveTo(0, H * 0.66);
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, H * (0.605 - 0.035 * random() - 0.02 * Math.sin(x / 19)));
  ctx.lineTo(W, H * 0.66); ctx.closePath(); ctx.fill();
  // The sheen: a light band across the pane.
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const sheen = ctx.createLinearGradient(0, H * 0.18, W, H * 0.34);
  sheen.addColorStop(0, "rgba(255,255,255,0)"); sheen.addColorStop(0.5, "rgba(255,255,255,0.1)"); sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen; ctx.fillRect(0, 0, W, H); ctx.restore();
  grain(ctx, W, H, 3);
  const t = texture(c, { repeat: false });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// The soft shade under a parked car, darkest beneath its middle, as an alpha
// mask over a car's footprint and a little more.
function carShadow() {
  // Per pixel, from the distance to the footprint's rounded outline (a canvas
  // blur filter is not available everywhere).
  const W = 64, H = 128, [c, ctx] = canvas(W, H), image = ctx.createImageData(W, H);
  const hw = W / 2 - 16, hh = H / 2 - 18, round = 10, soft = 13;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = Math.max(Math.abs(x + 0.5 - W / 2) - (hw - round), 0), dy = Math.max(Math.abs(y + 0.5 - H / 2) - (hh - round), 0);
    const outside = Math.hypot(dx, dy) - round, v = Math.round(255 * Math.min(1, Math.max(0, 0.5 - outside / soft)));
    const i = (y * W + x) * 4; image.data[i] = image.data[i + 1] = image.data[i + 2] = v; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return texture(c, { repeat: false, colour: false });
}

// The wheelchair sign painted on an accessible bay: white on transparent.
function wheelchair() {
  const S = 256, [c, ctx] = canvas(S);
  ctx.strokeStyle = ctx.fillStyle = "#fff"; ctx.lineWidth = 16; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.arc(118, 44, 20, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(112, 80); ctx.lineTo(118, 150); ctx.lineTo(176, 150); ctx.lineTo(196, 206); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(116, 110); ctx.lineTo(160, 110); ctx.stroke();
  ctx.beginPath(); ctx.arc(116, 176, 50, -Math.PI * 0.35, Math.PI * 1.25); ctx.stroke();
  const t = texture(c, { repeat: false });
  return t;
}

// Clipped foliage, for the hedges and shrubs: small leaves in light and dark,
// light on a pale ground so the hedge's own colours tint it. The same image is
// the bump map, so the leaves stand out of the surface. 0.6 m per repeat.
function leaves() {
  seed = 57;
  const S = 256, [c, ctx] = canvas(S);
  ctx.fillStyle = "#b9c4b0"; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1500; i++) {
    const x = random() * S, y = random() * S, r = 2.5 + random() * 4.5, a = random() * Math.PI;
    const light = random();
    ctx.fillStyle = light > 0.6 ? `rgba(236,242,226,${0.35 + random() * 0.35})` : `rgba(58,74,52,${0.25 + random() * 0.4})`;
    for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      ctx.beginPath(); ctx.ellipse(x + dx, y + dy, r, r * 0.55, a, 0, Math.PI * 2); ctx.fill();
    }
  }
  return { map: texture(c), bump: texture(c, { colour: false }), size: [0.6, 0.6] };
}

// Ripples on the river, as a normal map: a tiling field of small waves
// running mostly downstream, with finer ones across them. 6 m per repeat.
function ripples() {
  const S = 256, [c, ctx] = canvas(S), image = ctx.createImageData(S, S);
  const h = (x, y) => {
    const u = (x / S) * Math.PI * 2, v = (y / S) * Math.PI * 2;
    // Phase-warped waves keep the tile seamless without the old regular
    // interference grid, which looked like a checkerboard from above.
    return 0.3 * Math.sin(2 * u + v + 0.8 * Math.sin(v - 2 * u))
      + 0.16 * Math.sin(4 * v - 3 * u + 0.65 * Math.sin(2 * u + v))
      + 0.07 * Math.sin(9 * u + 7 * v + 0.9 * Math.sin(3 * v - u))
      + 0.035 * Math.sin(13 * v + 11 * u + 2.1);
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * 6, dy = (h(x, y + 1) - h(x, y - 1)) * 6, l = Math.hypot(dx, dy, 1);
    const i = (y * S + x) * 4;
    image.data[i] = (-dx / l * 0.5 + 0.5) * 255; image.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; image.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return { normal: texture(c, { colour: false }), size: [6, 6] };
}

// Quarry stone laid in rough courses, for the river's walls: greys with a
// little warmth, dark joints. 2 m per repeat.
function rubble() {
  seed = 63;
  const S = 512, [c, ctx] = canvas(S), [b, bctx] = canvas(S);
  ctx.fillStyle = "#4b4c49"; ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = "#202020"; bctx.fillRect(0, 0, S, S);
  let y = 0;
  while (y < S) {
    const course = 34 + random() * 26;
    let x = -random() * 40;
    while (x < S) {
      const w = 40 + random() * 70, tone = 128 + random() * 50, warm = random() * 10;
      for (const [g, fill] of [[ctx, `rgb(${tone + warm},${tone + warm * 0.6},${tone - warm * 0.3})`], [bctx, "#b8b8b8"]]) {
        g.fillStyle = fill; g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, course - 6, 8); g.fill();
      }
      x += w;
    }
    y += course;
  }
  grain(ctx, S, S, 8);
  return { map: texture(c), bump: texture(b, { colour: false }), size: [2, 2] };
}

export function createMosqueTextures() {
  return {
    glazing: glazing(),
    ripples: ripples(),
    rubble: rubble(),
    leaves: leaves(),
    carShadow: carShadow(),
    wheelchair: wheelchair(),
    stone: stonePanels([238, 236, 230], ["rgba(215,210,200,0.14)", "rgba(250,249,245,0.16)"]),
    plinthStone: stonePanels([176, 178, 178], ["rgba(140,142,144,0.18)", "rgba(200,202,202,0.18)"]),
    roof: diamondShingles(),
    lattice: lattice(),
    carpet: carpet(),
    basmala: referenceMark(GABLE_BASMALA, 2048, 512),
    waw: referenceMark(ENTRANCE_WAW, 512, 576),
    alif: referenceMark(ENTRANCE_ALIF, 128, 1024),
    emblem: referenceMark(FACADE_EMBLEM, 512, 1024),
    mihrab: mihrab(),
    ceiling: ceiling(),
    allah: glowWord("ٱللَّٰه"),
    muhammad: glowWord("مُحَمَّد"),
    relief: relief(),
    screen: screen(),
    prayerBoard: prayerBoard(),
    books: books(),
    vitray: vitray(),
    levhas: ["أَبُو بَكْر", "عُمَر", "عُثْمَان", "عَلِيّ", "حَسَن", "حُسَيْن"].map(levha),
    mihrabVerse: lettering("كُلَّمَا دَخَلَ عَلَيْهَا زَكَرِيَّا ٱلْمِحْرَابَ", { width: 2048, height: 256, colour: "#c89b45", background: "#efe7d6", padding: 0.05 }),
    frieze: lettering(AYAT_AL_KURSI, { width: 4096, height: 192, colour: "#b8913f", background: "#12594b", padding: 0.02 }),
    marble: marble(),
    iznik: iznik(),
    voussoir: voussoir(),
    dome: dome(),
    shade: shade(),
    asphalt: asphalt(),
    paving: paving(),
    tiles: paving([232, 232, 228], 0.6, "rgba(160,160,156,0.5)"),
    lawn: lawn(),
    rubber: rubber(),
    wood: wood(),
    boards: boards(),
    brick: brick(),
    communitySign: communitySign(),
    entranceSign: lettering("DİTİB Türkisch Islamische Gemeinde zu Geislingen", { width: 2048, height: 128, colour: "#1d7a52", weight: 700, font: "'Arial', 'Segoe UI', sans-serif" })
  };
}

export function disposeTextures(textures) {
  const seen = new Set();
  const walk = value => {
    if (!value || seen.has(value)) return;
    seen.add(value);
    if (value.isTexture) { value.dispose(); return; }
    if (typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(textures);
}
