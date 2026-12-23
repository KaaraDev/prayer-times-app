// The measured plan of the new mosque at Heidenheimer Straße 80: every
// dimension the 3D model on /moschee-projekt is built from, and where on the
// plot each part stands. lib/mosqueModelViewer.js turns this into geometry;
// nothing here touches three.js, so the plan can be tested on its own.
//
// Where the numbers come from. There are no construction drawings yet — the
// permit is applied for — so the building is measured off the congregation's
// design film (public/geislingen_mescid_hero.mp4), with people, doors and cars
// in the frames as the scale:
//   • the prayer hall is a rectangle whose four walls end in arcs, under a
//     cushion-shaped roof clad in grey diamond shingles (aerial frames ~1:12);
//   • the front has three tall turquoise windows either side of a niche with
//     the green emblem (~0:42): a panel in a raised frame under a shallow arch
//     with rounded shoulders and a drip moulding; the long sides have eight
//     (~1:12);
//   • a flat-roofed entrance building as wide as the hall stands against its
//     back, the Basmala band on the hall's gable above it; on its end wall,
//     from left to right, the letter و, the canopy over the glass doors with
//     five narrow windows above it, the tall letter ا, and the stair core with
//     its slot window, flush with the hall's long side (~0:52–0:56, ~1:13);
//   • the minaret rises out of the stair core: white shaft, gold balcony, green
//     lattice in gold diamonds, white spire, gold crescent (~0:58).
// The site plan follows the congregation's marking of the plot (2026-09-25):
// the hall stands on the lot of No. 76 in the south-east, its long window side
// to Heidenheimer Straße and its emblem front to the corner with
// Karl-Benz-Straße — which is the Qibla: the front faces Makkah, the mihrab
// stands behind the emblem niche, and the prayer rows run parallel to the
// front wall. The existing building at No. 82 stays whole as the culture
// building; cars come in from Heidenheimer Straße and Karl-Benz-Straße and
// park along the plot's edges.
//
// Frames. Site-local metres as in public/models/moschee/umgebung.json — x east,
// y up from the plot's ground, z south. The mosque has its own frame: +x runs
// along the hall towards the emblem front, +z across it to the south-west side
// (the minaret and playground side), origin at the hall's centre on the ground.

import { KAABA, bearingBetween } from "./qibla.js";

// The plot's own coordinates (Heidenheimer Straße 80), a few metres from where
// the prayer hall stands; close enough for the Qibla to one tenth of a degree.
export const SITE = { lat: 48.62754, lng: 9.84352 };
export const QIBLA_BEARING = bearingBetween(SITE, KAABA);
// The emblem front faces the Qibla.
export const FRONT_BEARING = QIBLA_BEARING;

export const HALL = {
  length: 21,     // front to back: nearly square, as seen from above in the film
  width: 20,      // across
  eaves: 8,       // wall height at the four corners
  endRise: 2.0,   // how far the arcs of the two short walls rise above the corners
  sideRise: 2.1,  // the same for the long walls
  crown: 0.8,     // extra lift of the roof's centre over the two crossing arcs
  fascia: 0.62,   // height of the grey band that runs along the arcs
  plinth: 0.3     // the prayer hall floor above the ground outside
};

export const ANNEX = { depth: 6.5, width: 20, offset: 0, height: 7.2, core: { width: 3.5, height: 8.6 } };

