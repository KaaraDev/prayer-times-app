import * as THREE from "three";
import { Kit, WALLS, WALL_THICKNESS as T, box, cylinder, finial, pointedArch } from "./mosqueModelBuilding.js";
import { HALL, HALL_DOOR, INTERIOR, frontWindows, piers, qiblaInMosque, qiblaWall, roofHeight, sideWallTop, sideWindows } from "./mosqueModelPlan.js";

// The inside of the prayer hall. The design film shows it only in passing
// (~0:13, ~1:08): white walls, a light turquoise carpet, a cream Qibla wall
// with a turquoise mihrab under a gold lattice, "Allah" and "Muhammad" lit
// from behind, and a gold ring chandelier. Round those the model builds the
// hall the way the congregation's Turkish mosques are built, as a domed square
// with an ambulatory rather than one bare room:
//   • four octagonal marble piers (INTERIOR in lib/mosqueModelPlan.js) carry
//     four round arches in two-coloured voussoirs; pendentives with the
//     caliphs' names turn the square into a ring, a drum with Ayat al-Kursi
//     stands on it, and a shallow painted dome over that, under the roof;
//   • the mihrab is a marble portal with a real niche in it: a tiled apse
//     under a hood of muqarnas, between green columns, framed in İznik tiles
//     and crowned with a crest, two candlesticks before it;
//   • the minbar: a gate, a stair between pierced balustrades over carved
//     sides, a passage under the platform, a pavilion of four posts under a
//     spire; the kürsü across from it;
//   • the women's gallery on an arcade between the piers, behind a lattice
//     balustrade, the levhas of Hasan and Husayn on the wall above;
//   • along the walls a marble dado and panels of İznik tiles between the
//     windows, marble surrounds round them and stained glass in the lunettes
//     over them, sconces, and a cornice with a cove of light under the ceiling;
//   • the great ring chandelier with its glass lamps under the dome, smaller
//     lanterns in the aisles, Qur'an stands and bookshelves.
// Without sun shadows indoors, soft shade is laid where surfaces meet (walls
// and carpet, the piers' feet, under the gallery), so the room has depth.
// Built in the mosque frame (lib/mosqueModelBuilding.js). Returned as two
// groups — `group`, and `vault` (arches, pendentives, drum and dome), which
// the viewer lifts off with the roof — plus the lights it wants.

const m4 = () => new THREE.Matrix4();
const at = (x, y, z) => m4().makeTranslation(x, y, z);
const rotX = a => m4().makeRotationX(a);
const rotY = a => m4().makeRotationY(a);
const rotZ = a => m4().makeRotationZ(a);
const compose = (...ms) => ms.reduce((acc, m) => acc.multiply(m), m4());
const L = HALL.length / 2, W = HALL.width / 2, FLOOR = HALL.plinth;
const IX = L - T - 0.012, IZ = W - T - 0.012;   // the walls' inner faces
const P = INTERIOR.pier, HALF = INTERIOR.pierHalf, A = P - HALF, SPRING = INTERIOR.spring, RING = SPRING + A, DOME = RING + INTERIOR.drum;
const GALLERY = INTERIOR.gallery.level, EDGE = -A;   // the gallery's front, flush with the piers' inner faces

// The ceiling under the roof (roof() in lib/mosqueModelBuilding.js).
const ceilingAt = (x, z) => roofHeight(x / (L * 0.985), z / (W * 0.98)) - 0.3;

// A wall's inner face: x across it (to the right, facing it), y up, z out
// into the hall.
const inside = name => (x, y, z) => compose(WALLS[name], at(0, 0, -T - 0.012), rotY(Math.PI), at(x, y, z));

// A surface over a grid: `point(u, v)` gives a position, `uvOf(u, v)` its
// texture coordinates, both for u and v from 0 to 1. Its faces are turned to
// look at `towards`.
function surface(nu, nv, point, uvOf, towards) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...point(i / nu, j / nv)); uv.push(...uvOf(i / nu, j / nv)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // Which way the faces look, summed over all of them.
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), n = new THREE.Vector3(), to = new THREE.Vector3(...towards);
  let facing = 0;
  for (let t = 0; t < idx.length; t += 3) {
    va.fromArray(pos, idx[t] * 3); vb.fromArray(pos, idx[t + 1] * 3); vc.fromArray(pos, idx[t + 2] * 3);
    n.subVectors(vb, va).cross(vc.clone().sub(va));
    facing += n.dot(to.clone().sub(va));
  }
  if (facing < 0) for (let t = 0; t < idx.length; t += 3) { const k = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = k; }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// A flat band between two radii in the xy plane, from angle a0 to a1, facing
// +z. UVs in metres: along the arc at radius `ru`, and across the band.
function arcBand(r0, r1, a0, a1, ru = r0, segments = 64) {
  return surface(segments, 1, (u, v) => { const a = a0 + (a1 - a0) * u, r = r0 + (r1 - r0) * v; return [r * Math.cos(a), r * Math.sin(a), 0]; }, (u, v) => [(a0 + (a1 - a0) * u) * ru, (r1 - r0) * v], [0, 0, 1e6]);
}

// A prism with `sides` flat faces, `across` metres between opposite ones, its
// faces square to the axes; UVs in metres round it and up it.
function prism(across, height, sides = 8, top = across) {
  const r = a => a / 2 / Math.cos(Math.PI / sides);
  const g = new THREE.CylinderGeometry(r(top), r(across), height, sides, 1).rotateY(Math.PI / sides), uv = g.attributes.uv, round = Math.PI * across;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * round, uv.getY(i) * height);
  return g;
}

// A turned column: base, shaft with entasis, a ring, a capital.
function column(kit, frame, height, radius, key = "marble") {
  const r = radius, profile = [[0, 0], [r * 1.5, 0], [r * 1.5, 0.12], [r * 1.25, 0.2], [r * 1.1, 0.28], [r, 0.34], [r * 1.02, height * 0.5], [r * 0.92, height - 0.42], [r * 1.25, height - 0.34], [r * 1.25, height - 0.3], [r * 0.95, height - 0.26], [r * 1.45, height - 0.06], [r * 1.5, height], [0, height]];
  kit.add(key, new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a, b)), 24), frame);
  kit.add("gold", cylinder(r * 1.28, r * 1.28, 0.05, 24), compose(frame, at(0, height - 0.32, 0)));
  kit.add("gold", cylinder(r * 1.52, r * 1.52, 0.04, 24), compose(frame, at(0, height - 0.02, 0)));
}

// A lattice panel in a frame, both flat in the frame's xy plane.
function screenPanel(kit, frame, w, h, rail = 0.07, depth = 0.05, key = "gold") {
  const panel = new THREE.PlaneGeometry(w, h), uv = panel.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  kit.add("screen", panel, frame);
  for (const y of [-h / 2, h / 2]) kit.add(key, box(w + rail, rail, depth), compose(frame, at(0, y, 0)));
  for (const x of [-w / 2, w / 2]) kit.add(key, box(rail, h, depth), compose(frame, at(x, 0, 0)));
}

// A panel with pointed arches cut up into it from its lower edge, as one
// outline: `bays` are [centre, half-span] along it, all springing at `spring`.
function arcade(from, to, bays, spring, rise, top) {
  const pts = [new THREE.Vector2(from, spring)];
  for (const [centre, half] of bays) for (const p of pointedArch(half, spring, rise, 10)) pts.push(new THREE.Vector2(centre + p.x, p.y));
  pts.push(new THREE.Vector2(to, spring), new THREE.Vector2(to, top), new THREE.Vector2(from, top));
  return new THREE.Shape(pts);
}

// Soft shade on a surface: a strip `length` by `width`, darkest along one
// long edge and fading across (lying flat, its dark edge along -z), or a
// round spot.
const shadeStrip = (length, width) => new THREE.PlaneGeometry(length, width).rotateX(-Math.PI / 2);

