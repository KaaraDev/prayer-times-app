import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ANNEX, ENTRY_DOOR, ENTRY_MID, GROUNDS, HALL, HALL_DOOR, LOBBY, MINARET, NICHE, endWallTop, frontWindows, minaretPosition, roofHeight, sideWallTop, sideWindows, transoms } from "./mosqueModelPlan.js";

// The buildings of the new mosque as geometry: the prayer hall inside and out,
// the entrance building with its canopy and ablution taps, the minaret, and the
// community building. Dimensions come from lib/mosqueModelPlan.js; the surfaces
// from lib/mosqueModelPaint.js. Everything is collected per material and merged,
// so the whole mosque draws in a few dozen calls.
//
// Frames: the mosque is built in its own frame (+x to the emblem front, +z to
// the minaret side, y up from the ground outside) and placed by the viewer. Walls are
// built flat in "wall coordinates" — s along the wall, y up, e outwards with the
// outer face at e = 0 — and turned into place by the wall's matrix.

// Geometry collected per material key, merged at the end. UVs are in metres;
// each material's texture repeat turns metres into tiles.
export class Kit {
  constructor() { this.parts = new Map(); }
  add(key, geometry, matrix) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    if (matrix) g.applyMatrix4(matrix);
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    // A degenerate triangle (a zero-length edge of an arch or lathe) gives a
    // NaN normal; see safeNormals in lib/mosqueModelViewer.js for why that matters.
    const n = g.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) if (!(Math.abs(n[i]) + Math.abs(n[i + 1]) + Math.abs(n[i + 2]) > 1e-6)) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
    g.clearGroups();
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    return this;
  }
  meshes(materials, { cast = true, receive = true, name = "" } = {}) {
    const group = new THREE.Group(); group.name = name;
    for (const [key, list] of this.parts) {
      const material = materials[key];
      if (!material) throw new Error(`No material for ${key}`);
      const geometry = mergeGeometries(list, false);
      list.forEach(g => g.dispose());
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = key;
      mesh.castShadow = cast && !material.transparent;
      mesh.receiveShadow = receive;
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}

const m4 = () => new THREE.Matrix4();
const at = (x, y, z) => m4().makeTranslation(x, y, z);
const rotY = a => m4().makeRotationY(a);
const rotZ = a => m4().makeRotationZ(a);
const rotX = a => m4().makeRotationX(a);
const compose = (...ms) => ms.reduce((acc, m) => acc.multiply(m), m4());

// A box with UVs in metres on every face.
export function box(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let face = 0; face < 6; face++) for (let k = 0; k < 4; k++) {
    const i = face * 4 + k;
    uv.setXY(i, uv.getX(i) * spans[face][0], uv.getY(i) * spans[face][1]);
  }
  return g;
}

export const cylinder = (rt, rb, h, seg = 24, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);

// Wall frames: (s, y, e) → mosque frame, for the four walls of the prayer hall.
const L = HALL.length / 2, W = HALL.width / 2, T = 0.42;
export const WALL_THICKNESS = T;
export const WALLS = {
  west: m4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)).setPosition(0, 0, W),
  east: m4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1)).setPosition(0, 0, -W),
  front: m4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(L, 0, 0),
  back: m4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)).setPosition(-L, 0, 0)
};

function rectPath(x0, y0, x1, y1) {
  const p = new THREE.Path();
  p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.closePath();
  return p;
}

// The niche's outline: straight sides, an elliptical arch on top.
function nicheOutline(half, bottom, spring, rise, steps = 24) {
  const pts = [new THREE.Vector2(-half, bottom), new THREE.Vector2(half, bottom)];
  for (let i = 0; i <= steps; i++) { const a = (i / steps) * Math.PI; pts.push(new THREE.Vector2(half * Math.cos(a), spring + rise * Math.sin(a))); }
  return pts;
}

