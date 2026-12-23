import * as THREE from "three";
import { Kit, box } from "./mosqueModelBuilding.js";
import { CULTURE_CUT, cultureCut, parkingBays, pointInPolygon } from "./mosqueModelPlan.js";

// The culture building of the new mosque: the buildings on the plot that stay
// and are rebuilt, as in the design film (~0:35, ~0:44–0:50). They are built on
// their real footprints — every roof level of LGL buildings 8522 and 8528,
// exported by scripts/build-moschee-site.py — in the film's finish: white
// render, black-framed windows on a storey grid, parapets with metal coping,
// skylights on the hall's roof. The three-storey block gets the film's own
// façade: pale boards, the charcoal brick volume carrying the congregation's
// sign on both of its long sides, and the loggias with terracotta panels.
//
// The building is the one standing today (No. 82), renovated. Its parts
// towards the mosque — the old hall and the low wing's end — are taken down to
// leave the forecourt the film shows (see cultureCut in lib/mosqueModelPlan.js);
// the cut edge gets a wall, windows and parapet like any other. Walls on the
// plot's boundary have no windows or doors.
//
// Windows are set only where they can be seen: a window whose wall has a
// taller part of the building in front of it is left out, so nothing pokes
// through a neighbouring roof or sits inside a neighbouring wall.

const m4 = () => new THREE.Matrix4();
const at = (x, y, z) => m4().makeTranslation(x, y, z);
const rotY = a => m4().makeRotationY(a);
const compose = (...ms) => ms.reduce((acc, m) => acc.multiply(m), m4());

// A wall frame on a site edge: x along the edge, y up, z out of the wall.
function edgeFrame([ax, az], [bx, bz], normal) {
  const len = Math.hypot(bx - ax, bz - az);
  return { len, matrix: compose(at((ax + bx) / 2, 0, (az + bz) / 2), rotY(Math.atan2(normal[0], normal[1]))) };
}

function outwardNormal(a, b, ring) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
  const n = [dz / len, -dx / len], mid = [(a[0] + b[0]) / 2 + n[0] * 0.3, (a[1] + b[1]) / 2 + n[1] * 0.3];
  return pointInPolygon(mid, ring) ? [-n[0], -n[1]] : n;
}

// A window: dark glass, a black frame with a mullion, a render sill.
function windowAt(kit, matrix, s, y0, w, h, { cols = 2, rows = 1, glass = "darkGlass" } = {}) {
  const f = 0.08;
  kit.add(glass, new THREE.PlaneGeometry(w, h), compose(matrix, at(s, y0 + h / 2, 0.03)));
  for (let i = 0; i <= cols; i++) kit.add("blackFrame", box(f, h, 0.1), compose(matrix, at(s - w / 2 + (i * w) / cols, y0 + h / 2, 0.05)));
  for (let j = 0; j <= rows; j++) kit.add("blackFrame", box(w + f, f, 0.1), compose(matrix, at(s, y0 + (j * h) / rows, 0.05)));
  kit.add("render", box(w + 0.24, 0.07, 0.18), compose(matrix, at(s, y0 - 0.04, 0.09)));
  kit.add("render", box(w + 0.24, 0.12, 0.08), compose(matrix, at(s, y0 + h + 0.06, 0.04)));
}