// A glass mosque lamp on three chains from a point `drop` metres above it.
export function lamp(kit, x, y, z, size = 1, drop = 0.5) {
  const s = size, glass = [[0, 0], [0.045, 0.005], [0.08, 0.06], [0.085, 0.12], [0.06, 0.19], [0.045, 0.23], [0.07, 0.3], [0.085, 0.31]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  kit.add("lampGlass", new THREE.LatheGeometry(glass, 14), at(x, y, z));
  kit.add("bulb", new THREE.SphereGeometry(0.03 * s, 8, 6), at(x, y + 0.1 * s, z));
  kit.add("gold", cylinder(0.088 * s, 0.088 * s, 0.012, 14), at(x, y + 0.31 * s, z));
  kit.add("gold", cylinder(0.05 * s, 0.03 * s, 0.03 * s, 10), at(x, y - 0.012 * s, z));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2, dx = Math.cos(a) * 0.085 * s, dz = Math.sin(a) * 0.085 * s, from = new THREE.Vector3(dx, 0.31 * s, dz), to = new THREE.Vector3(0, 0.31 * s + drop, 0);
    const dir = to.clone().sub(from), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    kit.add("gold", cylinder(0.004, 0.004, dir.length(), 3), compose(at(x + (from.x + to.x) / 2, y + (from.y + to.y) / 2, z + (from.z + to.z) / 2), m4().makeRotationFromQuaternion(q)));
  }
}

// ---------------------------------------------------------------------------

function floor(kit, { entrance = false } = {}) {
  kit.add("plinthStone", box(HALL.length, FLOOR, HALL.width), at(0, FLOOR / 2, 0));
  // The carpet, its prayer rows laid exactly to the Qibla: u runs towards it,
  // v along the rows. (The plane lies in x and -z before it is laid down.)
  const carpet = new THREE.PlaneGeometry(HALL.length - 2 * T, HALL.width - 2 * T);
  const [qx, qz] = qiblaInMosque(), cp = carpet.attributes.position, uv = carpet.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const x = cp.getX(i), z = -cp.getY(i); uv.setXY(i, x * qx + z * qz + 0.35, -x * qz + z * qx); }
  kit.add("carpet", carpet, compose(at(0, FLOOR + 0.01, 0), rotX(-Math.PI / 2)));
  // Marble skirting round the walls.
  for (const s of [-1, 1]) {
    // Along the back wall it stops either side of an open hall door.
    const runs = entrance && s < 0 ? [[-IZ, HALL_DOOR.z - HALL_DOOR.width / 2], [HALL_DOOR.z + HALL_DOOR.width / 2, IZ]] : [[-IZ, IZ]];
    for (const [z0, z1] of runs) kit.add("marble", box(0.035, 0.16, z1 - z0), at(s * (IX - 0.017), FLOOR + 0.08, (z0 + z1) / 2));
    kit.add("marble", box(2 * IX, 0.16, 0.035), at(0, FLOOR + 0.08, s * (IZ - 0.017)));
  }
  // Shade where the carpet meets the walls.
  const y = FLOOR + 0.022;
  kit.add("shadeEdge", shadeStrip(2 * IX, 1.5), compose(at(0, y, -IZ + 0.75)));
  kit.add("shadeEdge", shadeStrip(2 * IX, 1.5), compose(at(0, y, IZ - 0.75), rotY(Math.PI)));
  kit.add("shadeEdge", shadeStrip(2 * IZ, 1.5), compose(at(IX - 0.75, y, 0), rotY(-Math.PI / 2)));
  kit.add("shadeEdge", shadeStrip(2 * IZ, 1.5), compose(at(-IX + 0.75, y, 0), rotY(Math.PI / 2)));
}

// The four piers: an octagonal marble shaft on a moulded base, a brass ring
// two thirds up, and a capital that steps out to the square the arches stand on.
function supports(kit) {
  for (const [x, z] of piers()) {
    const F = at(x, 0, z), across = 2 * HALF, top = SPRING;
    kit.add("marble", box(across + 0.32, 0.34, across + 0.32), compose(F, at(0, FLOOR + 0.17, 0)));
    kit.add("marble", prism(across + 0.2, 0.16, 8, across + 0.04), compose(F, at(0, FLOOR + 0.42, 0)));
    kit.add("gold", prism(across + 0.06, 0.03), compose(F, at(0, FLOOR + 0.515, 0)));
    const shaft = top - 0.74 - (FLOOR + 0.53);
    kit.add("marble", prism(across, shaft), compose(F, at(0, FLOOR + 0.53 + shaft / 2, 0)));
    kit.add("gold", prism(across + 0.05, 0.07), compose(F, at(0, FLOOR + 3.25, 0)));
    // The capital, in three courses, and the abacus.
    kit.add("gold", prism(across + 0.05, 0.035), compose(F, at(0, top - 0.725, 0)));
    kit.add("marble", prism(across, 0.2, 8, across + 0.12), compose(F, at(0, top - 0.61, 0)));
    kit.add("marble", prism(across + 0.12, 0.2, 8, across + 0.26), compose(F, at(0, top - 0.41, 0)));
    kit.add("gold", prism(across + 0.29, 0.025), compose(F, at(0, top - 0.3, 0)));
    kit.add("marble", prism(across + 0.26, 0.14, 8, across + 0.36), compose(F, at(0, top - 0.22, 0)));
    kit.add("marble", box(across + 0.42, 0.15, across + 0.42), compose(F, at(0, top - 0.075, 0)));
    kit.add("shadeSpot", new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), compose(F, at(0, FLOOR + 0.024, 0)));
  }
}