// A pointed arch over a span, from the left springing point over the apex to
// the right one: two circular arcs struck from the springing line, the classic
// two-centred arch. (A rise no greater than the half-span gives a round arch.)
export function pointedArch(half, spring, rise, steps = 12) {
  const pts = [];
  if (rise <= half) {
    for (let i = 0; i <= steps * 2; i++) { const a = Math.PI - (i / (steps * 2)) * Math.PI; pts.push(new THREE.Vector2(half * Math.cos(a), spring + rise * Math.sin(a))); }
    return pts;
  }
  const cx = (rise * rise - half * half) / (2 * half), R = cx + half, apex = Math.acos(-cx / R);
  for (let i = 0; i <= steps; i++) { const a = Math.PI - ((Math.PI - apex) * i) / steps; pts.push(new THREE.Vector2(cx + R * Math.cos(a), spring + R * Math.sin(a))); }
  for (let i = steps - 1; i >= 0; i--) { const p = pts[i]; pts.push(new THREE.Vector2(-p.x, p.y)); }
  return pts;
}

// A crescent opening upwards, radius R, in the xy plane.
function crescentShape(R) {
  const r = 0.8 * R, d = 0.38 * R, yi = (R * R - r * r + d * d) / (2 * d), xi = Math.sqrt(R * R - yi * yi);
  const shape = new THREE.Shape(), outerFrom = Math.atan2(yi, xi), innerFrom = Math.atan2(yi - d, -xi), innerTo = Math.atan2(yi - d, xi) + Math.PI * 2;
  shape.moveTo(xi, yi);
  for (let i = 1; i <= 40; i++) { const a = outerFrom - (i / 40) * (Math.PI + 2 * outerFrom); shape.lineTo(R * Math.cos(a), R * Math.sin(a)); }
  for (let i = 1; i <= 40; i++) { const a = innerFrom + (i / 40) * (innerTo - innerFrom); shape.lineTo(r * Math.cos(a), d + r * Math.sin(a)); }
  shape.closePath();
  return shape;
}

// One wall of the prayer hall: extruded stone with window holes, a plaster
// lining inside, and each window's frame, transoms and glass. `openings` are
// doorways through it, plain holes like the windows' without frame or glass.
function hallWall(kit, name, span, top, windows, { niche = false, openings = [] } = {}) {
  // Along the bottom, then back over the arc, so the outline runs counter-clockwise.
  const ccw = [new THREE.Vector2(-span, 0), new THREE.Vector2(span, 0)];
  for (let i = 0; i <= 48; i++) { const s = span - (2 * span * i) / 48; ccw.push(new THREE.Vector2(s, top(s))); }
  const shape = new THREE.Shape(ccw), lining = new THREE.Shape(ccw);
  for (const w of windows) {
    shape.holes.push(rectPath(w.at - w.width / 2, w.sill, w.at + w.width / 2, w.head));
    lining.holes.push(rectPath(w.at - w.width / 2, w.sill, w.at + w.width / 2, w.head));
  }
  for (const o of openings) {
    shape.holes.push(rectPath(o.at - o.width / 2, o.sill, o.at + o.width / 2, o.head));
    // The lining is turned about y (below), so its hole lies mirrored.
    lining.holes.push(rectPath(-o.at - o.width / 2, o.sill, -o.at + o.width / 2, o.head));
  }
  if (niche) {
    const hole = new THREE.Path(nicheOutline(NICHE.width / 2, 0.35, NICHE.spring, NICHE.rise));
    shape.holes.push(hole);
  }
  const matrix = WALLS[name];
  const wall = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 1 });
  kit.add("stone", wall, compose(matrix, at(0, 0, -T)));
  // The lining faces inwards; turning it about y mirrors it, which the
  // symmetrical walls do not notice.
  kit.add("plaster", new THREE.ShapeGeometry(lining), compose(matrix, at(0, 0, -T - 0.012), rotY(Math.PI)));

  for (const w of windows) {
    const x0 = w.at - w.width / 2, x1 = w.at + w.width / 2, h = w.head - w.sill, mid = (w.sill + w.head) / 2, f = 0.06, depth = -0.11;
    kit.add("frame", box(f, h, 0.12), compose(matrix, at(x0 + f / 2, mid, depth)));
    kit.add("frame", box(f, h, 0.12), compose(matrix, at(x1 - f / 2, mid, depth)));
    kit.add("frame", box(w.width, f, 0.12), compose(matrix, at(w.at, w.sill + f / 2, depth)));
    kit.add("frame", box(w.width, f, 0.12), compose(matrix, at(w.at, w.head - f / 2, depth)));
    for (const y of transoms(w)) kit.add("frame", box(w.width, 0.045, 0.1), compose(matrix, at(w.at, y, depth)));
    // Each window mirrors its own slice of the scene: a third of the glazing's
    // width, from a place along it that differs window to window.
    const pane = new THREE.PlaneGeometry(w.width - f, h - f), puv = pane.attributes.uv, slice = (Math.sin(w.at * 12.9898 + name.length * 78.233) * 0.5 + 0.5) * 0.66;
    for (let i = 0; i < puv.count; i++) puv.setX(i, slice + puv.getX(i) * 0.34);
    kit.add("glass", pane, compose(matrix, at(w.at, mid, depth - 0.02)));
    // Stone sill outside, proud of the wall.
    kit.add("trim", box(w.width + 0.16, 0.08, 0.14), compose(matrix, at(w.at, w.sill - 0.04, 0.05)));
    // (Its surround inside, the sill and the lunette over it, belong to the
    // hall's furnishing: lib/mosqueModelInterior.js.)
  }
}

