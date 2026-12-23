// The prayer hall, after the glimpses the design film gives of it (0:03,
// 1:06): one bright, open room without piers; white walls with a tall pointed
// arch round every window, each edged in pale turquoise tiles; a turquoise
// mihrab in a white and gold frame; a light turquoise carpet with a white line
// at every row; gold ring chandeliers. The windows are those of the façade
// (lib/mosqueModelPlan.js), so inside and outside agree. The roundels and the
// verse on the mihrab are taken from the congregation's present mosque.
//
// Frame: x towards the Qibla, y up from the carpet, z to the right, in metres.
import * as THREE from "three";
import { HALL, endWallTop, frontWindows, roofHeight, sideWallTop, sideWindows, transoms } from "../lib/mosqueModelPlan.js";
import { star } from "./tiles.js";

const M4 = THREE.Matrix4, V3 = THREE.Vector3, V2 = THREE.Vector2, TAU = Math.PI * 2;
const at = (x, y, z) => new M4().makeTranslation(x, y, z), mul = (...m) => m.reduce((a, b) => a.multiply(b), new M4());
const turn = (axis, a) => new M4()["makeRotation" + axis](a);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), pathOf = (points) => points.map(([x, y]) => new V2(x, y));
const X = HALL.length / 2 - .2, Z = HALL.width / 2 - .2; // the walls' inner faces
const LOW = HALL.plinth; // the plan counts heights from the ground outside
export const SCREEN = { out: .1, y: 5.855, w: 4.05, h: 2.172 }; // over the mihrab, centre at y
const MIHRAB = .66, MINBAR = .75; // drawn larger, then scaled to this

// A pointed arch from two arcs: half its span, where it springs, its rise.
function arch(half, spring, rise, n = 14) {
  const R = (half * half + rise * rise) / (2 * half), c = half - R, end = Math.atan2(rise, -c), right = Array.from({ length: n + 1 }, (_, i) => { const a = end * i / n; return [c + Math.cos(a) * R, spring + Math.sin(a) * R]; });
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
}
const opening = (half, foot, spring, rise, n) => [[half, foot], ...arch(half, spring, rise, n), [-half, foot]];

class Builder {
  constructor() { this.parts = []; }
  // Coordinates on the surface are metres along its faces, or the geometry's own.
  add(material, geometry, matrix = new M4(), { uv = "box", smooth = true } = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone(); if (!smooth) g.computeVertexNormals(); if (!g.attributes.normal) g.computeVertexNormals();
    if (uv === "box") { const p = g.attributes.position, n = g.attributes.normal, out = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i += 3) { let a = 0, b = 0, c = 0; for (let k = 0; k < 3; k++) { a += Math.abs(n.getX(i + k)); b += Math.abs(n.getY(i + k)); c += Math.abs(n.getZ(i + k)); } for (let k = i; k < i + 3; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); out.set(c >= a && c >= b ? [x, y] : a >= b ? [z, y] : [x, z], k * 2); } } g.setAttribute("uv", new THREE.BufferAttribute(out, 2)); }
    g.applyMatrix4(matrix); if (matrix.determinant() < 0) throw new Error("mirrored"); this.parts.push([material, g]); return this;
  }
}
const extrude = (shape, depth, bevel = 0) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
const ring = (outer, inner) => { const s = new THREE.Shape(pathOf(outer)); s.holes.push(new THREE.Path(pathOf(inner).reverse())); return s; };
// A band along an open line in the plane, `w` wide.
const lath = (a, b, w, d) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [new THREE.BoxGeometry(l + w * .6, w, d), mul(at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0), turn("Z", Math.atan2(dy, dx)))]; };
// Star lattice within an outline (even-odd), cut to it by leaving out what falls outside.
const inside = ([x, y], ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [p, q] = ring[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };
function lattice(kit, material, outline, M, { cell = .3, w = .022, d = .03, from = [0, 0] } = {}) {
  const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const clip = (a, b) => { const A = inside(a, outline), B = inside(b, outline); if (A && B) return [a, b]; if (!A && !B) return null; let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2, p = [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]; if (inside(p, outline) === A) lo = m; else hi = m; } const p = [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]; return A ? [a, p] : [p, b]; };
  for (let j = Math.floor((y0 - from[1]) / cell) - 1; j <= (y1 - from[1]) / cell + 1; j++) for (let i = Math.floor((x0 - from[0]) / cell) - 1; i <= (x1 - from[0]) / cell + 1; i++) {
    const c = [from[0] + (i + .5) * cell, from[1] + (j + .5) * cell], s = star(c[0], c[1], cell / 2), t = star(c[0], c[1], cell * .24, TAU / 16);
    for (const [q, k] of [[s, 1], [t, .8]]) for (let e = 0; e < 16; e++) { const seg = clip(q[e], q[(e + 1) % 16]); if (!seg || Math.hypot(seg[0][0] - seg[1][0], seg[0][1] - seg[1][1]) < .004) continue; const [g, m] = lath(...seg, w * k, d); kit.add(material, g, mul(M.clone(), m)); }
    for (let e = 0; e < 8; e++) { const seg = clip(s[e * 2 + 1], t[(e * 2 + 1 + 15) % 16]); if (seg) { const [g, m] = lath(...seg, w * .7, d * .8); kit.add(material, g, mul(M.clone(), m)); } }
  }
}
// A moulding drawn along a line in 3D: `profile` holds [out, up] points.
function moulding(kit, material, line, out, profile) {
  const pos = [], push = (a, b, c) => pos.push(...a, ...b, ...c), P = line.map(([x, y, z]) => profile.map(([o, u]) => [x + out[0] * o, y + u, z + out[2] * o]));
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < profile.length; j++) { const k = (j + 1) % profile.length; push(P[i][j], P[i + 1][j], P[i + 1][k]); push(P[i][j], P[i + 1][k], P[i][k]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); kit.add(material, g, new M4(), { smooth: false });
}
const lathe = (points, n = 40) => new THREE.LatheGeometry(pathOf(points), n);