// What the piers carry: on each side of the square a round arch with its
// wall up to the ceiling, in the corners the pendentives, then the ring, the
// drum with its inscription, and the dome.
function vaulting(kit) {
  const R = A, thick = 2 * HALF, Rp = A * Math.SQRT2;
  for (let k = 0; k < 4; k++) {
    // The arch's own frame: x along its span, y up from the springing, z
    // outwards through its thickness.
    const turn = rotY((k * Math.PI) / 2), F = compose(turn, at(0, SPRING, A));
    const where = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(turn);
    const top = x => { const p = where(x, A + thick / 2); return ceilingAt(p.x, p.z) + 0.14 - SPRING; };
    const outline = [new THREE.Vector2(-R - thick, 0), new THREE.Vector2(-R, 0)];
    for (let i = 1; i < 48; i++) { const a = Math.PI - (i / 48) * Math.PI; outline.push(new THREE.Vector2(R * Math.cos(a), R * Math.sin(a))); }
    outline.push(new THREE.Vector2(R, 0), new THREE.Vector2(R + thick, 0));
    for (let i = 0; i <= 24; i++) { const x = R + thick - (2 * (R + thick) * i) / 24; outline.push(new THREE.Vector2(x, top(x))); }
    kit.add("plaster", new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: thick, bevelEnabled: false, curveSegments: 1 }), F);
    // The soffit and the outer face in voussoirs, alternately light and red.
    kit.add("voussoir", surface(64, 1, (u, v) => [(R - 0.012) * Math.cos(u * Math.PI), (R - 0.012) * Math.sin(u * Math.PI), -0.01 + v * (thick + 0.045)], (u, v) => [u * Math.PI * R, v * thick], [0, 0, thick / 2]), F);
    kit.add("voussoir", arcBand(R - 0.012, R + 0.52, 0, Math.PI, R), compose(F, at(0, 0, thick + 0.03)));
    kit.add("gold", new THREE.TorusGeometry(R + 0.54, 0.028, 6, 64, Math.PI), compose(F, at(0, 0, thick + 0.03)));
    kit.add("gold", new THREE.TorusGeometry(R - 0.01, 0.03, 6, 64, Math.PI), compose(F, at(0, 0, -0.005)));
    // A lantern in the arch's crown.
    const crown = where(0, A + thick / 2);
    lamp(kit, crown.x, SPRING + R - 2.2, crown.z, 1.9, 1.55);
    kit.add("gold", cylinder(0.006, 0.006, 0.42, 4), at(crown.x, SPRING + R - 0.21, crown.z));

    // The pendentive in the corner this arch runs into, and a caliph's name on it.
    const corner = point => (u, v) => {
      const phi = (u * Math.PI) / 2, r = R + v * (R / Math.max(Math.cos(phi), Math.sin(phi)) - R);
      return point(r * Math.cos(phi), SPRING + Math.sqrt(Math.max(0, Rp * Rp - r * r)), r * Math.sin(phi));
    };
    kit.add("plaster", surface(28, 12, corner((x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(turn).toArray()), (u, v) => [u * 5, v * 2.4], [0, SPRING + 1, 0]));
    const r = R + 0.62, y = SPRING + Math.sqrt(Rp * Rp - r * r), centre = new THREE.Vector3(r * Math.SQRT1_2, y, r * Math.SQRT1_2), normal = new THREE.Vector3(-centre.x, SPRING - y, -centre.z).normalize();
    // Upright as seen from the hall: its x to the reader's right, its z at them.
    const right = new THREE.Vector3(0, 1, 0).cross(normal).normalize(), up = normal.clone().cross(right);
    const face = compose(turn, at(...centre.clone().addScaledVector(normal, 0.1).toArray()), m4().makeBasis(right, up, normal));
    kit.add(`levha${k}`, new THREE.CircleGeometry(0.72, 48), face);
    kit.add("gold", new THREE.TorusGeometry(0.74, 0.03, 8, 48), face);
  }
  // The ring: a marble cornice the dome's drum stands on.
  const cornice = [[R + 0.02, RING - 0.16], [R - 0.05, RING - 0.14], [R - 0.07, RING - 0.06], [R - 0.16, RING - 0.02], [R - 0.16, RING + 0.05], [R - 0.02, RING + 0.07]];
  kit.add("marble", new THREE.LatheGeometry(cornice.map(([a, b]) => new THREE.Vector2(a, b)), 96), m4());
  kit.add("gold", new THREE.TorusGeometry(R - 0.165, 0.022, 6, 96).rotateX(Math.PI / 2), at(0, RING + 0.015, 0));
  // The drum, Ayat al-Kursi three times round it; a cove of light above.
  for (let k = 0; k < 3; k++) kit.add("frieze", surface(32, 1, (u, v) => { const a = ((k + u) / 3) * Math.PI * 2; return [(R - 0.03) * Math.cos(a), RING + 0.07 + v * (DOME - RING - 0.07), (R - 0.03) * Math.sin(a)]; }, (u, v) => [u, v], [0, RING, 0]));
  kit.add("marble", new THREE.TorusGeometry(R - 0.06, 0.06, 8, 96).rotateX(Math.PI / 2), at(0, DOME, 0));
  kit.add("cove", new THREE.TorusGeometry(R - 0.2, 0.035, 6, 96).rotateX(Math.PI / 2), at(0, DOME + 0.07, 0));
  // The dome: a cap of a sphere, painted, looked at from below.
  const rise = INTERIOR.domeRise, Rd = (R * R + rise * rise) / (2 * rise);
  kit.add("dome", surface(72, 20, (u, v) => { const a = u * Math.PI * 2, r = R * (1 - v); return [r * Math.cos(a), DOME + Math.sqrt(Rd * Rd - r * r) - (Rd - rise), r * Math.sin(a)]; }, (u, v) => { const a = u * Math.PI * 2, r = 0.5 * (1 - v); return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)]; }, [0, 0, 0]));
  kit.add("gold", cylinder(0.3, 0.22, 0.1, 24), at(0, DOME + rise - 0.06, 0));
}

// Along the walls: a marble dado and a panel of tiles between each pair of
// windows, marble surrounds and stained-glass lunettes round the windows,
// sconces, pilasters in the corners, and under the ceiling a cornice with a
// cove of light that follows the arcs.
function walls(kit) {
  const dress = (name, windows, half, top) => {
    const I = inside(name), mosque = (x) => new THREE.Vector3().setFromMatrixPosition(I(x, 0, 0));
    for (const w of windows) {
      const h = w.head - w.sill, mid = (w.sill + w.head) / 2, x = -w.at;
      for (const side of [-1, 1]) kit.add("marble", box(0.11, h + 0.12, 0.06), I(x + side * (w.width / 2 + 0.055), mid + 0.06, 0.03));
      kit.add("marble", box(w.width + 0.32, 0.11, 0.08), I(x, w.head + 0.055, 0.04));
      kit.add("gold", box(w.width + 0.34, 0.025, 0.09), I(x, w.head + 0.125, 0.045));
      kit.add("marble", box(w.width + 0.36, 0.07, 0.2), I(x, w.sill - 0.035, 0.1));
      // The lunette: stained glass under a marble arch, lit from behind.
      const lunette = new THREE.ShapeGeometry(new THREE.Shape(pointedArch(w.width / 2 + 0.02, w.head + 0.16, 0.44))), luv = lunette.attributes.uv;
      for (let i = 0; i < luv.count; i++) luv.setXY(i, luv.getX(i) / (w.width + 0.04) + 0.5, (luv.getY(i) - w.head - 0.16) / 0.44);
      kit.add("vitray", lunette, I(x, 0, 0.012));
      const band = new THREE.Shape(pointedArch(w.width / 2 + 0.11, w.head + 0.16, 0.53));
      band.holes.push(new THREE.Path(pointedArch(w.width / 2 + 0.02, w.head + 0.16, 0.44).reverse()));
      kit.add("marble", new THREE.ExtrudeGeometry(band, { depth: 0.05, bevelEnabled: false }), I(x, 0, 0));
    }
    // Between the windows, and from the last of them to the corner.
    const edges = windows.map(w => -w.at).sort((a, b) => a - b), width = windows[0]?.width || 0, gaps = [];
    for (let i = 0; i < edges.length - 1; i++) gaps.push([edges[i] + width / 2, edges[i + 1] - width / 2]);
    if (edges.length) gaps.push([-half + 0.36, edges[0] - width / 2], [edges[edges.length - 1] + width / 2, half - 0.36]);
    for (const [x0, x1] of gaps) {
      const x = (x0 + x1) / 2, w = x1 - x0 - 0.3, at3 = mosque(x);
      if (w < 0.5) continue;
      // The mihrab's portal stands before the middle of the Qibla wall.
      if (name === "front" && Math.abs(x) < 2.9) continue;
      kit.add("marble", box(w, 1.02, 0.045), I(x, FLOOR + 0.16 + 0.51, 0.0225));
      kit.add("marble", box(w + 0.07, 0.07, 0.085), I(x, FLOOR + 1.215, 0.0425));
      kit.add("gold", box(w + 0.07, 0.018, 0.09), I(x, FLOOR + 1.26, 0.045));
      const tall = 2.15, tw = Math.min(w - 0.1, 1.5);
      const tiles = new THREE.PlaneGeometry(tw, tall), uv = tiles.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * tw, uv.getY(i) * tall);
      kit.add("iznik", tiles, I(x, FLOOR + 1.42 + tall / 2, 0.014));
      for (const y of [FLOOR + 1.42, FLOOR + 1.42 + tall]) kit.add("gold", box(tw + 0.07, 0.035, 0.03), I(x, y, 0.015));
      for (const side of [-1, 1]) kit.add("gold", box(0.035, tall, 0.03), I(x + side * tw / 2, FLOOR + 1.42 + tall / 2, 0.015));
      // A sconce over the panel; not over the gallery, where it would hang at the knee.
      // (Nor where the prayer-times board hangs.)
      if (at3.x < EDGE + 0.4 || tw < 0.6 || (name === "front" && Math.abs(x + 4.55) < 0.2)) continue;
      const y = FLOOR + 4.25;
      kit.add("gold", new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16).rotateX(Math.PI / 2), I(x, y, 0.012));
      kit.add("gold", cylinder(0.012, 0.012, 0.2, 6).rotateX(Math.PI / 2), I(x, y, 0.11));
      kit.add("gold", cylinder(0.05, 0.02, 0.05, 12), I(x, y + 0.02, 0.2));
      kit.add("bulb", new THREE.SphereGeometry(0.075, 14, 10).scale(1, 1.25, 1), I(x, y + 0.13, 0.2));
    }
    // The cornice: two courses of marble and a strip of light on them.
    const span = half, steps = 40;
    for (let i = 0; i < steps; i++) {
      const s0 = -span + (2 * span * i) / steps, s1 = -span + (2 * span * (i + 1)) / steps, y0 = top(s0) - 0.6, y1 = top(s1) - 0.6;
      const len = Math.hypot(s1 - s0, y1 - y0) + 0.012, m = compose(I((s0 + s1) / 2, (y0 + y1) / 2, 0), rotZ(Math.atan2(y1 - y0, s1 - s0)));
      kit.add("marble", box(len, 0.2, 0.1), compose(m, at(0, -0.06, 0.05)));
      kit.add("gold", box(len, 0.022, 0.11), compose(m, at(0, -0.165, 0.055)));
      kit.add("marble", box(len, 0.09, 0.24), compose(m, at(0, 0.085, 0.12)));
      kit.add("cove", box(len, 0.03, 0.15), compose(m, at(0, 0.145, 0.1)));
    }
  };
  dress("west", sideWindows(), IX, sideWallTop);
  dress("east", sideWindows(), IX, sideWallTop);
  dress("front", frontWindows(), IZ, z => roofHeight(1, z / W));
  dress("back", [], IZ, z => roofHeight(1, z / W));
  // Pilasters in the four corners, up to the cornice.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const h = HALL.eaves - 0.75 - FLOOR, F = at(sx * (IX - 0.17), 0, sz * (IZ - 0.17));
    kit.add("marble", box(0.36, h, 0.36), compose(F, at(0, FLOOR + h / 2, 0)));
    kit.add("marble", box(0.46, 0.3, 0.46), compose(F, at(0, FLOOR + 0.15, 0)));
    kit.add("gold", box(0.4, 0.03, 0.4), compose(F, at(0, FLOOR + h - 0.36, 0)));
    kit.add("marble", box(0.48, 0.3, 0.48), compose(F, at(0, FLOOR + h - 0.15, 0)));
  }
}