export const MINARET = {
  radius: 0.95,
  shaft: 16.4,              // top of the white shaft
  balcony: [16.4, 17.9],    // the gold şerefe
  lattice: [17.9, 21.3],    // the green section in gold diamonds
  spire: [21.5, 27.2],      // the white cone
  crescent: 28.3            // top of the gold finial
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// The height of the roof over any point of the hall, and of the top of the
// walls along its edges. u and v run from -1 to 1 along and across the hall. At
// the long walls (v = ±1) it is the long walls' arc, at the short walls
// (u = ±1) the short walls' arc, and in between the two arcs add up to a
// cushion, lifted in its middle by `crown`.
export function roofHeight(u, v, hall = HALL) {
  u = clamp(u, -1, 1); v = clamp(v, -1, 1);
  const a = 1 - u * u, b = 1 - v * v;
  return hall.eaves + hall.endRise * b + hall.sideRise * a + hall.crown * a * b;
}

// Top of a wall at a point along it, in metres from the wall's centre.
export const endWallTop = (z, hall = HALL) => roofHeight(1, z / (hall.width / 2), hall);
export const sideWallTop = (x, hall = HALL) => roofHeight(x / (hall.length / 2), 1, hall);

// The tall windows: centre along the wall, width, sill and head. Heads follow
// the arc of the wall above them, a constant distance below it, as in the film.
const tall = (at, width, top, drop, hall) => ({ at, width, sill: hall.plinth + 0.35, head: top(at, hall) - drop });
const PITCH = 2.2;

// The long sides: eight each.
export function sideWindows(hall = HALL) {
  return Array.from({ length: 8 }, (_, i) => tall((i - 3.5) * PITCH, 1.1, sideWallTop, 1.25, hall));
}

export function frontWindows(hall = HALL) {
  return [3.55, 5.55, 7.55].flatMap(offset => [-offset, offset]).sort((a, b) => a - b).map(at => tall(at, 1.02, endWallTop, 1.45, hall));
}

// The niche in the middle of the front that carries the emblem, measured
// against the front windows' 2 m pitch (~0:41): a 3.2 m panel in a 0.42 m
// raised frame, springing at 6.75 m under a shallow arch whose ends round
// down into the sides, its crown at about 7.3 m, like the heads of the
// windows beside it less a metre.
export const NICHE = { width: 3.2, spring: 6.75, rise: 0.55, depth: 0.25, frame: 0.42 };

// The exterior stills 01, 02 and 11 show roughly five tall panes per window,
// with broader spacing than the previous seven-pane approximation.
export function transoms(window, spacing = 1.6) {
  const n = Math.max(1, Math.round((window.head - window.sill) / spacing));
  return Array.from({ length: n - 1 }, (_, i) => window.sill + ((i + 1) * (window.head - window.sill)) / n);
}

// A compass bearing as a direction in the mosque frame, [x, z]: 0° of the
// frame is the front, and bearings turn from +x towards +z.
export function bearingInMosque(bearing, front = FRONT_BEARING) {
  const a = ((bearing - front) * Math.PI) / 180;
  return [Math.cos(a), Math.sin(a)];
}
export const qiblaInMosque = () => bearingInMosque(QIBLA_BEARING);

// The hall wall that faces the Qibla most nearly, and by how many degrees it
// misses it.
export function qiblaWall(bearing = QIBLA_BEARING, front = FRONT_BEARING) {
  const faces = { front: 0, west: 90, back: 180, east: 270 };
  const off = name => Math.abs(((bearing - front - faces[name]) % 360 + 540) % 360 - 180);
  const name = Object.keys(faces).reduce((best, n) => (off(n) < off(best) ? n : best));
  return { name, off: off(name) };
}

// Where the mosque stands on the plot. `angle` is the rotation about the
// vertical that turns the mosque frame's +x onto the front's direction
// (three.js rotation.y, so x → (cos, -sin)).
// On the congregation's own plan of the plot (satellite image, 2026-09-25) the
// mosque stands on the lot of No. 76, in the corner of Heidenheimer and
// Karl-Benz-Straße, with the culture building (No. 82) whole behind it. The
// hall is set as close to the middle of that lot as the street allows (3 m
// clear of the plot's edge), which leaves the forecourt before its entrance
// and the drive from Karl-Benz-Straße along its north-east side.
export const PLACEMENT = { centre: [40.25, -4.25], ground: 0 };

export function placement(front = FRONT_BEARING) {
  const b = (front * Math.PI) / 180;
  const dir = [Math.sin(b), -Math.cos(b)];   // east, south
  return { ...PLACEMENT, front: dir, angle: Math.atan2(-dir[1], dir[0]) };
}

// Mosque frame → site frame, on the ground plane.
export function toSite([x, z], place = placement()) {
  const c = Math.cos(place.angle), s = Math.sin(place.angle);
  return [place.centre[0] + x * c + z * s, place.centre[1] - x * s + z * c];
}

export function mosqueOutline(hall = HALL, annex = ANNEX) {
  const L = hall.length / 2, W = hall.width / 2;
  const a0 = -L - annex.depth, z0 = annex.offset - annex.width / 2, z1 = annex.offset + annex.width / 2;
  return {
    hall: [[-L, -W], [L, -W], [L, W], [-L, W]],
    annex: [[a0, z0], [-L, z0], [-L, z1], [a0, z1]]
  };
}

// The minaret rises out of the stair core, at the corner of the entrance
// building by the hall, on the south-west side.
export function minaretPosition(hall = HALL, annex = ANNEX) {
  return [-hall.length / 2 - 1.9, annex.offset + annex.width / 2 - annex.core.width / 2];
}

// The middle of the entrance building's end wall, beside the stair core, along
// +z: the entrance, its canopy and the five windows above are centred on it.
export const ENTRY_MID = ANNEX.offset - ANNEX.core.width / 2;

// The outdoor parts of the design, in the mosque frame: the playground beside
// the south-west wall, towards its back where the strip to the street is
// widest, the gazebo before it and the şadırvan, the fountain for wudu, behind
// it; the entrance in the middle of the entrance building's end wall, as in the
// film (~0:52, ~1:20) — its canopy (from, to across the wall, depth out from
// it, height of its underside) and the paved plaza before it; the ablution taps
// on the north-east side.
export const GROUNDS = {
  playground: { from: [-9.5, 12.6], to: [2.5, 18.5] },
  gazebo: { centre: [4.9, 13.5], radius: 2.3 },
  apron: 2.6,
  plaza: 4.5,     // paving before the end wall, within the forecourt
  fountain: { centre: [-14, 19.8], radius: 3.9 },
  ablution: { count: 6, pitch: 1.05, height: 0.95 },
  canopy: { from: ENTRY_MID - 3.95, to: ENTRY_MID + 3.95, depth: 3.6, height: 2.85 }
};

// The way in, for the walk on /veranstaltungen, which goes through the
// building rather than round it (buildMosque with `entrance: true`): the
// right-hand pair of glass doors under the canopy slides open, a lobby with the
// shoe racks fills the entrance building behind them, and the hall door under
// the women's gallery on the north-east side (lib/mosqueModelInterior.js) stands
// open into the hall. Mosque frame; heights from the ground outside.
export const ENTRY_DOOR = { z: ENTRY_MID + 1.9, width: 2.1, height: 2.05 };
export const LOBBY = { z0: -6.2, z1: 2.0, ceiling: 3.2, wall: 0.3 };
export const HALL_DOOR = { z: -4.6, width: 1.8, height: 2.5 };

// The prayer hall inside (lib/mosqueModelInterior.js), where it matters to
// anyone finding a way through it. Four piers stand `pier` metres from the
// hall's middle along both axes, each `pierHalf` to its faces; round arches
// spring from them at `spring` and carry a drum and a shallow dome over the
// square between. The women's gallery fills the back of the hall up to the
// piers' inner faces, on an arcade whose two columns stand on the piers' line.
// The minbar runs out from the Qibla wall on the minaret side of the mihrab,
// the kürsü stands on the other. Mosque frame, heights from the ground outside.
export const INTERIOR = {
  pier: 5.2, pierHalf: 0.45, spring: 5.3, drum: 0.55, domeRise: 1.75,
  gallery: { level: 3.9, columns: [-1.6, 1.6] },
  minbar: { z: 2.9, length: 5.2, width: 1.2 },
  kursu: { x: 6.85, z: -3.1 },
  // Qur'an stands on the carpet: [x, z].
  stands: [[3.6, -6.6], [3.9, -3.4], [3.9, 3.4], [3.6, 6.6], [0.57, -1.2], [0.27, 1.4]]
};
export const piers = (plan = INTERIOR) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * plan.pier, b * plan.pier]);