// The grey band that runs along the top of all four walls, following the arcs.
function fascia(kit, { entrance = false } = {}) {
  const band = HALL.fascia, out = 0.28, inside = 0.7;
  const edge = (matrix, span, top) => {
    // A continuous swept outline, rather than overlapping short boxes: the
    // film's perimeter has an uninterrupted grey face and a fine lower lip.
    const strip = (key, bottom, height, depth, offset) => {
      const points = [], steps = 72;
      for (let i = 0; i <= steps; i++) { const s = -span + 2 * span * i / steps; points.push(new THREE.Vector2(s, top(s) + bottom)); }
      for (let i = steps; i >= 0; i--) { const s = -span + 2 * span * i / steps; points.push(new THREE.Vector2(s, top(s) + bottom + height)); }
      kit.add(key, new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth, bevelEnabled: false, steps: 1 }), compose(matrix, at(0, 0, offset)));
    };
    strip("fascia", -band * 0.82, band, out + inside, -inside);
    strip("trim", -band * 0.82 - 0.055, 0.065, 0.12, out - 0.045);
  };
  edge(WALLS.west, L + out, sideWallTop);
  edge(WALLS.east, L + out, sideWallTop);
  edge(WALLS.front, W + out, endWallTop);
  edge(WALLS.back, W + out, endWallTop);
  for (const [x, z] of [[L, W], [L, -W], [-L, W], [-L, -W]]) kit.add("fascia", box(out * 2 + 0.2, band + 0.04, out * 2 + 0.2), at(x, HALL.eaves + band * 0.18, z));
  // Corner pilasters and the plinth: the grey frame the façades sit in.
  for (const name of Object.keys(WALLS)) {
    const long = name === "west" || name === "east", span = long ? L : W;
    for (const side of [-1, 1]) kit.add("fascia", box(0.62, HALL.eaves, 0.16), compose(WALLS[name], at(side * (span - 0.31 + (long ? 0 : 0.2)), HALL.eaves / 2, 0.08)));
    // (Behind the entrance building it is never seen, and with the way in
    // open it would lie across the hall door's threshold.)
    if (!(entrance && name === "back")) kit.add("plinthStone", box(span * 2 + 0.3, 0.42, 0.12), compose(WALLS[name], at(0, 0.21, 0.06)));
  }
}