// The Qibla wall: marble behind the mihrab under the gold lattice, the mihrab
// itself, "Allah" and "Muhammad", the minbar and the kürsü, the prayer-times
// board and a clock.
function qibla(kit) {
  const Q = inside(qiblaWall().name);
  kit.add("marble", box(5.7, 6.6, 0.05), Q(0, FLOOR + 3.3, 0.025));
  for (const x of [-2.85, 2.85]) kit.add("gold", box(0.05, 6.6, 0.07), Q(x, FLOOR + 3.3, 0.035));
  // Above it: the gold lattice of the film, lit from behind, in a marble frame.
  kit.add("backlight", new THREE.PlaneGeometry(5.5, 1.5), Q(0, FLOOR + 7.45, 0.03));
  screenPanel(kit, Q(0, FLOOR + 7.45, 0.09), 5.5, 1.5, 0.1, 0.07, "marble");
  kit.add("gold", box(5.8, 0.06, 0.1), Q(0, FLOOR + 8.28, 0.05));
  kit.add("gold", box(5.8, 0.05, 0.1), Q(0, FLOOR + 6.63, 0.05));

  // ------------------------------------------------------------ the mihrab --
  // A portal 3.4 m wide standing a metre out from the wall. In it the niche,
  // half an ellipse on plan, tiled; over the niche a hood of muqarnas, tier
  // on tier of small cells closing in under the portal's pointed arch.
  const PW = 3.4, PH = 5.7, PD = 1.0, slab = 0.2, half = 0.85, spring = 2.85, rise = 1.3, back = PD - slab, deep = 0.74;
  const archHalf = h => { const cx = (rise * rise - half * half) / (2 * half), R = cx + half; return h >= rise ? 0 : Math.sqrt(R * R - h * h) - cx; };
  // (One outline, down into the opening and out again: a hole would share
  // the face's lower edge.)
  const face = new THREE.Shape([new THREE.Vector2(-PW / 2, 0), new THREE.Vector2(-half, 0), ...pointedArch(half, spring, rise, 16), new THREE.Vector2(half, 0), new THREE.Vector2(PW / 2, 0), new THREE.Vector2(PW / 2, PH), new THREE.Vector2(-PW / 2, PH)]);
  kit.add("marble", new THREE.ExtrudeGeometry(face, { depth: slab, bevelEnabled: false }), Q(0, FLOOR, back));
  // The block behind the face: its cheeks, and the piece over the hood.
  for (const side of [-1, 1]) kit.add("marble", box(PW / 2 - half, PH, back), Q(side * (PW / 2 + half) / 2, FLOOR + PH / 2, back / 2));
  kit.add("marble", box(2 * half, PH - spring - rise + 0.06, back), Q(0, FLOOR + (PH + spring + rise - 0.06) / 2, back / 2));
  // The niche's wall, tiled.
  kit.add("iznik", surface(28, 1, (u, v) => [half * Math.cos(u * Math.PI), v * spring, -deep * Math.sin(u * Math.PI)], (u, v) => [u * 2.5, v * spring], [0, spring / 2, 0]), Q(0, FLOOR, back));
  kit.add("gold", box(2 * half, 0.05, 0.05), Q(0, FLOOR + 0.03, back - 0.03));
  // The hood.
  const tiers = 6, tier = rise / tiers;
  for (let t = 0; t < tiers; t++) {
    const s = Math.max(0.1, archHalf((t + 1) * tier) / half), cells = Math.max(3, Math.round(11 * s));
    const ring = (scale) => {
      const shape = new THREE.Shape();
      shape.moveTo(half + 0.03, 0);
      for (let i = 1; i <= 32; i++) { const a = (i / 32) * Math.PI; shape.lineTo((half + 0.03) * Math.cos(a), (deep + 0.03) * Math.sin(a)); }
      for (let i = cells * 8; i >= 0; i--) {
        const a = (i / (cells * 8)) * Math.PI, bulge = 1 + 0.16 * Math.abs(Math.sin((i / 8) * Math.PI));
        const k = Math.min(1, scale * s * bulge);
        shape.lineTo(half * k * Math.cos(a), deep * k * Math.sin(a));
      }
      shape.closePath();
      return shape;
    };
    const F = compose(Q(0, FLOOR + spring + t * tier, back), rotX(-Math.PI / 2));
    kit.add("carved", new THREE.ExtrudeGeometry(ring(1), { depth: tier, bevelEnabled: false, curveSegments: 1 }), F);
    kit.add("gold", new THREE.ExtrudeGeometry(ring(0.965), { depth: 0.022, bevelEnabled: false, curveSegments: 1 }), compose(F, at(0, 0, -0.011)));
  }
  kit.add("carved", box(2 * half, 0.04, deep), Q(0, FLOOR + spring + rise + 0.01, back - deep / 2));
  // A lamp hanging in the niche.
  lamp(kit, ...new THREE.Vector3().setFromMatrixPosition(Q(0, FLOOR + 2.1, back - 0.32)).toArray(), 1.5, 0.7);

  // The face of the portal: the arch moulded in gold, carved spandrels with a
  // boss each, the verse of the mihrab (Āl ʿImrān 37) over them, a border of
  // İznik tiles up the sides and across the top, and a crest.
  const front = PD + 0.004;
  const moulding = new THREE.Shape(pointedArch(half + 0.13, spring - 0.02, rise + 0.16, 16));
  moulding.holes.push(new THREE.Path(pointedArch(half, spring, rise, 16).reverse()));
  kit.add("gold", new THREE.ExtrudeGeometry(moulding, { depth: 0.05, bevelEnabled: false }), Q(0, FLOOR, PD));
  for (const side of [-1, 1]) kit.add("gold", box(0.05, spring, 0.05), Q(side * (half + 0.025), FLOOR + spring / 2, PD + 0.025));
  const fieldTop = spring + rise + 0.32, fieldHalf = 1.18;
  const spandrel = new THREE.Shape();
  spandrel.moveTo(-fieldHalf, spring); spandrel.lineTo(-half - 0.14, spring);
  for (const p of pointedArch(half + 0.14, spring, rise + 0.17, 16).slice(1, -1)) spandrel.lineTo(p.x, p.y);
  spandrel.lineTo(half + 0.14, spring); spandrel.lineTo(fieldHalf, spring); spandrel.lineTo(fieldHalf, fieldTop); spandrel.lineTo(-fieldHalf, fieldTop); spandrel.closePath();
  kit.add("carved", new THREE.ShapeGeometry(spandrel), Q(0, FLOOR, front));
  for (const side of [-1, 1]) {
    kit.add("gold", new THREE.CylinderGeometry(0.11, 0.13, 0.03, 20).rotateX(Math.PI / 2), Q(side * 0.83, FLOOR + spring + rise - 0.12, PD + 0.02));
    kit.add("gold", new THREE.SphereGeometry(0.06, 14, 10), Q(side * 0.83, FLOOR + spring + rise - 0.12, PD + 0.04));
  }
  for (const y of [fieldTop, fieldTop + 0.56]) kit.add("gold", box(2 * fieldHalf + 0.05, 0.035, 0.04), Q(0, FLOOR + y, PD + 0.02));
  kit.add("mihrabVerse", new THREE.PlaneGeometry(2 * fieldHalf, 0.48), Q(0, FLOOR + fieldTop + 0.28, front));
  const strip = (x, y, w, h) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w + 0.125, uv.getY(i) * h);
    kit.add("iznik", g, Q(x, FLOOR + y, front));
  };
  const borderTop = fieldTop + 0.62;
  for (const side of [-1, 1]) {
    strip(side * (fieldHalf + 0.26), (0.34 + borderTop) / 2, 0.375, borderTop - 0.34);
    for (const x of [fieldHalf + 0.05, fieldHalf + 0.47]) kit.add("gold", box(0.03, borderTop + 0.07, 0.03), Q(side * x, FLOOR + (0.34 + borderTop + 0.41) / 2, PD + 0.015));
    // The plinth the columns stand on.
    kit.add("marble", box(PW / 2 - half + 0.04, 0.3, 0.3), Q(side * (PW / 2 + half + 0.04) / 2, FLOOR + 0.15, PD + 0.15));
    kit.add("gold", box(PW / 2 - half + 0.06, 0.025, 0.32), Q(side * (PW / 2 + half + 0.04) / 2, FLOOR + 0.31, PD + 0.15));
  }
  strip(0, borderTop + 0.2, 2 * fieldHalf + 0.9, 0.375);
  kit.add("gold", box(2 * fieldHalf + 0.98, 0.03, 0.03), Q(0, FLOOR + borderTop + 0.41, PD + 0.015));
  // The cornice, and the crest of palmettes over it.
  kit.add("marble", box(PW + 0.24, 0.16, PD + 0.12), Q(0, FLOOR + PH + 0.08, (PD + 0.12) / 2));
  kit.add("gold", box(PW + 0.28, 0.045, PD + 0.16), Q(0, FLOOR + PH + 0.18, (PD + 0.16) / 2));
  const crest = new THREE.Shape(), lobes = 9, lw = PW / lobes;
  crest.moveTo(-PW / 2, 0);
  for (let i = 0; i < lobes; i++) {
    const x = -PW / 2 + i * lw, tall = i === (lobes - 1) / 2 ? 0.78 : 0.48;
    crest.lineTo(x + lw * 0.08, 0.1); crest.quadraticCurveTo(x + lw * 0.02, tall * 0.55, x + lw * 0.5, tall); crest.quadraticCurveTo(x + lw * 0.98, tall * 0.55, x + lw * 0.92, 0.1); crest.lineTo(x + lw, 0);
  }
  crest.closePath();
  kit.add("marble", new THREE.ExtrudeGeometry(crest, { depth: 0.1, bevelEnabled: false }), Q(0, FLOOR + PH + 0.2, PD - 0.06));
  finial(kit, 0, 0, 0, 0.55, 0, Q(0, FLOOR + PH + 0.95, PD - 0.01));
  // Columns of green marble either side of the niche, and two candlesticks.
  for (const side of [-1, 1]) {
    column(kit, Q(side * 1.02, FLOOR + 0.32, PD + 0.13), spring - 0.32, 0.075, "porphyry");
    const C = Q(side * 2.1, FLOOR, PD + 0.35);
    const stick = [[0, 0], [0.2, 0], [0.2, 0.05], [0.12, 0.1], [0.06, 0.2], [0.09, 0.3], [0.045, 0.42], [0.04, 0.85], [0.09, 0.95], [0.04, 1.02], [0.05, 1.1], [0.16, 1.16], [0.16, 1.19], [0, 1.19]];
    kit.add("gold", new THREE.LatheGeometry(stick.map(([a, b]) => new THREE.Vector2(a, b)), 20), C);
    kit.add("white", cylinder(0.055, 0.06, 0.55, 14), compose(C, at(0, 1.19 + 0.275, 0)));
    kit.add("bulb", new THREE.SphereGeometry(0.03, 8, 6).scale(1, 1.8, 1), compose(C, at(0, 1.8, 0)));
  }
  kit.add("shadeEdge", shadeStrip(PW + 1.6, 1.3), Q(0, FLOOR + 0.024, PD + 0.65));

  // "Allah" to the right of the mihrab, "Muhammad" to its left, lit from behind.
  kit.add("allah", new THREE.PlaneGeometry(1.45, 1.45), Q(8.8, FLOOR + 6.2, 0.03));
  kit.add("muhammad", new THREE.PlaneGeometry(1.45, 1.45), Q(-8.8, FLOOR + 6.2, 0.03));

  minbar(kit, Q);
  kursu(kit);

  // Prayer times and a clock, between the windows left of the mihrab.
  kit.add("board", new THREE.PlaneGeometry(0.86, 0.645), Q(-4.55, FLOOR + 4.3, 0.1));
  kit.add("blackFrame", box(0.92, 0.7, 0.06), Q(-4.55, FLOOR + 4.3, 0.06));
  kit.add("clockFace", new THREE.CircleGeometry(0.27, 40), Q(-4.55, FLOOR + 5.25, 0.1));
  kit.add("gold", new THREE.TorusGeometry(0.28, 0.025, 8, 40), Q(-4.55, FLOOR + 5.25, 0.1));
  for (const [len, a] of [[0.17, 0.6], [0.22, -1.9]]) kit.add("blackFrame", box(0.02, len, 0.01), compose(Q(-4.55, FLOOR + 5.25, 0.115), rotZ(a), at(0, len / 2, 0)));
}