// The forecourt before the entrance building's end wall: FORECOURT metres of
// it, across the whole wall, stay free of the culture building (checked in
// lib/mosqueModelPlan.test.js) — the open court, drive and parking the film
// shows between the two (~0:52).
export const FORECOURT = 16;

// To leave it, the parts of the culture building towards the mosque — the old
// hall (LGL 8528) and the low wing beside the block (8522) — are taken down
// CULTURE_CUT metres back from the three-storey block's street end, in a cut
// square to the building. The block itself stays whole, its long side with
// the congregation's sign free towards the mosque, as in the film.
export const CULTURE_CUT = 8.5;
export function cultureCut(ring, community, place = placement()) {
  const c = community.centre;
  let d = [Math.cos(community.angle), Math.sin(community.angle)];
  // Along the block, away from the mosque.
  if (d[0] * (place.centre[0] - c[0]) + d[1] * (place.centre[1] - c[1]) > 0) d = [-d[0], -d[1]];
  const line = -community.length / 2 + CULTURE_CUT, side = ([x, z]) => (x - c[0]) * d[0] + (z - c[1]) * d[1] - line;
  const out = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out;
}

// Site layout, in site metres. Two ways in, as on the congregation's plan
// (2026-09-25): from Heidenheimer Straße at the plot's west corner, into the
// yard beside the culture building and the car park before it, and from
// Karl-Benz-Straße, just north of the mosque's front, into the drive along its
// north-east side. Each is a driveway across the pavement, from the plot's
// edge to the kerb, laid flush on the ground (a dropped kerb), so the
// pavement runs on past it. Plot side a, b; kerb side c, d.
export const ENTRANCES = {
  heidenheimer: [[-31, 2], [-25.71, 4.83], [-29.95, 12.77], [-35.24, 9.94]],
  karlBenz: [[60.56, -12.5], [59.81, -6.5], [64.08, -5.97], [64.83, -11.97]]
};

