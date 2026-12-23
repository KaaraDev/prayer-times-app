// Der Vorplatz zwischen Moschee, Kulturgebäude und Straße: Grün, Hecken,
// Mauer, Brunnen, Fahrräder und Autos, dazu die Bäume, die den Blick rahmen
// und die Nachbarhäuser verdecken. Koordinaten in Metern auf dem Grundstück.
import * as THREE from "three";
import { Kit, box } from "./lib/mosqueModelBuilding.js";
import { ANNEX, GROUNDS, HALL, HEDGE, PARKING, parkingBays, placement } from "./lib/mosqueModelPlan.js";
import { parkCars } from "./cars.js";
import { hedgePiece, reseed } from "./trees.js";

const place = placement(), mosque = new THREE.Matrix4().makeRotationY(place.angle).setPosition(place.centre[0], 0, place.centre[1]);
const M = (x, z) => { const p = new THREE.Vector3(x, 0, z).applyMatrix4(mosque); return [p.x, p.z]; };
const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
// Punkte im Raster des Parkplatzes: `u` entlang der Front des Kulturgebäudes, `n` von ihr weg
const G = .429, grid = (u, n) => [u * Math.cos(G) + n * Math.sin(G), -u * Math.sin(G) + n * Math.cos(G)];

// Bäume: [x, z, Größe]
export const TREES = [
  // zwischen Kulturgebäude und Moschee
  [...grid(41, -25), 1.35], [...grid(47, -28), 1.45], [...grid(52.5, -24.5), 1.35], [...grid(41, -40), 1.8], [...grid(47.5, -41), 1.7], [...grid(54, -40), 1.8], [...grid(60, -38), 1.7],
  // hinter dem Kulturgebäude
  [...grid(-17, -51), 2.2], [...grid(-6, -52), 2.35], [...grid(5, -49), 2.3], [...grid(14, -48), 2.2], [...grid(23, -47), 2.2], [...grid(32, -47), 2.2],
  // westlich vom Platz
  [-38, -4, 1.5], [-40, -14, 1.6], [-39, -25, 1.5], [-42, 6, 1.5], [-46, -20, 1.8], [-47, -8, 1.8],
  // an der Straße, sie werfen ihre Schatten auf den Platz
  [-33, 13, 1.5], [-23, 18, 1.6],
  // jenseits der Kreuzung
  [24, 27, 1.3], [33, 28, 1.5], [42, 28, 1.5], [72, 16, 1.8], [78, 4, 1.7], [73, -10, 1.6], [76, -24, 1.8], [70, -36, 1.6], [66, -50, 1.7], [58, -62, 1.8], [84, 22, 2], [90, 8, 2], [90, -14, 2], [88, -34, 2], [80, -52, 2],
];

// Autos: [Reihe in PARKING, Platz, Art, Farbe]
const CARS = [
  [2, 1, "saloon", 0x3a4148], [2, 5, "suv", 0x9aa1a6], [2, 8, "saloon", 0x14181c], [2, 9, "suv", 0x7d3a22], [3, 1, "saloon", 0xc9ccce],
  [4, 1, "suv", 0x23364f], [4, 4, "suv", 0xe9e9e6], [0, 0, "saloon", 0xd8dadb], [0, 2, "suv", 0x2b3036], [1, 1, "suv", 0xe4e4e0], [1, 2, "saloon", 0x4c545a],
];

function bike(kit, matrix, key) {
  const add = (material, g, m) => kit.add(material, g, matrix.clone().multiply(m)), tube = (a, b, r = .017) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p); add(key, new THREE.CylinderGeometry(r, r, d.length(), 6), new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).setPosition(p.addScaledVector(d, .5))); };
  for (const x of [-.52, .52]) { add("rubberSeat", new THREE.TorusGeometry(.33, .02, 6, 28), at(x, .35, 0)); for (let i = 0; i < 6; i++) add("steel", new THREE.CylinderGeometry(.003, .003, .64, 3).rotateZ(i * Math.PI / 6), at(x, .35, 0)); }
  tube([-.52, .35, 0], [-.1, .3, 0]); tube([-.52, .35, 0], [-.2, .8, 0]); tube([-.1, .3, 0], [-.22, .86, 0]); tube([-.1, .3, 0], [.36, .8, 0]); tube([-.2, .8, 0], [.34, .86, 0]); tube([.52, .35, 0], [.33, .98, 0]); tube([.33, .98, -.26], [.33, .98, .26], .013);
  add("rubberSeat", box(.24, .05, .13), at(-.24, .9, 0));
}