// The minbar, in marble: from the hall a gate under a crest, a stair with a
// carpet runner between pierced balustrades, carved lattice in the sides
// below, a passage through under the platform, and on the platform a pavilion
// of four posts and four arches under an eight-sided spire.
function minbar(kit, Q) {
  const M = Q(INTERIOR.minbar.z, FLOOR, 0), w = 0.9, H = 2.8, z0 = 0.28, z1 = 1.3, steps = 10, run = 0.33, rise = H / (steps + 1), foot = z1 + steps * run;
  const slope = -(H - 0.2) / (foot + 0.07 - z1), rail = z => H + 0.15 + slope * (z - z1);
  // The platform: a slab over the passage, closed towards the wall.
  kit.add("marble", box(w, 0.26, z1 - z0), compose(M, at(0, H - 0.13, (z0 + z1) / 2)));
  kit.add("marble", box(w - 0.12, H, 0.07), compose(M, at(0, H / 2, z0 + 0.035)));
  for (let i = 0; i < steps; i++) {
    const z = z1 + i * run + run / 2, top = H - (i + 1) * rise;
    kit.add("marble", box(w - 0.12, top, run + 0.01), compose(M, at(0, top / 2, z)));
    kit.add("runner", box(0.5, 0.02, run + 0.012), compose(M, at(0, top + 0.01, z)));
    kit.add("runner", box(0.5, rise, 0.012), compose(M, at(0, top + rise / 2, z - run / 2 + 0.004)));
  }
  kit.add("runner", box(0.5, 0.02, z1 - z0 - 0.1), compose(M, at(0, H + 0.01, (z0 + z1) / 2)));
  for (const side of [-1, 1]) {
    // The side below the stair, with its two openings. (A shape in z and y,
    // turned to stand along the stair, 6 cm thick.)
    const S = compose(M, at(side * w / 2 + (side < 0 ? 0.06 : 0), 0, 0), rotY(-Math.PI / 2));
    const lower = new THREE.Shape();
    lower.moveTo(z0, 0); lower.lineTo(foot + 0.07, 0); lower.lineTo(foot + 0.07, rail(foot + 0.07)); lower.lineTo(z1, rail(z1)); lower.lineTo(z0, rail(z1)); lower.closePath();
    const drop = 0.26 * Math.hypot(1, slope), tri = [new THREE.Vector2(z1 + 0.42, 0.28), new THREE.Vector2(z1 + (rail(z1) - drop - 0.28) / -slope, 0.28), new THREE.Vector2(z1 + 0.42, rail(z1 + 0.42) - drop)];
    lower.holes.push(new THREE.Path([...tri].reverse()));
    lower.holes.push(new THREE.Path(pointedArch(0.3, 1.55, 0.42).map(p => new THREE.Vector2(p.x + (z0 + z1) / 2, p.y)).concat([new THREE.Vector2((z0 + z1) / 2 + 0.3, 0.02), new THREE.Vector2((z0 + z1) / 2 - 0.3, 0.02)]).reverse()));
    kit.add("marble", new THREE.ExtrudeGeometry(lower, { depth: 0.06, bevelEnabled: false }), S);
    kit.add("screen", new THREE.ShapeGeometry(new THREE.Shape(tri)), compose(S, at(0, 0, 0.03)));
    // The balustrade over it: pierced lattice between the stringer and a rail.
    const tall = 0.78, lattice = new THREE.Shape([new THREE.Vector2(z1, rail(z1)), new THREE.Vector2(foot + 0.07, rail(foot + 0.07)), new THREE.Vector2(foot + 0.07, rail(foot + 0.07) + tall), new THREE.Vector2(z1, rail(z1) + tall)]);
    kit.add("screen", new THREE.ShapeGeometry(lattice), compose(S, at(0, 0, 0.03)));
    const len = Math.hypot(foot + 0.07 - z1, rail(foot + 0.07) - rail(z1)), tilt = Math.atan2(rail(z1) - rail(foot + 0.07), foot + 0.07 - z1);
    const along = (y) => compose(M, at(side * (w / 2 - 0.03), (rail(z1) + rail(foot + 0.07)) / 2 + y, (z1 + foot + 0.07) / 2), rotX(tilt));
    kit.add("marble", box(0.1, 0.07, len + 0.06), along(tall + 0.03));
    kit.add("gold", box(0.11, 0.02, len + 0.06), along(tall + 0.075));
    kit.add("gold", box(0.075, 0.03, len), along(0.01));
    // On the platform: a lattice panel either side.
    screenPanel(kit, compose(M, at(side * (w / 2 - 0.03), H + 0.15 + tall / 2, (z0 + z1) / 2 + 0.04), rotY(Math.PI / 2)), z1 - z0 - 0.26, tall - 0.08, 0.05, 0.05, "marble");
  }
  // The pavilion.
  const post = 2.05, top = H + 0.15 + post;
  for (const [dx, dz] of [[-1, z0 + 0.07], [1, z0 + 0.07], [-1, z1 - 0.05], [1, z1 - 0.05]]) {
    kit.add("marble", box(0.1, post, 0.1), compose(M, at(dx * (w / 2 - 0.03), H + 0.15 + post / 2, dz)));
    kit.add("gold", box(0.13, 0.03, 0.13), compose(M, at(dx * (w / 2 - 0.03), top - 0.62, dz)));
  }
  const arch = (span) => { const s = new THREE.Shape([new THREE.Vector2(-span / 2, 0), ...pointedArch(span / 2 - 0.07, 0, 0.42, 8), new THREE.Vector2(span / 2, 0), new THREE.Vector2(span / 2, 0.62), new THREE.Vector2(-span / 2, 0.62)]); return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }); };
  for (const side of [-1, 1]) kit.add("marble", arch(z1 - z0 - 0.12), compose(M, at(side * (w / 2 - 0.03) + 0.035, top - 0.62, (z0 + z1) / 2 + 0.01), rotY(-Math.PI / 2)));
  for (const z of [z0 + 0.07, z1 - 0.05]) kit.add("marble", arch(w - 0.06), compose(M, at(0, top - 0.62, z - 0.035)));
  kit.add("marble", box(w + 0.16, 0.1, z1 - z0 + 0.1), compose(M, at(0, top + 0.05, (z0 + z1) / 2)));
  kit.add("gold", box(w + 0.2, 0.03, z1 - z0 + 0.14), compose(M, at(0, top + 0.115, (z0 + z1) / 2)));
  kit.add("marble", prism(0.84, 0.22), compose(M, at(0, top + 0.24, (z0 + z1) / 2)));
  kit.add("archBlue", new THREE.ConeGeometry(0.47, 1.55, 8).rotateY(Math.PI / 8), compose(M, at(0, top + 0.35 + 0.775, (z0 + z1) / 2)));
  finial(kit, 0, 0, 0, 0.62, 0, compose(M, at(0, top + 1.86, (z0 + z1) / 2)));
  // The gate at the foot.
  const gz = foot + 0.16;
  for (const side of [-1, 1]) {
    kit.add("marble", box(0.14, 2.75, 0.14), compose(M, at(side * (w / 2 + 0.05), 1.375, gz)));
    kit.add("gold", new THREE.SphereGeometry(0.075, 14, 10), compose(M, at(side * (w / 2 + 0.05), 2.82, gz)));
  }
  const gw = w + 0.1, head = new THREE.Shape([new THREE.Vector2(-gw / 2, 2.0), ...pointedArch(gw / 2 - 0.1, 2.0, 0.5, 10), new THREE.Vector2(gw / 2, 2.0), new THREE.Vector2(gw / 2, 2.72), new THREE.Vector2(0, 3.08), new THREE.Vector2(-gw / 2, 2.72)]);
  kit.add("marble", new THREE.ExtrudeGeometry(head, { depth: 0.1, bevelEnabled: false }), compose(M, at(0, 0, gz - 0.05)));
  const line = new THREE.Shape(pointedArch(gw / 2 - 0.06, 2.0, 0.55, 10)); line.holes.push(new THREE.Path(pointedArch(gw / 2 - 0.1, 2.0, 0.5, 10).reverse()));
  kit.add("gold", new THREE.ExtrudeGeometry(line, { depth: 0.12, bevelEnabled: false }), compose(M, at(0, 0, gz - 0.06)));
  finial(kit, 0, 0, 0, 0.42, 0, compose(M, at(0, 3.06, gz)));
  kit.add("shadeEdge", shadeStrip(foot + 0.4, 0.9), compose(M, at(w / 2 + 0.45, 0.024, (foot + 0.3) / 2), rotY(Math.PI / 2)));
  kit.add("shadeEdge", shadeStrip(foot + 0.4, 0.9), compose(M, at(-w / 2 - 0.45, 0.024, (foot + 0.3) / 2), rotY(-Math.PI / 2)));
}