// The cushion roof as a grid over the hall, with arc-length UVs so the diamond
// shingles keep their size over the curve, and the ceiling beneath it.
function roof(kit) {
  const nu = 64, nv = 48, pos = [], uv = [], ceilPos = [], ceilUv = [], index = [], ceilIndex = [];
  const along = Array.from({ length: nv + 1 }, () => 0);
  for (let j = 0; j <= nv; j++) {
    const v = -1 + (2 * j) / nv;
    let distance = 0, prev = null;
    for (let i = 0; i <= nu; i++) {
      const u = -1 + (2 * i) / nu, x = u * L, z = v * W, y = roofHeight(u, v) + 0.1;
      if (prev) distance += Math.hypot(x - prev[0], y - prev[1]);
      prev = [x, y];
      pos.push(x, y, z); uv.push(distance, 0);
      ceilPos.push(x * 0.985, roofHeight(u, v) - 0.3, z * 0.98); ceilUv.push((u + 1) / 2, (1 - v) / 2);
    }
    along[j] = distance;
  }
  for (let i = 0; i <= nu; i++) {
    let distance = 0;
    for (let j = 1; j <= nv; j++) {
      const a = ((j - 1) * (nu + 1) + i) * 3, b = (j * (nu + 1) + i) * 3;
      distance += Math.hypot(pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]);
      uv[(j * (nu + 1) + i) * 2 + 1] = distance;
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
    ceilIndex.push(a, b, c, b, d, c);
  }
  const make = (p, t, idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  kit.roof.add("roof", make(pos, uv, index));
  kit.roof.add("ceiling", make(ceilPos, ceilUv, ceilIndex));
}

// A gold finial: stacked spheres and a crescent, `height` metres tall.
// `frame` optionally places the whole finial (then x, y, z are within it).
export function finial(kit, x, y, z, height, facing = 0, frame = m4()) {
  const k = height / 1.8, F = (...ms) => compose(frame, ...ms);
  kit.add("gold", cylinder(0.1 * k, 0.16 * k, 0.3 * k, 16), F(at(x, y + 0.15 * k, z)));
  kit.add("gold", new THREE.SphereGeometry(0.2 * k, 20, 14), F(at(x, y + 0.48 * k, z)));
  kit.add("gold", cylinder(0.05 * k, 0.07 * k, 0.2 * k, 12), F(at(x, y + 0.75 * k, z)));
  kit.add("gold", new THREE.SphereGeometry(0.13 * k, 18, 12), F(at(x, y + 0.92 * k, z)));
  kit.add("gold", cylinder(0.035 * k, 0.035 * k, 0.3 * k, 8), F(at(x, y + 1.12 * k, z)));
  kit.add("gold", new THREE.ExtrudeGeometry(crescentShape(0.34 * k), { depth: 0.07 * k, bevelEnabled: true, bevelSize: 0.012 * k, bevelThickness: 0.012 * k, bevelSegments: 2 }), F(at(x, y + 1.42 * k, z), rotY(facing), at(0, 0, -0.035 * k)));
}

function emblemFront(kit) {
  const m = WALLS.front, half = NICHE.width / 2, d = NICHE.depth;
  const back = new THREE.Shape(nicheOutline(half, 0.35, NICHE.spring, NICHE.rise));
  kit.add("stone", new THREE.ExtrudeGeometry(back, { depth: 0.12, bevelEnabled: false }), compose(m, at(0, 0, -d - 0.12)));
  // Reveal of the niche: its sides and arch soffit, recessed.
  const soffit = nicheOutline(half, 0.35, NICHE.spring, NICHE.rise, 32).slice(2);
  for (let i = 0; i < soffit.length - 1; i++) {
    const a = soffit[i], b = soffit[i + 1], len = a.distanceTo(b) + 0.01;
    kit.add("stone", box(len, 0.02, d), compose(m, at((a.x + b.x) / 2, (a.y + b.y) / 2, -d / 2), rotZ(Math.atan2(b.y - a.y, b.x - a.x))));
  }
  for (const side of [-1, 1]) kit.add("stone", box(0.02, NICHE.spring - 0.35, d), compose(m, at(side * half, (NICHE.spring + 0.35) / 2, -d / 2)));
  // The raised frame around it.
  // A U around the opening: up the inside, over the inner arch, down, then
  // back over the outer arch.
  const outerHalf = half + NICHE.frame, frame = new THREE.Shape();
  frame.moveTo(-outerHalf, 0.35);
  frame.lineTo(-half, 0.35);
  for (let i = 0; i <= 24; i++) { const a = Math.PI - (i / 24) * Math.PI; frame.lineTo(half * Math.cos(a), NICHE.spring + NICHE.rise * Math.sin(a)); }
  frame.lineTo(half, 0.35);
  frame.lineTo(outerHalf, 0.35);
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; frame.lineTo(outerHalf * Math.cos(a), NICHE.spring + (NICHE.rise + NICHE.frame) * Math.sin(a)); }
  frame.closePath();
  kit.add("fascia", new THREE.ExtrudeGeometry(frame, { depth: 0.18, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2 }), m);
  // The drip moulding over the arch (~0:41): a thin band proud of the frame,
  // following its outer arch and turning out sideways at the springing.
  const band = 0.13, hood = new THREE.Shape(), rise = NICHE.rise + NICHE.frame;
  hood.moveTo(outerHalf + band, NICHE.spring);
  for (let i = 1; i <= 32; i++) { const a = (i / 32) * Math.PI; hood.lineTo((outerHalf + band) * Math.cos(a), NICHE.spring + (rise + band) * Math.sin(a)); }
  for (let i = 32; i >= 0; i--) { const a = (i / 32) * Math.PI; hood.lineTo(outerHalf * Math.cos(a), NICHE.spring + rise * Math.sin(a)); }
  hood.closePath();
  const drip = { depth: 0.3, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 };
  kit.add("fascia", new THREE.ExtrudeGeometry(hood, drip), m);
  for (const side of [-1, 1]) kit.add("fascia", box(0.34, band, 0.3), compose(m, at(side * (outerHalf + 0.12), NICHE.spring + band / 2, 0.15)));
  kit.add("emblem", new THREE.PlaneGeometry(2.05, 4.1), compose(m, at(0, 4.25, -d + 0.025)));
}