// One roof level of the kept buildings, as a white rendered block.
function part(kit, { outline, height }, heightAt, isHall, doors = []) {
  const ring = outline;
  const roof = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z))));
  roof.rotateX(-Math.PI / 2);
  kit.add("membrane", roof, at(0, height, 0));
  const rows = height >= 5.6 ? [[1.0, 1.5], [3.4, 1.4]] : [[1.0, 1.9]];
  let longest = null;
  const windows = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], n = outwardNormal(a, b, ring), { len, matrix } = edgeFrame(a, b, n);
    if (len < 0.3) return;
    const beside = (s, offset = 0.9) => {
      const t = 0.5 + s / len, x = a[0] + (b[0] - a[0]) * t + n[0] * offset, z = a[1] + (b[1] - a[1]) * t + n[1] * offset;
      return heightAt(x, z);
    };
    // The wall, its plinth, its parapet with the coping, a downpipe at its start.
    kit.add("render", new THREE.PlaneGeometry(len, height + 0.6), compose(matrix, at(0, (height + 0.6) / 2, 0)));
    // The plinth, broken where a door stands on this wall.
    const gaps = doors.map(([x, z]) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = ((x - a[0]) * dx + (z - a[1]) * dz) / (len * len);
      const off = Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / len;
      return t > 0 && t < 1 && off < 0.3 ? [(t - 0.5) * len - 1.15, (t - 0.5) * len + 1.15] : null;
    }).filter(Boolean).sort((p, q) => p[0] - q[0]);
    let from = -len / 2;
    for (const [g0, g1] of [...gaps, [len / 2, len / 2]]) {
      if (g0 - from > 0.05) kit.add("plinthStone", box(g0 - from, 0.45, 0.06), compose(matrix, at((from + g0) / 2, 0.22, 0.03)));
      from = Math.max(from, g1);
    }
    kit.add("fascia", box(len + 0.06, 0.08, 0.34), compose(matrix, at(0, height + 0.64, -0.12)));
    kit.add("render", new THREE.PlaneGeometry(len, 0.6), compose(matrix, at(0, height + 0.3, -0.28), rotY(Math.PI)));
    kit.add("pole", new THREE.CylinderGeometry(0.05, 0.05, height, 8), compose(matrix, at(-len / 2 + 0.2, height / 2, 0.1)));
    if (len < 3.5) return;
    const free = beside(0) < 0.5;
    if (free && (!longest || len > longest.len)) longest = { len, matrix, beside };
    const count = Math.floor((len - 1.4) / 3.2);
    for (let k = 0; k < count; k++) {
      const s = (k - (count - 1) / 2) * 3.2;
      // Where a door stands (see sideDoor), the windows beside it give way.
      const t = 0.5 + s / len, spot = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (doors.some(([x, z]) => Math.hypot(spot[0] - x, spot[1] - z) < (isHall ? 2.4 : 1.8) / 2 + 1.9)) continue;
      for (const [y0, h] of rows) {
        if (y0 + h > height - 0.5) continue;
        if (beside(s) > y0 - 0.3) continue;
        windows.push({ matrix, s, y0, h, w: isHall ? 2.4 : 1.8 });
      }
    }
  });
  // A door on the longest free wall, with a small canopy. The windows are
  // laid out first, so those on that wall which touch the door or its canopy
  // are left out.
  for (const win of windows) {
    if (longest && win.matrix === longest.matrix && Math.abs(win.s) < win.w / 2 + 1.2 + 0.15) continue;
    windowAt(kit, win.matrix, win.s, win.y0, win.w, win.h, { cols: isHall ? 3 : 2 });
  }
  if (longest) {
    const { matrix } = longest;
    kit.add("steel", box(1.5, 2.4, 0.1), compose(matrix, at(0, 1.2, 0.05)));
    kit.add("fascia", box(2.4, 0.14, 1.2), compose(matrix, at(0, 2.75, 0.6)));
  }
  // Skylights and plant on the old hall's roof, running along its longest side.
  // Each strip is fitted to the roof as it is — the hall is cut back towards
  // the mosque, so its outline is no longer a rectangle — and stops short of
  // the parapet; the plant box goes where the roof between two strips is free.
  if (isHall) {
    let best = [ring[0], ring[1]];
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > Math.hypot(best[1][0] - best[0][0], best[1][1] - best[0][1])) best = [a, b]; });
    const [a, b] = best, dir = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(...dir), u = [dir[0] / len, dir[1] / len], n = outwardNormal(a, b, ring);
    const angle = Math.atan2(-u[1], u[0]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const strip = (off, half) => {
      // The stretch of the roof along u at this offset, inside the outline for
      // the strip's whole width, less a margin at either end.
      let from = -Infinity, to = Infinity;
      for (const side of [-half, half]) {
        const span = roofSpan(ring, [mid[0] + n[0] * (off + side), mid[1] + n[1] * (off + side)], u);
        if (!span) return null;
        from = Math.max(from, span[0]); to = Math.min(to, span[1]);
      }
      from += 1.4; to -= 1.4;
      return to - from > 3 ? [from, to] : null;
    };
    const place = (off, t) => [mid[0] + n[0] * off + u[0] * t, mid[1] + n[1] * off + u[1] * t];
    let plant = null;
    for (let k = 1; k * 5.5 < 40; k++) {
      const off = -k * 5.5, span = strip(off, 0.8);
      if (span) {
        const c = place(off, (span[0] + span[1]) / 2), length = span[1] - span[0];
        kit.add("fascia", box(length + 0.04, 0.3, 1.5), compose(at(c[0], height + 0.15, c[1]), rotY(angle)));
        kit.add("darkGlass", box(length, 0.12, 1.3), compose(at(c[0], height + 0.36, c[1]), rotY(angle)));
      }
      const gap = strip(off + 2.75, 1.4);
      if (!plant && gap && gap[1] - gap[0] > 4) plant = place(off + 2.75, gap[0] + 2);
    }
    if (plant) kit.add("steel", box(2.6, 1.4, 1.8), compose(at(plant[0], height + 0.7, plant[1]), rotY(angle)));
  }
}