// The kürsü: a carved timber chair on a plinth, lattice in its sides, a tall
// back with a pointed head, a cushion and three steps up to it.
function kursu(kit) {
  const K = compose(at(INTERIOR.kursu.x, FLOOR, INTERIOR.kursu.z), rotY(-Math.PI / 2));   // z of the frame towards the hall
  kit.add("timber", box(1.0, 0.16, 1.0), compose(K, at(0, 0.08, 0)));
  kit.add("timber", box(0.9, 0.72, 0.9), compose(K, at(0, 0.52, 0)));
  kit.add("gold", box(0.94, 0.03, 0.94), compose(K, at(0, 0.175, 0)));
  kit.add("timber", box(1.02, 0.07, 1.02), compose(K, at(0, 0.915, 0)));
  kit.add("runner", box(0.78, 0.09, 0.7), compose(K, at(0, 0.995, 0.06)));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const h = dz < 0 ? 1.28 : 0.52;
    kit.add("timber", box(0.08, h, 0.08), compose(K, at(dx * 0.46, 0.95 + h / 2, dz * 0.46)));
    kit.add("gold", new THREE.SphereGeometry(0.055, 12, 8), compose(K, at(dx * 0.46, 0.95 + h + 0.04, dz * 0.46)));
  }
  for (const side of [-1, 1]) {
    screenPanel(kit, compose(K, at(side * 0.46, 1.2, 0), rotY(Math.PI / 2)), 0.8, 0.4, 0.04, 0.03);
    screenPanel(kit, compose(K, at(side * 0.455, 0.52, 0), rotY(Math.PI / 2)), 0.66, 0.48, 0.035, 0.02);
  }
  const backrest = new THREE.Shape([new THREE.Vector2(-0.42, 0), new THREE.Vector2(0.42, 0), new THREE.Vector2(0.42, 1.05), ...pointedArch(0.42, 1.05, 0.5, 8).reverse().slice(1, -1), new THREE.Vector2(-0.42, 1.05)]);
  kit.add("timber", new THREE.ExtrudeGeometry(backrest, { depth: 0.06, bevelEnabled: false }), compose(K, at(0, 0.95, -0.49)));
  kit.add("gold", new THREE.SphereGeometry(0.06, 12, 8), compose(K, at(0, 2.54, -0.46)));
  for (let i = 0; i < 3; i++) kit.add("timber", box(0.6, 0.22 * (3 - i), 0.26), compose(K, at(0, 0.11 * (3 - i), 0.63 + i * 0.26)));
  kit.add("shadeSpot", new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), compose(K, at(0, 0.024, 0.2)));
}