function backGable(kit) {
  // The Basmala band on the gable above the entrance building, in green.
  kit.add("basmala", new THREE.PlaneGeometry(8.8, 1.55), compose(WALLS.back, at(0, ANNEX.height + 1.1, 0.03)));
}

// The entrance building against the hall's back wall, with the stair core,
// the canopy, the letters و and ا, the windows and the ablution taps.
function annex(kit, { entrance = false } = {}) {
  const a0 = -L - ANNEX.depth, a1 = -L, z0 = ANNEX.offset - ANNEX.width / 2, z1 = ANNEX.offset + ANNEX.width / 2, H = ANNEX.height;
  const core0 = z1 - ANNEX.core.width;
  const block = (x0, x1, zA, zB, y0, y1) => kit.add("stone", box(x1 - x0, y1 - y0, zB - zA), at((x0 + x1) / 2, (y0 + y1) / 2, (zA + zB) / 2));
  if (!entrance) block(a0, a1, z0, core0, 0, H);
  else {
    // Hollow where the lobby is (LOBBY): the block either side of it and
    // above it, and its front wall round the doorway.
    const { z0: l0, z1: l1, ceiling, wall } = LOBBY, d0 = ENTRY_DOOR.z - ENTRY_DOOR.width / 2, d1 = ENTRY_DOOR.z + ENTRY_DOOR.width / 2, head = ENTRY_DOOR.height + 0.05;
    block(a0, a1, z0, l0, 0, H);
    block(a0, a1, l1, core0, 0, H);
    block(a0, a1, l0, l1, ceiling, H);
    block(a0, a0 + wall, l0, d0, 0, ceiling);
    block(a0, a0 + wall, d1, l1, 0, ceiling);
    block(a0, a0 + wall, d0, d1, head, ceiling);
  }
  kit.add("stone", box(ANNEX.depth + 0.3, ANNEX.core.height, ANNEX.core.width), at((a0 + a1) / 2 - 0.15, ANNEX.core.height / 2, (core0 + z1) / 2));
  // Parapets and caps.
  const cap = (x0, x1, zA, zB, y) => {
    kit.add("fascia", box(x1 - x0 + 0.1, 0.3, 0.3), at((x0 + x1) / 2, y, zA));
    kit.add("fascia", box(x1 - x0 + 0.1, 0.3, 0.3), at((x0 + x1) / 2, y, zB));
    kit.add("fascia", box(0.3, 0.3, zB - zA), at(x0, y, (zA + zB) / 2));
  };
  cap(a0, a1, z0 + 0.15, core0, H + 0.15);
  cap(a0 - 0.3, a1, core0, z1 - 0.15, ANNEX.core.height + 0.15);
  kit.add("fascia", box(0.3, 0.3, core0 - z0), at(a1 - 0.15, H + 0.15, (z0 + core0) / 2));
  // Its roof is light, as the film shows it from the air (~1:12).
  kit.add("annexRoof", box(ANNEX.depth - 0.4, 0.05, core0 - z0 - 0.4), at((a0 + a1) / 2, H + 0.03, (z0 + core0) / 2));

  const win = (matrix, s, y0, y1, w, key = "warmGlass") => {
    const h = y1 - y0, f = 0.07;
    kit.add(key, new THREE.PlaneGeometry(w, h), compose(matrix, at(s, (y0 + y1) / 2, 0.005)));
    kit.add("frame", box(w + 0.1, f, 0.1), compose(matrix, at(s, y0, 0.04)));
    kit.add("frame", box(w + 0.1, f, 0.1), compose(matrix, at(s, y1, 0.04)));
    kit.add("frame", box(f, h, 0.1), compose(matrix, at(s - w / 2, (y0 + y1) / 2, 0.04)));
    kit.add("frame", box(f, h, 0.1), compose(matrix, at(s + w / 2, (y0 + y1) / 2, 0.04)));
  };
  // The end wall, facing the culture building across the forecourt (s runs
  // along +z), as in the film (~0:52, ~1:20), measured from two views either
  // side of it and heights taken from the ground: the raised letter و at the
  // left, five narrow windows with one transom just over the canopy and its
  // two pairs of glass doors, all centred on the wall, the tall letter ا at the
  // right, then the stair core.
  const F = compose(at(a0, 0, 0), rotY(-Math.PI / 2), at(0, 0, 0.001));
  // The prominent rectangular grey surround visible in stills 05 and 10.
  for (const z of [z0 + 0.18, core0 - 0.18]) kit.add("fascia", box(0.36, H, 0.22), compose(F, at(z, H / 2, 0.11)));
  kit.add("fascia", box(core0 - z0, 0.4, 0.26), compose(F, at((core0 + z0) / 2, H - 0.2, 0.13)));
  kit.add("trim", box(core0 - z0 - 0.72, 0.075, 0.06), compose(F, at((core0 + z0) / 2, H - 0.45, 0.035)));
  // Positions across the wall as a share of its width inside the surround.
  const inner0 = z0 + 0.36, across = f => inner0 + f * (core0 - 0.36 - inner0);
  const mid = ENTRY_MID;
  for (let i = 0; i < 5; i++) {
    const z = mid + (i - 2) * 1.25;
    win(F, z, 3.5, 6.45, 0.66, "annexGlass");
    kit.add("frame", box(0.66, 0.06, 0.08), compose(F, at(z, 4.75, 0.04)));
  }
  for (const side of [-1, 1]) {
    const centre = mid + side * 1.9, w = 2.1, h = 2.05, z0d = centre - w / 2, z1d = centre + w / 2;
    // The way in (ENTRY_DOOR) is an automatic door: its two leaves are drawn
    // by whoever opens it, and it has neither middle post nor handles.
    const walkable = entrance && Math.abs(centre - ENTRY_DOOR.z) < 0.01;
    if (!walkable) kit.add("doorGlass", new THREE.PlaneGeometry(w, h), compose(F, at(centre, h / 2, 0.006)));
    for (const s of walkable ? [z0d, z1d] : [z0d, centre, z1d]) kit.add("frame", box(0.08, h + 0.05, 0.1), compose(F, at(s, (h + 0.05) / 2, 0.04)));
    kit.add("frame", box(w, 0.1, 0.1), compose(F, at(centre, h + 0.05, 0.04)));
    if (!walkable) for (const s of [centre - 0.12, centre + 0.12]) kit.add("steel", box(0.03, 1.1, 0.05), compose(F, at(s, 1.1, 0.1)));
  }
  // The letters at their size in the film: و about 2.15 m tall between 2.7 m
  // and 4.85 m, ا a stroke 0.38 m wide from 1 m to 5.5 m; both are drawn in
  // data/mosqueExteriorOrnaments.js.
  kit.add("waw", new THREE.PlaneGeometry(2.02, 2.23), compose(F, at(across(0.137), 3.78, 0.01)));
  kit.add("alif", new THREE.PlaneGeometry(0.532, 4.48), compose(F, at(across(0.92) + 0.076, 3.25, 0.01)));

  // The stair core's slot windows; the one on its end face in three panes.
  const coreFace = compose(at(a0 - 0.3, 0, 0), rotY(-Math.PI / 2));
  win(coreFace, (core0 + z1) / 2, 2.3, 7.2, 0.65, "annexGlass");
  for (const y of [3.93, 5.57]) kit.add("frame", box(0.65, 0.06, 0.08), compose(coreFace, at((core0 + z1) / 2, y, 0.04)));
  // Beside the minaret: a tall window at the ground, a smaller one above it.
  for (const [y0, y1] of [[0.2, 3.65], [5.7, 7.6]]) win(at(a0 + 1.75, 0, z1), 0, y0, y1, 1.25, "annexGlass");

  // The canopy: a flat slab on two slim columns, the congregation's name on its edge.
  const c = GROUNDS.canopy, cx0 = a0 - c.depth, czm = (c.from + c.to) / 2, cw = c.to - c.from;
  kit.add("stone", box(c.depth + 0.2, 0.6, cw), at(a0 - c.depth / 2 + 0.1, c.height + 0.3, czm));
  kit.add("fascia", box(c.depth + 0.25, 0.08, cw + 0.05), at(a0 - c.depth / 2 + 0.1, c.height + 0.64, czm));
  kit.add("entranceSign", new THREE.PlaneGeometry(cw - 0.4, 0.4), compose(at(cx0 - 0.005, c.height + 0.3, czm), rotY(-Math.PI / 2)));
  for (const z of [c.from + 0.3, c.to - 0.3]) kit.add("stone", box(0.24, c.height, 0.24), at(cx0 + 0.35, c.height / 2, z));
  for (let i = 0; i < 3; i++) for (const z of [c.from + 1.6, czm, c.to - 1.6]) kit.add("downlight", new THREE.CircleGeometry(0.09, 16), compose(at(a0 - 0.8 - i * 1.1, c.height - 0.005, z), rotX(Math.PI / 2)));
  // Porcelain tiles under the canopy, a centimetre proud of the paving round them.
  kit.add("tiles", box(c.depth + 1.4, 0.06, cw + 1.2), at(a0 - (c.depth + 1.4) / 2, 0.14, czm));

  // Ablution: taps on a granite panel along the north-east side (s runs along -x).
  const ab = GROUNDS.ablution, side = compose(at(0, 0, z0), rotY(Math.PI)), x0 = (a0 + a1) / 2;
  kit.add("granite", box(ab.count * ab.pitch + 0.6, 2.2, 0.06), compose(side, at(-x0, 1.1, 0.03)));
  kit.add("granite", box(ab.count * ab.pitch + 0.6, 0.18, 0.42), compose(side, at(-x0, 0.09, 0.21)));
  kit.add("shadow", box(ab.count * ab.pitch + 0.4, 0.02, 0.22), compose(side, at(-x0, 0.185, 0.22)));
  for (let i = 0; i < ab.count; i++) {
    const s = -x0 + (i - (ab.count - 1) / 2) * ab.pitch;
    kit.add("brass", cylinder(0.035, 0.035, 0.16, 10), compose(side, at(s, ab.height, 0.1), rotX(Math.PI / 2)));
    kit.add("brass", cylinder(0.02, 0.025, 0.12, 10), compose(side, at(s, ab.height - 0.06, 0.17)));
    kit.add("brass", cylinder(0.05, 0.05, 0.05, 12), compose(side, at(s, ab.height + 0.08, 0.1)));
    kit.add("timber", cylinder(0.19, 0.19, 0.06, 20), compose(side, at(s, 0.46, 0.75)));
    kit.add("steel", cylinder(0.03, 0.05, 0.43, 8), compose(side, at(s, 0.215, 0.75)));
  }
  for (const s of [-x0 - 2.2, -x0, -x0 + 2.2]) win(side, s, 4.0, 6.3, 0.7, "annexGlass");
}