// Sechseckiger Brunnen für die Waschung mit Schieferdach
function fountain(kit, [x, z]) {
  const y = .2, six = Array.from({ length: 6 }, (_, i) => i * Math.PI / 3), add = (key, g, a, r, h) => kit.add(key, g, at(x + Math.sin(a) * r, y + h, z + Math.cos(a) * r, a));
  kit.add("paving", new THREE.CylinderGeometry(2.6, 2.6, .2, 6), at(x, .1, z)); kit.add("white", new THREE.CylinderGeometry(.95, .95, 2.5, 6), at(x, y + 1.25, z));
  for (const a of six) {
    const face = a + Math.PI / 6; add("granite", box(.62, 1.9, .06), face, .82, 1.2); add("marble", box(.95, .5, .42), face, 1.02, .3); add("brass", new THREE.CylinderGeometry(.025, .025, .18, 8).rotateX(Math.PI / 2), face, .95, .95);
    add("white", box(.2, 2.5, .2), a, 1.62, 1.25); add("fascia", box(1.95, .2, .14), face, 1.68, 2.52);
  }
  kit.add("slate", new THREE.ConeGeometry(2.35, .95, 6, 1), at(x, y + 3.05, z)); kit.add("gold", new THREE.SphereGeometry(.09, 16, 12), at(x, y + 3.58, z));
}

const lawn = (ring, y, material) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), material); m.position.y = y; m.receiveShadow = true; return m; };

export function buildForecourt(mats, leafMaterial) {
  const group = new THREE.Group(), kit = new Kit(); group.name = "Vorplatz";
  // Grün: Garten am Brunnen und neben dem Kulturgebäude
  const garden = [grid(10, 1.4), grid(10, 11), [19.8, 9.4], [25.5, 3.2], M(-16.5, 12.8)], corner = [grid(37.6, -20), grid(53, -20), grid(53, -36), grid(37.6, -36)];
  group.add(lawn(garden, .125, mats.lawn), lawn(corner, .1, mats.lawn));
  fountain(kit, M(...GROUNDS.fountain.centre));
  // Mauer hinter dem Garten
  { const [x, z] = grid(45, -36.2); kit.add("corten", box(17, 2.5, .22), at(x, 1.25, z, G)); kit.add("blackFrame", box(17.1, .08, .3), at(x, 2.53, z, G)); }

  // Hecken: dunkler Kern, darüber Blätter; auch auf der Hecke an der Straße
  reseed(77); const piece = hedgePiece(), spots = [], walk = (path, core = true) => { for (let i = 0; i + 1 < path.length; i++) { const [a, b] = [path[i], path[i + 1]], d = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(...d), n = Math.max(1, Math.round(len)), turn = Math.atan2(d[0], d[1]); if (core) kit.add("hedgeCore", box(.7, .92, len + .5), at((a[0] + b[0]) / 2, .46, (a[1] + b[1]) / 2, turn)); for (let k = 0; k < n; k++) spots.push([a[0] + d[0] * (k + .5) / n, a[1] + d[1] * (k + .5) / n, turn, len / n]); } };
  walk([grid(10, 10.6), grid(10, 1.4), grid(19.5, 1.4)]); walk([grid(38, -34.8), grid(38, -20.4), grid(52.6, -20.4), grid(52.6, -35)]); walk([grid(38, -34.8), grid(52, -34.8)]); walk(HEDGE, false);
  const hedges = new THREE.InstancedMesh(piece, leafMaterial, spots.length), o = new THREE.Object3D(); spots.forEach(([x, z, turn, len], i) => { o.position.set(x, .1, z); o.rotation.y = turn + (i % 2) * Math.PI; o.scale.set(1, .95 + .1 * ((i * .618) % 1), len * 1.08); o.updateMatrix(); hedges.setMatrixAt(i, o.matrix); });
  hedges.castShadow = hedges.receiveShadow = true; hedges.computeBoundingSphere(); group.add(hedges);

  // Fahrräder neben dem Eingang
  const wall = -HALL.length / 2 - ANNEX.depth; ["bikeRed", "blackFrame", "steel", "bikeTeal", "blackFrame", "bikeRed"].forEach((key, i) => { const [x, z] = M(wall - 1.7, 4.9 + i * .62); bike(kit, at(x, .16, z, place.angle + .12 * ((i * .618) % 1)), key); });
  for (let i = 0; i < 6; i++) { const [x, z] = M(wall - 1.15, 5.2 + i * .62); kit.add("steel", new THREE.TorusGeometry(.36, .022, 6, 18, Math.PI), at(x, .16, z, place.angle)); }

  const flat = (color, roughness = .8) => new THREE.MeshStandardMaterial({ color, roughness });
  group.add(kit.meshes({ ...mats, corten: flat(0x5f3d2c, .9), hedgeCore: flat(0x12200c, 1), slate: flat(0x4a5768, .6), rubberSeat: flat(0x17181a), bikeRed: flat(0x8f2a2c, .35), bikeTeal: flat(0x1c7a80, .35) }, { name: "Vorplatz" }));

  const bays = parkingBays();
  group.add(parkCars(CARS.map(([row, index, kind, paint], i) => { const bay = bays.find((b) => b.row === row && b.index === index), lengthwise = bay.width > bay.depth; return { x: bay.centre[0], z: bay.centre[1], kind, paint, turn: bay.angle + (lengthwise ? 0 : Math.PI / 2 * (PARKING[row].aisle || 1)) + ((i * .37) % .06) - .03 }; }), mats.carShadow));
  return group;
}