// The back: the women's gallery on its arcade, behind a lattice balustrade;
// under it the doors, the shelves of Qur'ans and a ceiling of downlights;
// on the wall above, the names of Hasan and Husayn.
function back(kit, { entrance = false } = {}) {
  const g0 = -IX, level = GALLERY, slab = 0.3, under = level - slab, depth = EDGE - g0;
  kit.add("plaster", box(depth, slab, 2 * IZ), at(g0 + depth / 2, level - slab / 2, 0));
  kit.add("carpetPlain", box(depth - 0.3, 0.02, 2 * IZ - 0.1), at(g0 + depth / 2 - 0.1, level + 0.01, 0));
  // The arcade under its front: three arches between the piers, one in each
  // aisle, on two columns.
  const spring = FLOOR + 2.35, columns = INTERIOR.gallery.columns, face = (shape, x = EDGE) => kit.add("plaster", new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false, curveSegments: 1 }), compose(at(x, 0, 0), rotY(-Math.PI / 2)));
  const [c0, c1] = columns, cap = 0.27;
  face(arcade(-A, A, [[(-A + c0 - cap) / 2 + 0.03, (c0 - cap + A) / 2 - 0.03], [(c0 + c1) / 2, (c1 - c0) / 2 - cap], [(A + c1 + cap) / 2 - 0.03, (A - c1 - cap) / 2 - 0.03]], spring, 0.82, under));
  for (const side of [-1, 1]) {
    const from = side < 0 ? -IZ : P + HALF, to = side < 0 ? -P - HALF : IZ;
    face(arcade(from, to, [[(from + to) / 2, (to - from) / 2 - 0.08]], spring, 0.82, under));
  }
  for (const z of columns) column(kit, at(EDGE - 0.25, FLOOR, z), spring - FLOOR, 0.17);
  for (const z of columns) kit.add("shadeSpot", new THREE.PlaneGeometry(1.8, 1.8).rotateX(-Math.PI / 2), at(EDGE - 0.25, FLOOR + 0.024, z));
  // The gallery's front: Ayat al-Kursi in gold on green between the piers,
  // a moulding, and the balustrade in three runs.
  kit.add("frieze", new THREE.PlaneGeometry(2 * A - 0.1, 0.46).rotateY(Math.PI / 2), at(EDGE + 0.006, level - 0.2, 0));
  const runs = [[-IZ, -P - HALF, 3], [-A, A, 8], [P + HALF, IZ, 3]];
  for (const [z0, z1, bays] of runs) {
    const bay = (z1 - z0) / bays, x = EDGE - 0.08;
    kit.add("marble", box(0.24, 0.1, z1 - z0), at(x, level + 0.03, (z0 + z1) / 2));
    kit.add("gold", box(0.26, 0.025, z1 - z0), at(x, level - 0.03, (z0 + z1) / 2));
    for (let i = 0; i <= bays; i++) {
      kit.add("marble", box(0.13, 1.06, 0.13), at(x, level + 0.61, z0 + i * bay));
      kit.add("gold", new THREE.SphereGeometry(0.07, 12, 8), at(x, level + 1.2, z0 + i * bay));
    }
    for (let i = 0; i < bays; i++) screenPanel(kit, compose(at(x, level + 0.6, z0 + (i + 0.5) * bay), rotY(Math.PI / 2)), bay - 0.15, 0.82, 0.04, 0.03);
    kit.add("marble", box(0.19, 0.08, z1 - z0), at(x, level + 1.1, (z0 + z1) / 2));
    kit.add("gold", box(0.21, 0.022, z1 - z0), at(x, level + 1.15, (z0 + z1) / 2));
  }
  // Under the gallery: beams, downlights, shade.
  for (const z of [-P, -1.6, 1.6, P]) kit.add("plaster", box(depth - 0.5, 0.14, 0.3), at(g0 + (depth - 0.5) / 2, under - 0.07, z));
  for (let z = -8.4; z <= 8.41; z += 2.1) for (const x of [g0 + 1.3, g0 + 3.2]) {
    kit.add("downlight", new THREE.CircleGeometry(0.085, 16), compose(at(x, under - 0.006, z), rotX(Math.PI / 2)));
    kit.add("gold", new THREE.RingGeometry(0.085, 0.11, 20), compose(at(x, under - 0.005, z), rotX(Math.PI / 2)));
  }
  kit.add("shade", new THREE.PlaneGeometry(depth - 0.4, 2 * IZ).rotateX(-Math.PI / 2), at(g0 + (depth - 0.4) / 2, FLOOR + 0.026, 0));
  kit.add("shadeEdge", shadeStrip(2 * IZ, 1.6), compose(at(EDGE + 0.4, FLOOR + 0.028, 0), rotY(Math.PI / 2)));
  // The doors, and the shelves of Qur'ans between them.
  for (const z of [-4.6, 4.6]) {
    const head = new THREE.Shape([new THREE.Vector2(-1.12, 0), new THREE.Vector2(1.12, 0), new THREE.Vector2(1.12, 0.34), new THREE.Vector2(0, 0.7), new THREE.Vector2(-1.12, 0.34)]);
    kit.add("marble", new THREE.ExtrudeGeometry(head, { depth: 0.07, bevelEnabled: false }), compose(at(g0, FLOOR + HALL_DOOR.height + 0.08, z), rotY(Math.PI / 2)));
    kit.add("gold", box(0.09, 0.05, 2.3), at(g0 + 0.045, FLOOR + HALL_DOOR.height + 0.06, z));
    for (const side of [-1, 1]) kit.add("marble", box(0.07, HALL_DOOR.height + 0.06, 0.14), at(g0 + 0.035, FLOOR + (HALL_DOOR.height + 0.06) / 2, z + side * (HALL_DOOR.width / 2 + 0.07)));
    if (entrance && Math.abs(z - HALL_DOOR.z) < 0.01) {
      // The way in stands open: its two leaves swung back into the hall, the
      // one flat against the wall, the other as far as the bookshelf beside
      // it lets it (30° short of the wall); the doorway's reveals lined.
      const leaf = HALL_DOOR.width / 2, open = Math.PI / 6, y = FLOOR + HALL_DOOR.height / 2, w0 = -L + T / 2;
      kit.add("timber", box(0.05, HALL_DOOR.height, leaf), at(g0 + 0.1, y, z - HALL_DOOR.width / 2 - leaf / 2 - 0.15));
      kit.add("timber", box(0.05, HALL_DOOR.height, leaf), compose(at(g0 + 0.1 + (leaf / 2) * Math.sin(open), y, z + HALL_DOOR.width / 2 + 0.15 + (leaf / 2) * Math.cos(open)), rotY(open)));
      for (const side of [-1, 1]) kit.add("marble", box(T + 0.03, HALL_DOOR.height, 0.04), at(w0, FLOOR + HALL_DOOR.height / 2, z + side * (HALL_DOOR.width / 2 - 0.02)));
      kit.add("marble", box(T + 0.03, 0.04, HALL_DOOR.width), at(w0, FLOOR + HALL_DOOR.height - 0.02, z));
      kit.add("marble", box(T + 0.03, 0.02, HALL_DOOR.width), at(w0, FLOOR + 0.01, z));
      continue;
    }
    for (const side of [-1, 1]) {
      kit.add("timber", box(0.07, HALL_DOOR.height, HALL_DOOR.width / 2 - 0.01), at(g0 + 0.035, FLOOR + HALL_DOOR.height / 2, z + side * HALL_DOOR.width / 4));
      kit.add("gold", box(0.03, 0.3, 0.03), at(g0 + 0.09, FLOOR + 1.1, z + side * 0.1));
      // Two raised panels on each leaf, lined in gold.
      for (const y of [0.72, 1.78]) {
        kit.add("timber", box(0.03, 0.72, HALL_DOOR.width / 2 - 0.3), at(g0 + 0.08, FLOOR + y, z + side * HALL_DOOR.width / 4));
        for (const dy of [-0.38, 0.38]) kit.add("gold", box(0.02, 0.018, HALL_DOOR.width / 2 - 0.26), at(g0 + 0.085, FLOOR + y + dy, z + side * HALL_DOOR.width / 4));
      }
    }
  }
  for (const z of [-7.9, -1.6, 1.6, 7.9]) {
    kit.add("timber", box(0.4, 2.05, 2.3), at(g0 + 0.2, FLOOR + 1.025, z));
    kit.add("timber", box(0.46, 0.08, 2.4), at(g0 + 0.23, FLOOR + 2.09, z));
    kit.add("gold", box(0.47, 0.02, 2.41), at(g0 + 0.235, FLOOR + 2.04, z));
    for (let k = 0; k < 4; k++) {
      const shelf = new THREE.PlaneGeometry(2.1, 0.3), uv = shelf.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.1 + z * 0.37 + k * 0.29, uv.getY(i));
      kit.add("books", shelf, compose(at(g0 + 0.405, FLOOR + 0.36 + k * 0.44, z), rotY(Math.PI / 2)));
      kit.add("shadow", box(0.012, 0.11, 2.1), at(g0 + 0.4, FLOOR + 0.57 + k * 0.44, z));
    }
  }
  // The calligraphy panels on the back wall, above the gallery.
  const B = inside("back");
  [[-3.4, 4], [3.4, 5]].forEach(([x, i]) => {
    kit.add(`levha${i}`, new THREE.CircleGeometry(0.85, 48), B(x, level + 2.9, 0.04));
    kit.add("gold", new THREE.TorusGeometry(0.87, 0.035, 8, 48), B(x, level + 2.9, 0.04));
  });
}