// Where a line through `c` along the unit direction `u` crosses a ground
// plan: the stretch [t0, t1] (in metres along u) that contains c, or null if
// c is outside.
function roofSpan(ring, c, u) {
  const hits = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], e = [q[0] - p[0], q[1] - p[1]];
    const d = u[0] * e[1] - u[1] * e[0];
    if (Math.abs(d) < 1e-9) return;
    const w = [p[0] - c[0], p[1] - c[1]];
    const t = (w[0] * e[1] - w[1] * e[0]) / d, s = (w[0] * u[1] - w[1] * u[0]) / d;
    if (s >= 0 && s < 1) hits.push(t);
  });
  hits.sort((x, y) => x - y);
  for (let i = 0; i + 1 < hits.length; i += 2) if (hits[i] <= 0 && hits[i + 1] >= 0) return [hits[i], hits[i + 1]];
  return null;
}

// The three-storey block in the film's façade. Frame: +x along the block,
// +z out of its front (towards the mosque), y up; `blocked(x, z, y)` says
// whether a lower part of the building stands in front of a point of its wall.
function block(kit, { length, depth, height }, blocked) {
  const hx = length / 2, hz = depth / 2, H = Math.max(10.6, height), ground = 3.9, storey = (H - ground - 0.3) / 2;
  // The pale volume stops where the brick one begins: sharing its end face
  // would make the two surfaces fight over every pixel there (flicker).
  const accent = 7.4, ax = -hx + accent / 2, pale = length - accent + 0.05, px = (accent - 0.05) / 2;
  kit.add("boards", box(pale, H - ground, depth), at(px, ground + (H - ground) / 2, 0));
  kit.add("render", box(pale - 0.15, ground, depth - 0.3), at(px - 0.075, ground / 2, 0));
  kit.add("fascia", box(length + 0.12, 0.36, depth + 0.12), at(0, H + 0.12, 0));
  for (const y of [ground, ground + storey]) kit.add("fascia", box(length + 0.06, 0.14, depth + 0.06), at(0.1, y, 0));
  kit.add("membrane", box(length - 0.6, 0.04, depth - 0.6), at(0, H + 0.05, 0));
  kit.add("steel", box(3.2, 1.6, 2.4), at(hx - 5, H + 0.8, 0));
  // The charcoal brick volume at the street end, with the sign on both faces.
  kit.add("brick", box(accent, H + 0.3, depth + 0.5), at(ax, (H + 0.3) / 2, 0));
  kit.add("fascia", box(accent + 0.08, 0.1, depth + 0.58), at(ax, H + 0.34, 0));
  for (const side of [1, -1]) kit.add("communitySign", new THREE.PlaneGeometry(5.8, 2.9), compose(at(ax + 0.2 * side, H - 2.3, side * (hz + 0.26)), rotY(side > 0 ? 0 : Math.PI)));

  const faces = {
    // `probe`: a point just outside the face, in front of position s on it.
    front: { m: at(0, 0, hz), probe: s => [s, hz + 0.9] },
    back: { m: compose(at(0, 0, -hz), rotY(Math.PI)), probe: s => [-s, -hz - 0.9] },
    north: { m: compose(at(hx, 0, 0), rotY(Math.PI / 2)), probe: s => [hx + 0.9, -s] },
    south: { m: compose(at(-hx - 0.01, 0, 0), rotY(-Math.PI / 2)), probe: s => [-hx - 0.9, s] },
    // The brick volume stands 0.25 m proud of the long faces.
    frontBrick: { m: at(0, 0, hz + 0.25), probe: s => [s, hz + 0.9] },
    backBrick: { m: compose(at(0, 0, -hz - 0.25), rotY(Math.PI)), probe: s => [-s, -hz - 0.9] }
  };
  const put = (face, s, y0, w, h, opts) => {
    const [px, pz] = faces[face].probe(s);
    if (blocked(px, pz, y0)) return;
    windowAt(kit, faces[face].m, s, y0, w, h, opts);
  };
  for (let f = 0; f < 2; f++) {
    const y = ground + 0.85 + f * storey;
    for (let s = ax + accent / 2 + 1.8; s < hx - 1.2; s += 3.4) put("front", s, y, 2.1, 1.85, { rows: 2 });
    for (let s = -(ax + accent / 2 + 1.8); s > -hx + 1.2; s -= 3.4) put("back", s, y, 2.1, 1.85, { rows: 2 });
    for (const s of [-1.9, 1.9]) put("north", s, y, 1.6, 1.85, { rows: 2 });
  }
  for (let s = ax + accent / 2 + 1.3; s < hx - 1; s += 2.6) put("front", s, 1.05, 1.3, 1.3, { cols: 1 });
  for (let s = -(ax + accent / 2 + 1.3); s > -hx + 1; s -= 2.6) put("back", s, 1.05, 1.3, 1.3, { cols: 1 });
  // Brick-side windows: tall and narrow, on both long faces.
  // (None on the top floor: that part of the brick carries the sign.)
  for (const face of ["frontBrick", "backBrick"]) for (const y0 of [1.0, ground + 0.85]) {
    put(face, face === "frontBrick" ? ax - 1.6 : -(ax - 1.6), y0, 0.9, 2.1, { cols: 1 });
  }

  // The street end: the entrance under a canopy, the loggias with their
  // terracotta panels above, glazing into them.
  const S = faces.south.m;
  kit.add("doorGlass", new THREE.PlaneGeometry(3.2, 2.6), compose(S, at(-1.2, 1.3, 0.03)));
  for (const s of [-2.8, -1.2, 0.4]) kit.add("blackFrame", box(0.08, 2.65, 0.1), compose(S, at(s, 1.32, 0.05)));
  kit.add("blackFrame", box(3.28, 0.1, 0.1), compose(S, at(-1.2, 2.62, 0.05)));
  kit.add("fascia", box(4.6, 0.18, 1.8), compose(S, at(-1.2, 3.15, 0.9)));
  kit.add("render", box(1.2, 0.2, 0.1), compose(S, at(2.6, 2.9, 0.05)));
  for (let f = 0; f < 2; f++) {
    const y = ground + 0.3 + f * storey;
    kit.add("shadow", new THREE.PlaneGeometry(4.6, storey - 0.4), compose(S, at(1.2, y + (storey - 0.4) / 2, 0.02)));
    kit.add("darkGlass", new THREE.PlaneGeometry(4.2, storey - 1.0), compose(S, at(1.2, y + (storey - 0.4) / 2 + 0.1, 0.04)));
    kit.add("render", box(4.9, 0.22, 0.4), compose(S, at(1.2, y, 0.2)));
    kit.add("terracotta", box(4.8, 1.0, 0.08), compose(S, at(1.2, y + 0.6, 0.38)));
    windowAt(kit, S, -2.3, y + 0.55, 1.3, 1.85, { cols: 1, rows: 2 });
  }
  // Downpipes at the corners.
  for (const [x, z] of [[hx + 0.08, hz + 0.08], [hx + 0.08, -hz - 0.08], [-hx - 0.1, hz + 0.3], [-hx - 0.1, -hz - 0.3]]) kit.add("pole", new THREE.CylinderGeometry(0.06, 0.06, H, 8), at(x, H / 2, z));
}

