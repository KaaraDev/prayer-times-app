// Die Straßenbrücke hinter der Moschee: ein Bogen aus hellem Sandstein mit
// durchbrochener Brüstung, Pfeilern und Laternen. Frei gestaltet, nur Ort,
// Länge und Breite stammen aus der Karte (data/umgebung.json).
//
// Rahmen: x entlang der Fahrbahn (0 bis LENGTH), z quer dazu, +z flussabwärts
// (die Seite, die man vom Vorplatz aus sieht), y in Metern wie im Gelände.
import * as THREE from "three";
import { Kit, box } from "./lib/mosqueModelBuilding.js";

const FROM = [69.4, 20.4], TO = [85.7, 29.4], LENGTH = Math.hypot(TO[0] - FROM[0], TO[1] - FROM[1]);
const D = [(TO[0] - FROM[0]) / LENGTH, (TO[1] - FROM[1]) / LENGTH];
const frame = new THREE.Matrix4().makeBasis(new THREE.Vector3(D[0], 0, D[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-D[1], 0, D[0])).setPosition(FROM[0], 0, FROM[1]);

// Fahrbahn: fast eben von Ufer zu Ufer, in der Mitte leicht gewölbt
const START = -1.95, END = -.9, RISE = .4;
const level = (x) => { const t = Math.min(1, Math.max(0, x / LENGTH)); return START + (END - START) * t + RISE * .5 * (1 - Math.cos(2 * Math.PI * t)); };

const EDGE = 5.95, FOOT = -9.5; // Mitte der Brüstung, Unterkante aller Mauern
const ARCH = { x: 10.2, half: 5.2, spring: -6.2, crown: -2.05 };
// Die Straße knickt an beiden Enden ab, darum ist die vordere Seite kürzer
const SIDES = [{ z: EDGE, from: 1.1, to: LENGTH - 1.15 }, { z: -EDGE, from: -1.1, to: LENGTH + 1.15 }];
const WINGS = [
  { x: 1.1, z: EDGE, dir: [-.935, .355], length: 9 }, { x: -1.1, z: -EDGE, dir: [-.935, .355], length: 3.2 },
  { x: LENGTH - 1.15, z: EDGE, dir: [.927, .374], length: 8 }, { x: LENGTH + 1.15, z: -EDGE, dir: [.927, .374], length: 5 },
];
const LANTERNS = SIDES.flatMap(({ z, from, to }) => [from, ARCH.x, to].map((x) => [x, z]));
const LANTERN_Y = 2.95; // Licht über der Fahrbahn

// Trägt die Brücke in die Straßen ein, bevor das Gelände gebaut wird
export function levelBridge(data) {
  // Die Karte zeichnet sie von TO nach FROM
  data.streets.find((w) => w.bridge && w.points.at(-1)[0] === FROM[0] && w.points[0][0] === TO[0]).deck = (t) => level((1 - t) * LENGTH);
}

const world = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(frame);
export const bridgeLights = {
  lanterns: LANTERNS.filter(([x, z]) => z > 0 || x === ARCH.x).map(([x, z]) => [world(x, level(x) + LANTERN_Y, z * .97), world(x, level(x), z * .8)]),
  face: [world(7, -5.6, 15), world(9.8, -2.6, EDGE)],
};

// Quader in Reihen, 4 x 2,56 m
function ashlar() {
  const W = 1024, H = 655, rows = 8, h = H / rows, make = () => Object.assign(document.createElement("canvas"), { width: W, height: H });
  const c = make(), b = make(), g = c.getContext("2d"), q = b.getContext("2d");
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#8d8069"; g.fillRect(0, 0, W, H); q.fillStyle = "#000"; q.fillRect(0, 0, W, H);
  for (let r = 0; r < rows; r++) {
    const cuts = [0]; while (cuts.at(-1) < W - 260) cuts.push(cuts.at(-1) + 130 + rnd() * 110); cuts.push(W);
    const shift = rnd() * 120;
    for (let i = 0; i < cuts.length - 1; i++) {
      const v = 196 + rnd() * 34, warm = rnd() * 14, tone = `rgb(${v + 8},${v - 6 - warm * .4},${v - 34 - warm})`, height = 150 + rnd() * 90;
      for (const o of [0, -W]) {
        const x = cuts[i] + shift + o + 2, w = cuts[i + 1] - cuts[i] - 4;
        g.fillStyle = tone; g.fillRect(x, r * h + 2, w, h - 4);
        q.fillStyle = `rgb(${height},${height},${height})`; q.fillRect(x, r * h + 2, w, h - 4);
      }
    }
  }
  const d = g.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { const n = (rnd() - .5) * 16; for (let k = 0; k < 3; k++) d.data[i + k] += n; } g.putImageData(d, 0, 0);
  const texture = (canvas, colour) => { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 4, 1 / 2.56); t.anisotropy = 16; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: texture(c, true), bumpMap: texture(b, false) };
}