export function buildRoom(names) {
  const kit = new Builder(), lights = [], portals = [];
  const wall = { // frames: x to the right facing the wall, y up, z out into the hall
    qibla: new M4().makeBasis(new V3(0, 0, 1), new V3(0, 1, 0), new V3(-1, 0, 0)).setPosition(X, 0, 0),
    left: new M4().makeBasis(new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)).setPosition(0, 0, -Z),
    right: new M4().makeBasis(new V3(-1, 0, 0), new V3(0, 1, 0), new V3(0, 0, -1)).setPosition(0, 0, Z),
    back: new M4().makeBasis(new V3(0, 0, -1), new V3(0, 1, 0), new V3(1, 0, 0)).setPosition(-X, 0, 0),
  };
  const vec = (M, x, y, z) => new V3(x, y, z).applyMatrix4(M).toArray(), dir = (M, x, y, z) => new V3(x, y, z).transformDirection(M).toArray(), scaled = (a, k) => a.map(q => q * k);
  // A lamp the tracer samples: a rectangle in a wall's frame, shining along u x v.
  const panel = (M, o, u, v, colour, k = new V3().setFromMatrixScale(M).x) => lights.push({ o: vec(M, ...o), u: scaled(dir(M, ...u), Math.hypot(...u) * k), v: scaled(dir(M, ...v), Math.hypot(...v) * k), colour });
  const globe = (o, r, colour) => lights.push({ o, r, colour });
  const WARM = [1, .74, .46], SOFT = [1, .82, .6], times = (c, k) => c.map(x => x * k);

  // ------------------------------------------------------------ the shell --
  kit.add("carpet", new THREE.PlaneGeometry(2 * X + 1, 2 * Z + 1).rotateX(-Math.PI / 2));
  { // the vault, as the roof runs over it
    const N = 48, P = (i, j) => { const u = -1 + 2 * i / N, v = -1 + 2 * j / N; return [u * (X + .4), roofHeight(u, v) - LOW - .5, v * (Z + .4)]; }, pos = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); kit.add("plaster", g);
    kit.add("plaster", box(30, .4, 30), at(0, 11.4, 0));
    // Flat ribs from pier to pier, each edged with a line of gold.
    for (const x of [-6.6, -4.4, -2.2, 0, 2.2, 4.4, 6.6]) {
      const line = Array.from({ length: 41 }, (_, i) => { const v = -1 + 2 * i / 40; return [x, roofHeight(x / (X + .4), v) - LOW - .5, v * (Z + .4)]; });
      moulding(kit, "stone", line, [1, 0, 0], [[-.19, .1], [-.19, -.07], [-.15, -.11], [.15, -.11], [.19, -.07], [.19, .1]]);
      for (const s of [-1, 1]) moulding(kit, "gold", line, [1, 0, 0], [[s * .1 - .008, -.105], [s * .1 - .008, -.118], [s * .1 + .008, -.118], [s * .1 + .008, -.105]]);
    }
  }
  const top = { qibla: z => endWallTop(z) - LOW, side: x => sideWallTop(x) - LOW };
  function windowed(name, half, windows, topAt, mirror = 1) {
    const M = wall[name], n = 40, over = Array.from({ length: n + 1 }, (_, i) => { const x = half - 2 * half * i / n; return [x, topAt(x * mirror)]; });
    const leaf = new THREE.Shape(pathOf([[-half, 0], [half, 0], ...over])), outer = leaf.clone(); leaf.holes = []; outer.holes = [];
    for (const w of windows) {
      const x = w.at * mirror, sill = w.sill - LOW, head = w.head - LOW, hw = w.width / 2, a = hw + .13, spring = head - .95, rise = 1.12, move = ([p, q]) => [p + x, q], hole = opening(a, sill, spring, rise);
      leaf.holes.push(new THREE.Path(pathOf(hole.map(move)).reverse())); outer.holes.push(new THREE.Path(pathOf([[x - hw, sill], [x - hw, head], [x + hw, head], [x + hw, sill]])));
      const F = mul(M.clone(), at(x, 0, 0));
      // Round the arch: a bead of gold, a band of tiles, a bead of white.
      const legs = (b) => opening(b, sill, spring, rise * b / a, 14);
      kit.add("border", extrude(ring(legs(a + .16), legs(a + .02)), .018), F); kit.add("gold", extrude(ring(legs(a + .022), legs(a)), .034), F); kit.add("gold", extrude(ring(legs(a + .178), legs(a + .16)), .03), F); kit.add("stone", extrude(ring(legs(a + .235), legs(a + .178)), .05, .008), F);
      // Panes in slim bronze, and a stone star lattice in the arch before them.
      portals.push({ o: vec(M, x - hw, sill, -.4), u: scaled(dir(M, 1, 0, 0), w.width), v: scaled([0, 1, 0], head - sill) });
      for (const s of [-1, 1]) kit.add("bronze", box(.05, head - sill, .07), mul(F.clone(), at(s * (hw - .025), (sill + head) / 2, -.38)));
      for (const y of [sill + .025, head - .025, ...transoms(w).map(t => t - LOW)]) kit.add("bronze", box(w.width, .045, .06), mul(F.clone(), at(0, y, -.38)));
      const fret = [[a, spring - .12], ...arch(a, spring, rise, 14), [-a, spring - .12]]; lattice(kit, "stone", fret, mul(F.clone(), at(0, 0, -.17)), { cell: (2 * a) / 3, w: .026, d: .05, from: [-a, spring - .12] }); kit.add("stone", box(2 * a, .05, .07), mul(F.clone(), at(0, spring - .12, -.17)));
      kit.add("marble", box(2 * a + .1, .05, .34), mul(F.clone(), at(0, sill - .005, -.11)));
    }
    if (name === "qibla") for (const s of [leaf, outer]) s.holes.push(new THREE.Path(pathOf(opening(1.1 * MIHRAB, 0, 3 * MIHRAB, 1.85 * MIHRAB)).reverse())); // the mihrab's niche
    kit.add("plaster", extrude(leaf, .26), mul(M.clone(), at(0, 0, -.26))); kit.add("plaster", extrude(outer, .2), mul(M.clone(), at(0, 0, -.46)));
    // The foot of the wall, slender columns between the bays, the cornice and its hidden light.
    kit.add("marble", box(2 * half, .3, .05), mul(M.clone(), at(0, .15, .025))); kit.add("gold", box(2 * half, .014, .058), mul(M.clone(), at(0, .3, .029)));
    const xs = windows.map(w => w.at * mirror).sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i++) { if (xs[i + 1] - xs[i] > 2.5) continue; const x = (xs[i] + xs[i + 1]) / 2, w = windows[0], h = topAt(x * mirror) - 1.35; column(mul(M.clone(), at(x, .3, .05)), h - .3, .048); }
    const line = Array.from({ length: 33 }, (_, i) => { const x = -half + 2 * half * i / 32; return vec(M, x, topAt(x * mirror) - .98, 0); }), out = dir(M, 0, 0, 1);
    moulding(kit, "stone", line, out, [[0, 0], [.05, 0], [.07, .05], [.12, .08], [.15, .15], [.24, .18], [.24, .24], [0, .24]]); moulding(kit, "gold", line, out, [[.15, .15], [.165, .13], [.18, .165]]);
    for (let i = 0; i < 32; i += 4) { const a = line[i], b = line[i + 4], q = b.map((k, j) => k - a[j]); lights.push({ o: a.map((k, j) => k + out[j] * .04 + (j === 1 ? .27 : 0)), u: scaled(out, .13), v: q, colour: times(SOFT, 2.6), up: 1 }); }
  }
  function column(M, h, r) {
    kit.add("marble", lathe([[0, 0], [r * 1.9, 0], [r * 1.9, .05], [r * 1.5, .07], [r * 1.55, .1], [r * 1.1, .14], [r, .18], [r * .94, h - .2], [r * 1.25, h - .18], [r * 1.05, h - .15], [r * 1.5, h - .06], [r * 1.9, h - .03], [r * 1.9, h], [0, h]], 24), M);
    kit.add("gold", new THREE.TorusGeometry(r * 1.12, r * .16, 8, 28).rotateX(Math.PI / 2), mul(M.clone(), at(0, h - .18, 0))); kit.add("gold", new THREE.TorusGeometry(r * 1.16, r * .14, 8, 28).rotateX(Math.PI / 2), mul(M.clone(), at(0, .145, 0)));
  }
  windowed("qibla", Z + .3, frontWindows(), top.qibla); windowed("left", X + .3, sideWindows(), top.side); windowed("right", X + .3, sideWindows(), top.side, -1);
  kit.add("plaster", box(2 * Z + 1, 12, .3), mul(wall.back.clone(), at(0, 6, -.15)));
  for (const s of [-1, 0, 1]) kit.add("walnut", box(1.9, 2.5, .08), mul(wall.back.clone(), at(s * 4.6, 1.25, .04)));
  for (const s of [-1, 1]) kit.add("plaster", box(1.2, 14, 1.2), at(X + 1.05, 6, s * (Z + 1.05))); // no light through the corners

  mihrab(); minbar(); screen(); chandeliers();
  return finish(kit, names, portals, lights);

  // ----------------------------------------------------------- the mihrab --
  // A portal of white marble, standing out from the wall: a carved border, a
  // band of tiles, a sunk field of tiles, and in it the niche under its hood.
  function mihrab() {
    const Q = mul(wall.qibla.clone(), new M4().makeScale(MIHRAB, MIHRAB, MIHRAB)), D = .42, PW = 1.72, PH = 6.7, H = 1.02, SP = 2.95, RI = 1.75, P = (x, y, z) => mul(Q.clone(), at(x, y, z)), rect = (w, y0, y1) => [[-w, y0], [w, y0], [w, y1], [-w, y1]];
    const frameRing = (wo, yo, wi, yi, d, z, m, bevel) => { const s = new THREE.Shape(pathOf([[-wo, 0], [-wi, 0], [-wi, yi], [wi, yi], [wi, 0], [wo, 0], [wo, yo], [-wo, yo]])); kit.add(m, extrude(s, d, bevel), P(0, 0, z)); };
    // Behind everything the block itself, open where the niche is.
    { const s = new THREE.Shape(pathOf(rect(PW, 0, PH))); s.holes.push(new THREE.Path(pathOf(opening(H, 0, SP, RI)).reverse())); kit.add("marble", extrude(s, D - .06), P(0, 0, 0)); }
    frameRing(PW, PH, PW - .3, PH - .3, .06, D - .06, "carved"); frameRing(PW + .03, PH + .03, PW - .03, PH - .03, .03, D, "marble", .008);
    frameRing(PW - .3, PH - .3, PW - .325, PH - .325, .075, D - .06, "gold"); frameRing(PW - .325, PH - .325, PW - .545, PH - .545, .035, D - .06, "borderFine"); frameRing(PW - .545, PH - .545, PW - .565, PH - .565, .06, D - .06, "gold");
    const FW = PW - .565, FT = PH - .565; // the field, its verse and roundels
    { const s = new THREE.Shape(pathOf(rect(FW, 0, FT))); s.holes.push(new THREE.Path(pathOf(opening(H, 0, SP, RI)).reverse())); kit.add("field", extrude(s, .01), P(0, 0, D - .06)); }
    const VW = 2.1, VH = VW * .184, vy = FT - .14 - VH / 2; kit.add("gold", box(VW + .05, VH + .05, .03), P(0, vy, D - .04)); kit.add("verse", new THREE.PlaneGeometry(VW, VH), P(0, vy, D - .022), { uv: "own" });
    for (const [s, m] of [[-1, "muhammad"], [1, "allah"]]) { const y = SP + RI - .1; kit.add(m, new THREE.CircleGeometry(.25, 48), P(s * .82, y, D - .02), { uv: "own" }); kit.add("gold", new THREE.TorusGeometry(.255, .018, 10, 56), P(s * .82, y, D - .025)); }
    // The arch's mouldings, stepping in.
    const legs = (g) => opening(H + g, 0, SP, RI * (H + g) / H, 22);
    kit.add("marble", extrude(ring(legs(.15), legs(.03)), .075, .012), P(0, 0, D - .06)); kit.add("gold", extrude(ring(legs(.032), legs(0)), .1), P(0, 0, D - .06)); kit.add("gold", extrude(ring(legs(.172), legs(.155)), .06), P(0, 0, D - .06));
    for (const s of [-1, 1]) column(P(s * (H - .075), 0, D - .1), SP, .05);
    // The niche: half an ellipse on plan, tiled up to a gold line, then the hood.
    const DP = .92, inner = H - .015, foot = 2.72, N = 64, curve = (a, k = 1) => [Math.cos(a) * inner * k, D - .1 - Math.sin(a) * DP * k];
    const skin = (m, f, nu, nv, uv) => { const pos = [], tx = [], p = (i, j) => f(i / nu, j / nv); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], t = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => uv(a / nu, b / nv)); for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); tx.push(...t[k]); } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(tx, 2)); const idx = mergeNormals(g); kit.add(m, idx, Q, { uv: "own" }); };
    for (const [w, h, d, x, y, z] of [[3, 6, .1, 0, 3, -1], [.1, 6, 1, 1.4, 3, -.8], [.1, 6, 1, -1.4, 3, -.8], [3, .1, 1, 0, 5.6, -.8]]) kit.add("plaster", box(w, h, d), P(x, y, z)); // no light in from behind
    const arcLength = 3.0;
    skin("niche", (u, v) => { const [x, z] = curve(Math.PI * u); return [x, .0 + v * foot, z]; }, N, 1, (u, v) => [u * arcLength, v * foot]);
    { const pts = Array.from({ length: 49 }, (_, i) => curve(Math.PI * i / 48, .985)); for (let i = 0; i < 48; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const [y, h] of [[foot + .02, .035], [foot + .2, .025]]) kit.add("gold", box(l * 1.05, h, .03), mul(P((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), turn("Y", -Math.atan2(b[1] - a[1], b[0] - a[0])))); } }
    skin("stone", (u, v) => { const [x, z] = curve(Math.PI * u); return [x, foot + v * .23, z]; }, N, 1, (u, v) => [u * 3, v]);
    // Muqarnas: tiers of small pointed cells, each tier half a cell on and a
    // step further in, their feet hanging free between them.
    const TIERS = 7, y0 = foot + .23, y1 = SP + RI - .02, height = y1 - y0, inward = (t) => Math.pow(1 - Math.pow(t, 1.75), .62);
    for (let k = 0; k < TIERS; k++) {
      const t0 = k / TIERS, t1 = (k + 1) / TIERS, r0 = inward(t0), r1 = k === TIERS - 1 ? .02 : inward(t1), cells = Math.max(4, Math.round(15 * (.3 + .7 * r0))), off = k % 2 ? .5 : 0, a0 = y0 + height * t0, h = height / TIERS;
      skin("stone", (u, v) => { const q = u * cells + off, f = q - Math.floor(q), e = Math.abs(2 * f - 1), hook = Math.pow(e, 2.2), s = Math.min(1, Math.max(0, (v - .08 + hook * .95) / (1 + .0))), lift = 1 - Math.sqrt(Math.max(0, 1 - s * s)); const r = r0 + (r1 - r0) * Math.min(1, lift + .05 * hook), [x, z] = curve(Math.PI * u, r); return [x, a0 + v * h * 1.02, z]; }, cells * 12, 10, (u, v) => [u * 3 * r0, v * h]);
      const pts = Array.from({ length: cells * 6 + 1 }, (_, i) => curve(Math.PI * i / (cells * 6), r1 * .995)); if (k < TIERS - 1) for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); kit.add("gold", box(l * 1.06, .012, .014), mul(P((a[0] + b[0]) / 2, a0 + h, (a[1] + b[1]) / 2), turn("Y", -Math.atan2(b[1] - a[1], b[0] - a[0])))); }
    }
    // Light: behind the arch's edge into the niche, and from behind the portal over the wall.
    for (const s of [-1, 1]) { panel(Q, [s * (H - .16), .4, D - .15], [0, SP - .6, 0], [.05, 0, -s * .05], times(SOFT, 26)); panel(Q, [s * (PW + .012), .3, .13 - s * .03], [0, PH - .5, 0], [0, 0, s * .06], times(SOFT, 13)); }
    kit.add("marble", box(2 * PW + .16, .1, D + .1), P(0, PH + .08, D / 2)); kit.add("gold", box(2 * PW + .18, .02, D + .12), P(0, PH + .14, D / 2)); kit.add("marble", box(2 * PW + .3, .12, D + .18), P(0, PH + .21, D / 2));
    panel(Q, [-PW, PH + .3, .2], [0, 0, .12], [2 * PW, 0, 0], times(SOFT, 3)); // faint: the date stands above it
    // A pair of brass candlesticks.
    for (const s of [-1, 1]) { const C = P(s * 1.38, 0, D + .42); kit.add("gold", lathe([[0, 0], [.2, 0], [.2, .03], [.16, .06], [.07, .13], [.05, .22], [.09, .28], [.05, .34], [.036, .5], [.036, .92], [.06, .96], [.036, 1], [.05, 1.06], [.13, 1.12], [.14, 1.15], [0, 1.15]]), C); kit.add("wax", new THREE.CylinderGeometry(.052, .055, .62, 28), mul(C.clone(), at(0, 1.46, 0))); }
  }

  // ----------------------------------------------------------- the minbar --
  // To the right of the mihrab: a gate, a stair between lattice balustrades,
  // and over the preacher's place a small pavilion with a turquoise spire.
  function minbar() {
    const Q = mul(wall.qibla.clone(), at(2.95, 0, 0), new M4().makeScale(MINBAR, MINBAR, MINBAR)), W = .56, LEN = 4.5, UP = 2.3, LAND = 1.25, P = (x, y, z) => mul(Q.clone(), at(x, y, z)), steps = 9, run = (LEN - .25 - LAND) / steps;
    for (let i = 0; i < steps; i++) { const y = UP * (i + 1) / (steps + 1), z = LEN - .25 - run * (i + .5); kit.add("marble", box(2 * W - .08, y, run), P(0, y / 2, z)); kit.add("carpetPlain", box(.62, .012, run + .02), P(0, y + .006, z)); kit.add("gold", box(.62, .014, .014), P(0, y + .008, z + run / 2 - .01)); }
    kit.add("marble", box(2 * W, .12, LAND), P(0, UP - .06, LAND / 2));
    const side = [[LAND, 0], [LEN - .12, 0], [LEN - .12, .3], [LAND, UP]], sideways = (s) => mul(P(s * W, 0, 0), turn("Y", s * Math.PI / 2)), flip = (s, pts) => pts.map(([z, y]) => [-s * z, y]);
    for (const s of [-1, 1]) {
      const M = sideways(s), f = (pts) => flip(s, pts); kit.add("marble", extrude(new THREE.Shape(pathOf(f(side))), .06), mul(M.clone(), at(0, 0, -.06)));
      const sunk = [[LAND + .2, .22], [LEN - .75, .22], [LAND + .2, UP - .34]]; lattice(kit, "stone", f(sunk), mul(M.clone(), at(0, 0, .012)), { cell: .34, w: .024, d: .024 }); kit.add("gold", extrude(ring(f(grow(sunk, .035)), f(sunk)), .02), M);
      // The balustrade: rail and foot along the stair, lattice between.
      const slope = UP / (LEN - .12 - LAND), y = (z) => .3 + (LEN - .12 - z) * (UP - .3) / (LEN - .12 - LAND), bal = [[LAND, y(LAND) + .05], [LEN - .2, y(LEN - .2) + .05], [LEN - .2, y(LEN - .2) + .74], [LAND, y(LAND) + .74]];
      lattice(kit, "stone", f(bal), mul(M.clone(), at(0, 0, -.03)), { cell: .23, w: .02, d: .04 });
      for (const [k, w, m] of [[.03, .07, "marble"], [.77, .08, "marble"], [.822, .018, "gold"]]) { const a = [LAND, y(LAND) + k], b = [LEN - .16, y(LEN - .16) + k], [g, q] = lath(...f([a, b]), w, .1); kit.add(m, g, mul(M.clone(), at(0, 0, -.03), q)); }
      lattice(kit, "stone", f([[.1, UP + .06], [LAND - .1, UP + .06], [LAND - .1, UP + .8], [.1, UP + .8]]), mul(M.clone(), at(0, 0, -.03)), { cell: .23, w: .02, d: .04 }); kit.add("marble", box(.1, .08, LAND), P(s * (W - .03), UP + .82, LAND / 2));
      kit.add("marble", box(.08, UP, .08), P(s * (W - .03), UP / 2, .06)); kit.add("marble", box(.08, UP, .08), P(s * (W - .03), UP / 2, LAND - .04));
    }
    // The gate.
    const G = LEN - .02; { const s = new THREE.Shape(pathOf([[-W - .06, 0], [W + .06, 0], [W + .06, 3.05], [-W - .06, 3.05]])); s.holes.push(new THREE.Path(pathOf(opening(W - .14, 0, 1.95, .62)).reverse())); kit.add("marble", extrude(s, .14, .008), P(0, 0, G - .07)); }
    { const l = (g) => opening(W - .14 + g, 0, 1.95, .62 * (1 + g / (W - .14))); kit.add("gold", extrude(ring(l(.02), l(0)), .16), P(0, 0, G - .06)); const s = new THREE.Shape(pathOf([[-W + .04, 2.02], ...arch(W - .1, 1.98, .66).slice().reverse(), [W - .04, 2.02], [W - .04, 2.93], [-W + .04, 2.93]])); kit.add("borderFine", extrude(s, .006), P(0, 0, G + .078)); }
    kit.add("marble", box(2 * W + .26, .08, .26), P(0, 3.1, G)); kit.add("gold", box(2 * W + .28, .016, .28), P(0, 3.148, G));
    { const crest = new THREE.Shape(); crest.moveTo(-W, 0); crest.bezierCurveTo(-W * .95, .22, -W * .45, .16, -W * .3, .34); crest.bezierCurveTo(-W * .2, .46, -.08, .46, 0, .66); crest.bezierCurveTo(.08, .46, W * .2, .46, W * .3, .34); crest.bezierCurveTo(W * .45, .16, W * .95, .22, W, 0); crest.closePath(); kit.add("marble", extrude(crest, .06, .012), P(0, 3.16, G - .03)); kit.add("gold", new THREE.CylinderGeometry(.09, .09, .02, 32).rotateX(Math.PI / 2), P(0, 3.38, G + .05)); }
    // The pavilion.
    const B = UP + .84, E = 4.75; for (const x of [-1, 1]) for (const z of [.09, LAND - .09]) column(P(x * (W - .05), B, z), E - B - .55, .04);
    for (const [m, w] of [[P(0, 0, LAND - .12), W], [P(0, 0, .02), W], [mul(P(W - .09, 0, LAND / 2), turn("Y", Math.PI / 2)), LAND / 2], [mul(P(-W + .02, 0, LAND / 2), turn("Y", Math.PI / 2)), LAND / 2]]) { const s = new THREE.Shape(pathOf([[w, E - .55], [w, E], [-w, E], [-w, E - .55], ...arch(w - .09, E - .55, .42).slice().reverse()])); kit.add("marble", extrude(s, .07), m); }
    kit.add("marble", box(2 * W + .2, .08, LAND + .2), P(0, E + .04, LAND / 2)); kit.add("gold", box(2 * W + .22, .018, LAND + .22), P(0, E + .09, LAND / 2));
    const T = P(0, E + .1, LAND / 2); kit.add("marble", new THREE.CylinderGeometry(.46, .5, .3, 8, 1), mul(T.clone(), at(0, .15, 0)), { smooth: false }); kit.add("niche", new THREE.CylinderGeometry(.02, .5, 1.5, 8, 1), mul(T.clone(), at(0, 1.05, 0)), { smooth: false });
    kit.add("gold", lathe([[0, 0], [.05, 0], [.03, .08], [.075, .15], [.03, .22], [.05, .28], [.02, .33], [.015, .42], [0, .44]], 24), mul(T.clone(), at(0, 1.76, 0))); kit.add("gold", new THREE.TorusGeometry(.075, .015, 10, 32, TAU * .82), mul(T.clone(), at(0, 2.27, 0), turn("Z", Math.PI / 2 + TAU * .09)));
  }

  // The screen with the prayer times, hung on the wall over the mihrab. The app
  // lays its own live picture over it (HALL_SCREEN in facade.js).
  function screen() {
    const { out, y, w, h } = SCREEN, P = (a, b, c) => mul(wall.qibla.clone(), at(a, b, out + c)), slim = (x, d) => { const o = [w / 2 + x, h / 2 + x], s = new THREE.Shape(pathOf([[-o[0], -o[1]], [o[0], -o[1]], [o[0], o[1]], [-o[0], o[1]]])), q = [o[0] - d, o[1] - d]; s.holes.push(new THREE.Path(pathOf([[-q[0], -q[1]], [-q[0], q[1]], [q[0], q[1]], [q[0], -q[1]]]))); return s; };
    kit.add("black", box(w + .06, h + .06, .06), P(0, y, -.035)); kit.add("screen", new THREE.PlaneGeometry(w, h), P(0, y, -.004), { uv: "own" }); kit.add("gold", extrude(slim(.05, .025), .075), P(0, y, -.07));
    for (const s of [-1, 1]) { kit.add("steel", tube([s * w * .36, y + h / 2, out - .04], [s * w * .36, 8.55, out - .04], .01), wall.qibla.clone()); kit.add("gold", box(.12, .05, .05), P(s * w * .36, y + h / 2 + .06, -.04)); }
  }

  // Ring chandeliers: a wide and a narrow pierced hoop, tulips of frosted glass.
  // Only the two by the mihrab are in the picture (hall.js), the others hang
  // above it or behind the camera.
  function chandeliers() {
    const hoop = (C, r, y, h, n) => { for (const q of [0, h]) kit.add("gold", new THREE.TorusGeometry(r, .014, 10, 96).rotateX(Math.PI / 2), mul(C.clone(), at(0, y + q, 0))); const m = n * 2; for (let i = 0; i < m; i++) for (const s of [-1, 1]) { const a = TAU * i / m, b = a + s * TAU / n, seg = 5; for (let k = 0; k < seg; k++) { const f = (t) => [Math.cos(a + (b - a) * t) * r, y + h * t, Math.sin(a + (b - a) * t) * r], p = f(k / seg), q = f((k + 1) / seg); kit.add("gold", tube(p, q, .0055), C); } } };
    const tulip = (C, x, y, z) => { kit.add("gold", lathe([[0, .05], [.03, .05], [.036, 0], [.03, -.02], [0, -.02]], 16), mul(C.clone(), at(x, y, z))); const p = new V3(x, y - .085, z).applyMatrix4(C); globe(p.toArray(), .062, times(WARM, 30)); kit.add("lamp", new THREE.SphereGeometry(.062, 20, 14), at(...p.toArray())); };
    for (const [x, z, y] of [[5.4, -3.1, 4.1], [5.4, 3.1, 4.1], [-2.5, -4.6, 5.6], [-2.5, 4.6, 5.6], [-8, 0, 4.6]]) {
      const C = at(x, y, z), R = .82, r = .46; hoop(C, R, 0, .16, 28); hoop(C, r, .34, .12, 18);
      for (let i = 0; i < 12; i++) { const a = TAU * i / 12; tulip(C, Math.cos(a) * R, -.03, Math.sin(a) * R); } for (let i = 0; i < 6; i++) { const a = TAU * (i + .5) / 6; tulip(C, Math.cos(a) * r, .3, Math.sin(a) * r); }
      for (let i = 0; i < 6; i++) { const a = TAU * i / 6, p = [Math.cos(a) * R, .16, Math.sin(a) * R], q = [Math.cos(a) * r, .34, Math.sin(a) * r], e = [Math.cos(a) * .05, 1.35, Math.sin(a) * .05]; kit.add("gold", tube(p, q, .006), C); kit.add("gold", tube([Math.cos(a) * r, .46, Math.sin(a) * r], e, .005), C); }
      kit.add("gold", lathe([[0, 0], [.05, .02], [.085, .1], [.05, .18], [.02, .22], [.012, .3], [0, .3]], 24), mul(C.clone(), at(0, 1.28, 0))); kit.add("gold", tube([0, 1.5, 0], [0, 9.2 - y, 0], .009), C);
    }
  }
}