function minaret(kit) {
  const [mx, mz] = minaretPosition(), M = MINARET, r = M.radius;
  const foot = M.foot, lathe = (key, profile, seg = 64) => kit.add(key, new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a, b)), seg), at(mx, 0, mz));
  // A plain round shaft on a slightly wider foot with a sloping top.
  lathe("white", [[foot.radius, 0], [foot.radius, foot.height]]);
  lathe("white", [[foot.radius, foot.height], [r, foot.height + 0.16]]);
  lathe("white", [[r, foot.height + 0.16], [r, M.shaft]]);
  const [b0, b1] = M.balcony;
  // Two gold rings with rounded undersides and a narrow neck, the upper wider.
  lathe("gold", [[r, b0], [1.0, b0 + 0.1], [1.13, b0 + 0.24], [1.18, b0 + 0.4], [1.18, b0 + 0.56], [1.13, b0 + 0.62], [0.9, b0 + 0.66], [0.88, b0 + 0.8], [1.08, b0 + 0.9], [1.24, b0 + 1.04], [1.32, b0 + 1.2], [1.33, b1 - 0.08], [1.29, b1], [r - 0.1, b1]], 96);
  const [l0, l1] = M.lattice;
  kit.add("minaretGlass", cylinder(r - 0.03, r - 0.03, l1 - l0, 64), at(mx, (l0 + l1) / 2, mz));
  // Raised gold diamond ribs catch the light and cast their own shadows.
  // Ten strands each way give the tall, narrow diamonds of the design.
  for (const direction of [-1, 1]) for (let strand = 0; strand < 10; strand++) {
    const points = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, a = strand * Math.PI / 5 + direction * t * Math.PI * 0.8;
      points.push(new THREE.Vector3(Math.cos(a) * r, l0 + t * (l1 - l0), Math.sin(a) * r));
    }
    kit.add("gold", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.025, 5, false), at(mx, 0, mz));
  }
  kit.add("gold", cylinder(r + 0.03, r + 0.03, 0.1, 64), at(mx, l1 - 0.03, mz));
  const [s0, s1] = M.spire;
  lathe("white", [[0, s0], [r + 0.02, s0]]);
  lathe("white", [[r + 0.02, s0], [0.045, s1]]);
  // The crescent stands straight on the tip.
  const c = (M.crescent - s1 + 0.1) / 2;
  kit.add("crescent", new THREE.ExtrudeGeometry(crescentShape(c), { depth: 0.08, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 2 }), compose(at(mx, M.crescent - c, mz), rotY(-Math.PI / 4), rotZ(-0.9), at(0, 0, -0.04)));
}