const extrude = (shape, z0, z1) => new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, z0);
const outline = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const steps = (from, to, size = .5) => { const n = Math.max(1, Math.ceil((to - from) / size)); return Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); };
// Streifen, der einer Höhenlinie folgt
const strip = (from, to, lo, hi, line = level) => { const xs = steps(from, to); return outline([...xs.map((x) => [x, line(x) + lo]), ...xs.reverse().map((x) => [x, line(x) + hi])]); };

function pier(kit, matrix, y, size, height, foot) {
  const put = (key, g, at, turn = 0) => kit.add(key, g.rotateY(turn).translate(0, at, 0), matrix.clone());
  put("ashlar", box(size, height + y - foot, size), (height + y + foot) / 2);
  put("dressed", box(size + .2, .16, size + .2), y + height + .08);
  put("dressed", new THREE.ConeGeometry((size + .12) * Math.SQRT1_2, .22, 4), y + height + .27, Math.PI / 4);
}

function lantern(kit, matrix, y) {
  const put = (key, g, at) => kit.add(key, g.translate(0, y + at, 0), matrix.clone());
  put("iron", new THREE.CylinderGeometry(.09, .13, .22, 12), .05); put("iron", new THREE.CylinderGeometry(.045, .06, .85, 10), .5);
  put("iron", new THREE.CylinderGeometry(.24, .1, .1, 6), .94);
  put("light", new THREE.CylinderGeometry(.27, .2, .52, 6), 1.25);
  for (let i = 0; i < 6; i++) { const a = (i + .5) * Math.PI / 3 - Math.PI / 6; kit.add("iron", new THREE.CylinderGeometry(.018, .018, .54, 5).translate(.24 * Math.sin(a), y + 1.25, .24 * Math.cos(a)), matrix.clone()); }
  put("iron", new THREE.ConeGeometry(.38, .3, 6), 1.66); put("gold", new THREE.SphereGeometry(.06, 12, 8), 1.86);
}