// The chandelier under the dome: two gold rings of lattice, one inside and
// above the other, hung with glass lamps, a great globe at the heart, on eight
// chains from a boss in the dome's crown; and lanterns in the aisles.
function chandelier(kit) {
  const hang = FLOOR + 4.9, crown = DOME + INTERIOR.domeRise - 0.1;
  for (const [r, y, h, n] of [[3.3, hang, 0.4, 28], [2.0, hang + 0.85, 0.32, 16]]) {
    const band = new THREE.CylinderGeometry(r, r, h, 72, 1, true), uv = band.attributes.uv;
    // The lattice at twice the density of the wall screens: finer at this size.
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4 * Math.PI * r, uv.getY(i) * h * 2);
    kit.add("screen", band, at(0, y, 0));
    for (const dy of [-h / 2, h / 2]) kit.add("gold", new THREE.TorusGeometry(r, 0.035, 8, 96), compose(at(0, y + dy, 0), rotX(Math.PI / 2)));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, drop = 0.3 + (k % 2) * 0.28;
      lamp(kit, Math.cos(a) * r, y - h / 2 - drop - 0.31, Math.sin(a) * r, 1, drop);
    }
  }
  // Spokes between the rings, the globe, and the chains.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, from = new THREE.Vector3(Math.cos(a) * 3.3, hang + 0.2, Math.sin(a) * 3.3), mid = new THREE.Vector3(Math.cos(a) * 2.0, hang + 1.01, Math.sin(a) * 2.0), top = new THREE.Vector3(0, crown, 0);
    for (const [p, q, radius] of [[from, mid, 0.012], [mid, top, 0.009]]) {
      const dir = q.clone().sub(p), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      kit.add("gold", cylinder(radius, radius, dir.length(), 4), compose(at((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), m4().makeRotationFromQuaternion(turn)));
    }
  }
  kit.add("bulb", new THREE.SphereGeometry(0.34, 32, 24), at(0, hang + 0.45, 0));
  kit.add("gold", cylinder(0.1, 0.2, 0.14, 24), at(0, hang + 0.86, 0));
  kit.add("gold", cylinder(0.05, 0.12, 0.2, 16), at(0, hang + 0.06, 0));
  kit.add("gold", cylinder(0.018, 0.018, crown - hang - 0.9, 6), at(0, (crown + hang + 0.9) / 2, 0));
  // Lanterns in the aisles, higher over the gallery.
  for (const [x, z] of [[7.6, 7.3], [7.6, -7.3], [7.7, 3.5], [7.7, -3.5], [0, 7.4], [0, -7.4], [-7.6, 7.3], [-7.6, -7.3], [-7.6, 0]]) {
    const y = x < EDGE ? GALLERY + 2.75 : FLOOR + 5.2, top = ceilingAt(x, z);
    kit.add("gold", cylinder(0.006, 0.006, top - y - 0.9, 3), at(x, (top + y + 0.9) / 2, z));
    lamp(kit, x, y, z, 2.1, 0.26);
  }
}

// Qur'an stands on the carpet.
function details(kit) {
  for (const [x, z] of INTERIOR.stands) {
    const frame = compose(at(x, FLOOR, z), rotY(-Math.PI / 2));
    for (const s of [-1, 1]) kit.add("timber", box(0.34, 0.5, 0.02), compose(frame, at(0, 0.2, 0), rotX(s * 0.62)));
    kit.add("books", box(0.24, 0.03, 0.17), compose(frame, at(0, 0.38, -0.06), rotX(-0.62)));
    kit.add("shadeSpot", new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), compose(frame, at(0, 0.024, 0)));
  }
}

// `entrance: true`: the hall door of the way in stands open (see
// buildMosque in lib/mosqueModelBuilding.js).
export function buildInterior(materials, { entrance = false } = {}) {
  const kit = new Kit(), over = new Kit();
  floor(kit, { entrance });
  supports(kit);
  walls(kit);
  qibla(kit);
  back(kit, { entrance });
  chandelier(kit);
  details(kit);
  vaulting(over);
  const Q = inside(qiblaWall().name), p = new THREE.Vector3();
  return {
    group: kit.meshes(materials, { name: "Interior" }),
    vault: over.meshes(materials, { name: "Vault" }),
    // Warm light where the chandelier hangs and before the mihrab, a fill
    // under the gallery, and one high in the dome.
    lights: [
      { position: [0, FLOOR + 4.4, 0], colour: 0xffe2b0, intensity: 120, distance: 17 },
      { position: p.setFromMatrixPosition(Q(0, FLOOR + 3.0, 2.6)).toArray(), colour: 0xffd9a0, intensity: 50, distance: 10 },
      { position: [-7.4, FLOOR + 2.3, 0], colour: 0xffe8c8, intensity: 30, distance: 11 },
      { position: [0, RING - 0.6, 0], colour: 0xfff1dc, intensity: 42, distance: 15 }
    ]
  };
}