// The whole mosque in its own frame. Returns the kits' meshes as groups:
// `outside` (walls, roof, minaret…), `roof` (roof and ceiling, which the viewer
// can lift off), and a list of the lights the night needs, in mosque metres.
// `entrance: true` opens the way in (ENTRY_DOOR, LOBBY, HALL_DOOR in
// lib/mosqueModelPlan.js) for a visitor to walk through.
export function buildMosque(materials, { entrance = false } = {}) {
  const kit = new Kit();
  kit.roof = new Kit();
  hallWall(kit, "west", L, sideWallTop, sideWindows());
  hallWall(kit, "east", L, sideWallTop, sideWindows());
  hallWall(kit, "front", W - T, endWallTop, frontWindows(), { niche: true });
  hallWall(kit, "back", W - T, endWallTop, [], { openings: entrance ? [{ at: HALL_DOOR.z, width: HALL_DOOR.width, sill: 0.05, head: HALL.plinth + HALL_DOOR.height }] : [] });
  fascia(kit, { entrance });
  roof(kit);
  emblemFront(kit);
  backGable(kit);
  annex(kit, { entrance });
  minaret(kit);
  finial(kit.roof, 0, roofHeight(0, 0) + 0.05, 0, 1.9, Math.PI / 2);
  const [mx, mz] = minaretPosition();
  return {
    outside: kit.meshes(materials, { name: "Mosque" }),
    roof: kit.roof.meshes(materials, { name: "Roof" }),
    anchors: {
      minaret: [mx, MINARET.lattice[0], mz],
      minaretTop: [mx, MINARET.crescent, mz],
      canopy: [-L - ANNEX.depth - GROUNDS.canopy.depth / 2, GROUNDS.canopy.height - 0.4, (GROUNDS.canopy.from + GROUNDS.canopy.to) / 2],
      chandelier: [0, HALL.plinth + 4.4, 0],
      front: [L, 4, 0],
      roofTop: [0, roofHeight(0, 0), 0]
    }
  };
}