// `road` ist die Höhe der Straße im Gelände, für die Flügelmauern
export function buildBridge(mats, road) {
  const kit = new Kit(), at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), { x: cx, half, spring, crown } = ARCH, tall = crown - spring;
  const inner = (a) => [cx + half * Math.cos(a), spring + tall * Math.sin(a)];
  const outer = (a, by) => { const [x, y] = inner(a), n = [Math.cos(a) / half, Math.sin(a) / tall], l = Math.hypot(...n); return [x + n[0] / l * by, y + n[1] / l * by]; };
  const turns = Array.from({ length: 41 }, (_, i) => Math.PI * (1 - i / 40));

  for (const { z, from, to } of SIDES) {
    const s = Math.sign(z), face = (a, b) => (s > 0 ? [z + a, z + b] : [z - b, z - a]), xs = steps(from, to);
    // Stirnmauer mit dem Bogen
    kit.add("ashlar", extrude(outline([[from, FOOT], [cx - half, FOOT], ...turns.map(inner), [cx + half, FOOT], [to, FOOT], ...xs.reverse().map((x) => [x, level(x) - .1])]), ...face(-.4, .1)));
    // Keilsteine
    const count = 19;
    for (let i = 0; i < count; i++) {
      const key = i === (count - 1) / 2, a = Math.PI * i / count + .008, b = Math.PI * (i + 1) / count - .008, deep = key ? .85 : .6;
      kit.add(i % 2 ? "dressed" : "dressedDark", extrude(outline([inner(a), outer(a, deep), outer(b, deep), inner(b)]), ...face(-.1, key ? .3 : .2)));
    }
    // Gesims, Brüstung mit Rundbögen, Abdeckung
    kit.add("dressed", extrude(strip(from, to, -.3, .1), ...face(-.24, .26)));
    for (const [a, b] of [[from + .4, cx - .35], [cx + .35, to - .4]]) {
      const wall = strip(a, b, .1, 1.02), n = Math.floor((b - a - .3) / 1.3), pitch = (b - a) / n, r = .38;
      for (let i = 0; i < n; i++) { const x = a + (i + .5) * pitch, y = level(x) + .27, hole = new THREE.Path(); hole.moveTo(x - r, y); hole.lineTo(x + r, y); hole.lineTo(x + r, y + .22); hole.absarc(x, y + .22, r, 0, Math.PI, false); hole.lineTo(x - r, y); wall.holes.push(hole); }
      kit.add("dressed", extrude(wall, z - .15, z + .15));
      kit.add("dressed", extrude(strip(a, b, 1.02, 1.17), z - .27, z + .27));
    }
    for (const x of [from, to]) pier(kit, at(x, 0, z), level(x), .85, 1.4, FOOT);
    pier(kit, at(cx, 0, z), level(cx), .7, 1.4, level(cx) - .3);
  }
  for (const [x, z] of LANTERNS) lantern(kit, at(x, 0, z), level(x) + 1.76);
  // Gewölbe
  kit.add("ashlar", extrude(outline([...turns.map(inner), ...turns.slice().reverse().map((a) => outer(a, .3))]), -EDGE + .3, EDGE - .3));

  // Flügelmauern entlang der Straße
  for (const { x, z, dir, length } of WINGS) {
    const matrix = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dir[1], 0, dir[0])).setPosition(x, 0, z);
    const ys = steps(0, length, 1).map((t) => { const p = world(x + dir[0] * t, 0, z + dir[1] * t); return road(p.x, p.z); });
    const line = (t) => { const f = t / length * (ys.length - 1), i = Math.min(ys.length - 2, Math.floor(f)); return ys[i] + (ys[i + 1] - ys[i]) * (f - i) + .85 - .35 * t / length; };
    kit.add("ashlar", extrude(strip(0, length, -5.5, 0, line), -.2, .2), matrix.clone());
    kit.add("dressed", extrude(strip(0, length, 0, .14, line), -.29, .29), matrix.clone());
    pier(kit, matrix.clone().multiply(at(length, 0, 0)), line(length), .6, .2, line(length) - 5.5);
  }

  // An den Knicken klafft zwischen den geraden Stücken außen ein Keil, den Gehweg und Fahrbahn füllen
  for (const [x, y, turn] of [[0, START, .39], [LENGTH, END, -.41]]) for (const [key, r, lift] of [["walk", EDGE - .25, .05], ["asphalt", 3.5, .1]]) {
    const from = Math.PI / 2 + Math.min(0, turn) - .05, to = Math.PI / 2 + Math.max(0, turn) + .05, wedge = new THREE.Shape(); // Shape-y ist -z
    wedge.absarc(0, 0, r, from, to, false); wedge.lineTo(0, 0);
    kit.add(key, new THREE.ShapeGeometry(wedge).rotateX(-Math.PI / 2), at(x, y + lift, 0));
  }

  const stone = ashlar(), flat = (color, roughness, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
  const light = flat(0xfff1d6, .4, { emissive: 0xffc987, emissiveIntensity: .2 });
  const group = kit.meshes({ ...mats, ashlar: new THREE.MeshStandardMaterial({ ...stone, bumpScale: 1.6, roughness: .92 }), dressed: flat(0xd9cbb0, .85), dressedDark: flat(0xc6b594, .88), walk: flat(0x9d9a92, .9), iron: flat(0x1b2023, .45, { metalness: .5 }), light }, { name: "Brücke" });
  group.applyMatrix4(frame);
  return { group, light };
}