const tube = (a, b, r) => { const p = new V3(...a), q = new V3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), 6, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize())); const m = p.add(q).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
const grow = (pts, k) => { const n = pts.length, c = pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]); return pts.map(([x, y]) => { const d = Math.hypot(x - c[0], y - c[1]); return [x + (x - c[0]) / d * k * 1.6, y + (y - c[1]) / d * k * 1.6]; }); };
// Normals shared by corners in the same place, unless they meet at an edge.
function mergeNormals(g) { const p = g.attributes.position, face = [], at = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map(x => Math.round(x * 2e4)).join(); const a = new V3(), b = new V3(), c = new V3(); for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const n = b.clone().cross(c); face.push(n); for (let k = i; k < i + 3; k++) { const q = key(k); if (!at.has(q)) at.set(q, []); at.get(q).push(n); } } const out = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const own = face[Math.floor(i / 3)].clone().normalize(), s = new V3(); for (const n of at.get(key(i))) if (n.lengthSq() > 0 && own.dot(n.clone().normalize()) > .55) s.add(n); if (s.lengthSq() === 0) s.copy(own); s.normalize().toArray(out, i * 3); } g.setAttribute("normal", new THREE.BufferAttribute(out, 3)); return g; }

function finish(kit, map, portals, lights) {
  const M = {
    plaster: { colour: [.83, .82, .79], rough: .75, coat: .5 }, stone: { colour: [.86, .85, .82], rough: .45, coat: .8 },
    marble: { colour: [.92, .92, .92], map: map.marble, size: [1.8, 1.8], rough: .16 }, carved: { colour: [.86, .855, .835], map: map.strapwork, size: [.3, .3], rough: .4, bump: .035 },
    border: { colour: [.95, .95, .95], map: map.border, size: [.28, .28], rough: .14, bump: .006 }, borderFine: { colour: [.95, .95, .95], map: map.border, size: [.22, .22], rough: .14, bump: .006 },
    field: { colour: [.96, .96, .96], map: map.field, size: [.62, .62], rough: .13, bump: .008 }, niche: { colour: [1, 1, 1], map: map.niche, size: [.5, .5], rough: .13, bump: .008 },
    verse: { colour: [1, 1, 1], map: map.verse, rough: .25, bump: .01 }, allah: { colour: [1, 1, 1], map: map.allah, rough: .25, bump: .01 }, muhammad: { colour: [1, 1, 1], map: map.muhammad, rough: .25, bump: .01 },
    carpet: { colour: [.95, .95, .95], map: map.carpet, size: [1.2, 1.2], rough: 1, coat: 0, bump: .004 }, carpetPlain: { colour: [.055, .26, .33], rough: 1, coat: 0 },
    gold: { colour: [.93, .66, .30], rough: .27, metal: true }, bronze: { colour: [.07, .06, .05], rough: .4 }, steel: { colour: [.5, .5, .5], rough: .3, metal: true }, black: { colour: [.012, .012, .013], rough: .2 },
    walnut: { colour: [1, 1, 1], map: map.walnut, size: [1, 1], rough: .35 }, wax: { colour: [.9, .87, .78], rough: .4 },
    lamp: { colour: [0, 0, 0], emit: [30, 22.2, 13.8], lamp: true }, screen: { colour: [.02, .02, .02], map: map.screen, emit: [.7, .7, .7], rough: .08 },
  };
  const keys = Object.keys(M), n = kit.parts.reduce((s, [, g]) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), normal = new Float32Array(n * 3), uv = new Float32Array(n * 2), material = new Uint8Array(n / 3); let k = 0;
  for (const [m, g] of kit.parts) { const c = g.attributes.position.count, i = keys.indexOf(m); if (i < 0) throw new Error("Material " + m); pos.set(g.attributes.position.array, k * 3); normal.set(g.attributes.normal.array, k * 3); uv.set(g.attributes.uv.array, k * 2); material.fill(i, k / 3, (k + c) / 3); k += c; }
  return { pos, normal, uv, material, materials: Object.values(M), portals, lights };
}