// A door in the cut end, towards the mosque: in the widest gap between the
// bays parked along that wall (the stretch kept free before the mosque's
// forecourt), so that nobody parks in front of it. Returns its place on the
// wall and the wall's outward direction, or null if the bays leave no gap.
function sideDoor(cm, place) {
  const c = cm.centre;
  let d = [Math.cos(cm.angle), Math.sin(cm.angle)];
  if (d[0] * (place.centre[0] - c[0]) + d[1] * (place.centre[1] - c[1]) > 0) d = [-d[0], -d[1]];
  const e = [-d[1], d[0]], wall = -cm.length / 2 + CULTURE_CUT;
  const along = ([x, z]) => (x - c[0]) * d[0] + (z - c[1]) * d[1], across = ([x, z]) => (x - c[0]) * e[0] + (z - c[1]) * e[1];
  // The bays whose middle lies half a bay's depth in front of the wall.
  const spans = parkingBays().filter(b => b.depth === 5 && Math.abs(along(b.centre) - (wall - 2.8)) < 0.6)
    .map(b => [across(b.centre) - b.width / 2, across(b.centre) + b.width / 2]).sort((p, q) => p[0] - q[0]);
  let best = null;
  for (let i = 1; i < spans.length; i++) {
    const gap = spans[i][0] - spans[i - 1][1];
    if (gap > 4 && (!best || gap > best.gap)) best = { gap, u: (spans[i][0] + spans[i - 1][1]) / 2 };
  }
  if (!best) return null;
  const at = [c[0] + d[0] * wall + e[0] * best.u, c[1] + d[1] * wall + e[1] * best.u];
  return { at, out: [-d[0], -d[1]] };
}