// The hedge along the street: one run 0.7 m inside the plot's edge, from the
// Heidenheimer Straße driveway round the corner to the Karl-Benz-Straße one,
// broken only by them (site metres).
export const HEDGE = [[-25.2, 4.3], [-15.77, 9.33], [6.05, 13.3], [29.99, 12.6], [52.71, 12.3], [57.34, 7.67], [59.04, -5.95]];

// Parking, as rows of bays: start of the row, direction of the row (radians,
// three.js rotation.y), number of bays, and which side the aisle is on (+1:
// the row's +z, `bayCorners`' second axis; -1: the other side). Bays are 5 m
// deep and 2.5 m wide (`depth`, `width` otherwise; parallel bays, 2.3 m deep
// and 6 m long, face a one-way lane 3.5 m wide); `stops` puts concrete wheel stops at
// their heads, against a wall or a fence; `kind: "accessible"` marks bays for
// disabled drivers, 3.5 m wide, blue, with the wheelchair sign.
//
// The court between the culture building, the mosque and the street is laid
// out as one car park on the grid of the culture building's cut end: a row
// against that wall, an aisle, then a double row back to back, with its own
// aisle towards the street. The aisles join both entrances and the drive
// along the mosque. The accessible bays are the first past the forecourt,
// nearest the entrance. The other rows run along the block's west wall and
// the plot's north-east and east edges.
export const PARKING = [
  { start: [-19.23, -6.01], angle: 1.9996, count: 7, aisle: -1, stops: true },   // against the culture block's west wall, in the yard by the Heidenheimer Straße entrance
  { start: [36.61, -60.63], angle: -1.047, count: 3, aisle: 1, width: 6, depth: 2.3 }, // along the plot's north-east edge, parallel to it: the lane by the old hall is too narrow for bays square to it
  { start: [52, -39.4], angle: -1.349, count: 4, aisle: 1, stops: true },         // along the east edge, beside the court
  { start: [-10.17, -15.76], angle: 0.429, count: 10, aisle: 1, stops: true },    // against the culture building's cut end, from the block's side
  { start: [-18.84, 4.36], angle: 0.429, count: 13, aisle: -1 },                  // the double row: its half facing the culture building
  { start: [-5.39, 3.71], angle: 0.429, count: 6, aisle: 1 },                     // and its half facing the street, where the strip is wide enough
  { start: [23.93, -31.35], angle: 0.429, count: 2, aisle: 1, stops: true, width: 3.5, kind: "accessible" }, // past the forecourt: the accessible bays,
  { start: [30.3, -34.26], angle: 0.429, count: 3, aisle: 1, stops: true }        // then on along the cut end, the drive from Karl-Benz-Straße as their aisle
];

export function parkingBays(rows = PARKING) {
  return rows.flatMap((row, r) => {
    const c = Math.cos(row.angle), s = Math.sin(row.angle), width = row.width || 2.5, depth = row.depth || 5;
    return Array.from({ length: row.count }, (_, i) => {
      const along = width / 2 + i * width;
      return { centre: [row.start[0] + along * c, row.start[1] - along * s], angle: row.angle, width, depth, aisle: row.aisle || 1, stops: Boolean(row.stops), kind: row.kind || "standard", row: r, index: i };
    });
  });
}

// A bay's four corners (site metres), its width along its row, its depth across.
export function bayCorners({ centre: [x, z], angle, width = 2.5, depth = 5 }) {
  const ax = [Math.cos(angle), -Math.sin(angle)], pz = [Math.sin(angle), Math.cos(angle)], h = width / 2, d = depth / 2;
  return [[-h, -d], [h, -d], [h, d], [-h, d]].map(([u, v]) => [x + u * ax[0] + v * pz[0], z + u * ax[1] + v * pz[1]]);
}

export function pointInPolygon([x, z], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

// Shortest distance from a point to a closed ring's edges.
export function distanceToRing([x, z], ring) {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return best;
}

// Sutherland–Hodgman: the part of a polygon inside a convex ring (both as
// [x, z] lists, either winding). Used to keep lawns and paving on the plot.
export function clipToConvex(polygon, ring) {
  const area = ring.reduce((sum, [x0, z0], i) => { const [x1, z1] = ring[(i + 1) % ring.length]; return sum + x0 * z1 - x1 * z0; }, 0);
  const sign = Math.sign(area) || 1;
  let out = polygon.slice();
  for (let i = 0; i < ring.length && out.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const side = ([x, z]) => sign * ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]));
    const input = out; out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j], q = input[(j + 1) % input.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
}
