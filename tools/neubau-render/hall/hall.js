// Renders the prayer hall for each time of day: the view behind the times when
// the layout shows a verse. Light comes in from the real surroundings
// (studio.panorama) and, more and more towards the night, from the lamps.
import { studio, PHASES } from "../studio.js";
import { createTracer } from "./tracer.js";
import { buildRoom } from "./room.js";
import { drawMaps } from "./tiles.js";

// Exposure, strength of the lamps and of the cove along the vault (it shines
// behind the date, so it is dim at night), share of the light from outside, and
// the white balance: warm lamps are kept a little warm, daylight neutral.
const DAY = [1.07, 1, .93], LAMP = [1, 1, 1.06];
export const HALL_LIGHT = {
  night: { exposure: 8.5, lamps: .12, cove: .45, outside: .3, gain: LAMP }, dawn: { exposure: 8.5, lamps: .12, cove: .45, outside: .45, gain: LAMP },
  sunrise: { exposure: 5.5, lamps: .09, outside: .8, gain: [1.02, 1, 1.02] }, morning: { exposure: 4.6, lamps: .05, outside: 1, gain: DAY },
  noon: { exposure: 4.4, lamps: .05, outside: 1, gain: DAY }, afternoon: { exposure: 4.4, lamps: .05, outside: 1, gain: DAY },
  sunset: { exposure: 5.5, lamps: .09, outside: .8, gain: [1, 1, 1.03] }, dusk: { exposure: 8.5, lamps: .12, cove: .45, outside: .45, gain: LAMP },
};
// One-point perspective on the mihrab, which stands right of the middle.
export const HALL_VIEW = { eye: [-7.3, 1.95, 0], target: [10, 1.95, 0], f: 968, centre: [1400, 553.5] };

const aces = (r, g, b) => { const f = (v) => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081), R = f(.59719 * r + .35458 * g + .04823 * b), G = f(.076 * r + .90834 * g + .01566 * b), B = f(.0284 * r + .13383 * g + .83777 * b); return [1.60475 * R - .53108 * G - .07367 * B, -.10208 * R + 1.10813 * G - .00605 * B, -.00327 * R - .07276 * G + 1.07602 * B]; };
const srgb = (c) => (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055);

// A soft glow round what is brighter than the picture can show.
function glow(px, w, h, over) {
  const q = 4, W = Math.ceil(w / q), H = Math.ceil(h / q), out = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = [0, 0, 0]; let n = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const o = (Math.min(h - 1, y * q + j) * w + Math.min(w - 1, x * q + i)) * 4, l = px[o] * .3 + px[o + 1] * .6 + px[o + 2] * .1, k = Math.min(14 * over, Math.max(0, l - over)) / Math.max(l, 1e-6); for (let c = 0; c < 3; c++) s[c] += px[o + c] * k; n++; } for (let c = 0; c < 3; c++) out[(y * W + x) * 3 + c] = s[c] / n; }
  const sum = new Float32Array(out.length);
  for (const [r, k] of [[2, .5], [7, .3], [20, .2]]) { let a = out.slice(); for (let pass = 0; pass < 3; pass++) for (const [n, m, step, line] of [[W, H, 3, W * 3], [H, W, W * 3, 3]]) { const b = new Float32Array(a.length); for (let l = 0; l < m; l++) for (let c = 0; c < 3; c++) { const o = l * line + c; let s = 0; for (let i = -r; i <= r; i++) s += a[o + Math.min(n - 1, Math.max(0, i)) * step]; for (let i = 0; i < n; i++) { b[o + i * step] = s / (2 * r + 1); s += a[o + Math.min(n - 1, i + r + 1) * step] - a[o + Math.max(0, i - r) * step]; } } a = b; } for (let i = 0; i < a.length; i++) sum[i] += a[i] * k; }
  return (x, y, c) => { const u = Math.min(W - 1.001, Math.max(0, (x + .5) / q - .5)), v = Math.min(H - 1.001, Math.max(0, (y + .5) / q - .5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (i, j) => sum[(Math.min(H - 1, j) * W + Math.min(W - 1, i)) * 3 + c]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
}

let tracer;
export const hall = window.hall = {
  status: "", view: HALL_VIEW, light: HALL_LIGHT,
  async ready() { await studio.ready; if (!tracer) { this.status = "Gebetsraum wird aufgebaut"; const maps = await drawMaps(), room = buildRoom(maps.names); tracer = createTracer({ ...room, maps: maps.images }); this.info = { ...tracer.info, lights: room.lights.length }; } return this.info; },
  async render(name, { scale = 1, passes = 64, rows = 760, over = {}, view = {} } = {}) {
    await this.ready(); const t0 = performance.now(), L = { ...this.light[name], ...over }, v = { ...this.view, ...view }, { panorama, sun } = await studio.panorama(name);
    const w = Math.round(1920 * scale), h = Math.round(rows * scale);
    const px = await tracer.render({ w, h, passes, eye: v.eye, target: v.target, f: v.f * scale, centre: v.centre.map(x => x * scale), sun: { ...sun, colour: sun.colour.map(x => x * L.outside ** 2) }, panorama, envGain: L.outside ?? 1, tint: [.89, .945, .95], lamps: [L.lamps, L.lamps, L.lamps], cove: L.cove, bounces: 7, clamp: 6 / L.exposure, onPass: (i) => { this.status = `Gebetsraum ${name}: ${i} von ${passes}`; } });
    this.raw = { px, w, h }; const canvas = this.develop(px, w, h, L); this.last = { name, w, h, passes, ms: Math.round(performance.now() - t0) };
    this.status = `Gebetsraum ${name} fertig`; return canvas;
  },
  develop(px, w, h, { exposure, bloom = .5, sat = 1.06, gain = [1, 1, 1] }) {
    const canvas = document.querySelector("#hall") || Object.assign(document.body.appendChild(document.createElement("canvas")), { id: "hall" }); canvas.width = w; canvas.height = h; const g = canvas.getContext("2d"), out = g.createImageData(w, h), halo = glow(px, w, h, 1 / exposure);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, k = exposure / .6, c = aces(...[0, 1, 2].map(j => (px[i + j] + halo(x, y, j) * bloom) * k * gain[j])).map(q => srgb(Math.min(1, Math.max(0, q)))), l = c[0] * .25 + c[1] * .65 + c[2] * .1; for (let j = 0; j < 3; j++) out.data[o + j] = 255 * Math.min(1, Math.max(0, l + (c[j] - l) * sat)) + Math.random() - .5; out.data[o + 3] = 255; }
    g.putImageData(out, 0, 0); return canvas;
  },
};