// The door itself: a glazed double door in a black frame, a flat canopy with
// a light under it, and a paved landing a step up from the car park.
function buildDoor(kit, { at: [x, z], out }) {
  const m = compose(at(x, 0, z), rotY(Math.atan2(out[0], out[1])));
  // The door stands on the landing (its top at 0.12 m), a threshold under it.
  const floor = 0.12;
  kit.add("doorGlass", new THREE.PlaneGeometry(2.0, 2.4), compose(m, at(0, floor + 1.22, 0.04)));
  for (const s of [-1.04, 1.04]) kit.add("blackFrame", box(0.08, 2.5, 0.14), compose(m, at(s, floor + 1.25, 0.06)));
  kit.add("blackFrame", box(2.16, 0.1, 0.14), compose(m, at(0, floor + 2.47, 0.06)));
  kit.add("blackFrame", box(0.06, 2.4, 0.1), compose(m, at(0, floor + 1.22, 0.06)));
  kit.add("blackFrame", box(2.16, 0.05, 0.16), compose(m, at(0, floor + 0.025, 0.06)));
  for (const s of [-0.12, 0.12]) kit.add("steel", box(0.03, 0.9, 0.05), compose(m, at(s, floor + 1.05, 0.12)));
  kit.add("fascia", box(3.0, 0.16, 1.5), compose(m, at(0, 2.95, 0.75)));
  kit.add("lamp", new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12), compose(m, at(0, 2.855, 0.75)));
  kit.add("paving", box(3.2, 0.12, 1.9), compose(m, at(0, 0.06, 0.95)));
}

export function buildCulture(materials, data, place) {
  const kit = new Kit(), cm = data.community;
  // The block's frame: front (+z) towards the mosque, +x = y × z.
  const axis = [Math.cos(cm.angle), Math.sin(cm.angle)];
  let normal = [-axis[1], axis[0]];
  if (normal[0] * (place.centre[0] - cm.centre[0]) + normal[1] * (place.centre[1] - cm.centre[1]) < 0) normal = [-normal[0], -normal[1]];
  const along = [normal[1], -normal[0]];
  const toSite = (x, z) => [cm.centre[0] + x * along[0] + z * normal[0], cm.centre[1] + x * along[1] + z * normal[1]];
  const blockRing = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => toSite((sx * cm.length) / 2, (sz * cm.depth) / 2));
  const parts = data.culture.filter(p => !(p.building === 8522 && p.height > 9))
    .map(p => ({ ...p, outline: cultureCut(p.outline, cm, place) }))
    .filter(p => p.outline.length > 2 && Math.abs(p.outline.reduce((a, [x0, z0], i) => { const [x1, z1] = p.outline[(i + 1) % p.outline.length]; return a + x0 * z1 - x1 * z0; }, 0)) / 2 > 6);
  // The tallest part of the culture building standing at a point (0: none);
  // off the plot, a neighbour's wall, which no window or door may face.
  const heightAt = (x, z) => !pointInPolygon([x, z], data.parcel) ? Infinity : Math.max(0, pointInPolygon([x, z], blockRing) ? cm.height : 0, ...parts.filter(p => pointInPolygon([x, z], p.outline)).map(p => p.height));

  const blockKit = new Kit();
  block(blockKit, cm, (x, z, y) => {
    const [sx, sz] = toSite(x, z);
    return parts.some(p => pointInPolygon([sx, sz], p.outline) && p.height > y - 0.3);
  });
  const blockGroup = blockKit.meshes(materials, { name: "CultureBlock" });
  blockGroup.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(along[0], 0, along[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(normal[0], 0, normal[1])).setPosition(cm.centre[0], cm.base, cm.centre[1]));

  const door = sideDoor(cm, place);
  for (const p of parts) part(kit, p, heightAt, p.building === 8528, door ? [door.at] : []);
  if (door) buildDoor(kit, door);
  const group = kit.meshes(materials, { name: "Culture" });
  group.add(blockGroup);
  return { group, block: { centre: cm.centre, normal, axis: along }, door: door && [door.at[0] + door.out[0] * 0.75, 2.8, door.at[1] + door.out[1] * 0.75] };
}
