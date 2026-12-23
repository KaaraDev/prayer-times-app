// Der dreigeschossige Kopfbau des Kulturgebäudes am Anfang des Grundstücks,
// nach dem Modell im Projekt `mescid-website`: helle Fassade mit großen
// Fenstern, zur Straße hin der dunkle Klinkerbau mit Schild auf beiden
// Seiten, Eingang mit Vordach und Loggien mit Brüstungen aus Terrakotta.
//
// Rahmen: x von der Straße weg, z zum Vorplatz und zur Moschee, y nach oben,
// Ursprung unten in der Mitte. Maße aus data/umgebung.json (`community`).
import * as THREE from "three";
import { box } from "./lib/mosqueModelBuilding.js";

export const HEADHOUSE = { length: 26.94, depth: 8.98, height: 11.33 };
const HX = HEADHOUSE.length / 2, HZ = HEADHOUSE.depth / 2, H = HEADHOUSE.height, GROUND = 3.9, STOREY = (H - GROUND - .3) / 2;
const BRICK = 7.4, PROUD = .25, THICK = .3;
const FLOORS = [0, GROUND, GROUND + STOREY];

const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);

// Räume hinter den Scheiben: Boden, Wände, Decke mit Leuchte, je Fenster aus
// dem Blickwinkel berechnet. `uv` ist die Lage in Metern im Raum, dazu je
// Raum 100 Meter in x, damit jeder seine eigene Farbe und sein Licht hat.
export function roomGlass(uLight) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x05080a, roughness: .04, ior: 1.7, envMapIntensity: 1.25 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uLight = uLight;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRoom; varying vec3 vAt, vOut;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvRoom = uv; vAt = (modelMatrix * vec4(transformed, 1.)).xyz; vOut = normalize(mat3(modelMatrix) * normal);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec2 vRoom; varying vec3 vAt, vOut; uniform float uLight;
      float pick(float n) { return fract(sin(n * 91.7 + 3.1) * 4375.85); }
      vec3 room() {
        float id = floor(vRoom.x / 100. + .5); vec2 p = vec2(vRoom.x - id * 100., vRoom.y);
        vec3 N = normalize(vOut), T = cross(vec3(0., 1., 0.), N), D = normalize(vAt - cameraPosition), d = vec3(dot(D, T), D.y, min(dot(D, N), -.02));
        const float W = 1.65, C = 3.1, L = 4.6;
        float tx = ((d.x > 0. ? W : -W) - p.x) / d.x, ty = ((d.y > 0. ? C : 0.) - p.y) / d.y, tz = -L / d.z, t = min(tz, min(tx, ty));
        vec3 q = vec3(p, 0.) + d * t, wall = mix(vec3(.62, .55, .44), mix(vec3(.30, .47, .45), vec3(.55, .36, .22), step(.6, pick(id + 7.))), step(.45, pick(id + 2.))), c;
        if (t == ty) c = d.y > 0. ? vec3(.8, .78, .73) : vec3(.34, .22, .13);
        else if (t == tz) { c = wall; float s = pick(id + 4.);
          if (s < .5) { vec2 r = abs(q.xy - vec2(.1, 1.75)) - vec2(.95, .55); if (max(r.x, r.y) < 0.) c = max(r.x, r.y) > -.05 ? vec3(.42, .27, .15) : vec3(.06, .16, .13); }
          else if (q.y < 2.15) { float shelf = fract(q.y / .43); c = shelf < .1 ? vec3(.3, .19, .11) : mix(vec3(.12, .08, .06), mix(vec3(.45, .14, .1), vec3(.16, .3, .36), pick(floor(q.x / .09) + floor(q.y / .43) * 17.)), step(shelf, .55 + .3 * pick(floor(q.x / .09) * 3.1 + id))); } }
        else c = mix(vec3(.72, .68, .6), wall, .35);
        // Tisch vor der Rückwand
        if (t > (-2.6 - 0.) / d.z && q.y < .74 && abs((p + d.xy * (-2.6 / d.z)).x) < 1.1 && (p + d.xy * (-2.6 / d.z)).y > .66) c = vec3(.42, .29, .17);
        vec3 lamp = vec3(0., C - .05, -2.1), v = q - lamp; float on = step(.3, pick(id + 11.)), lit = 1.7 / (1. + dot(v, v) / 2.2);
        vec3 light = c * (vec3(1., .82, .6) * lit * on * uLight + vec3(.75, .87, 1.) * .1 * exp(q.z * .55));
        if (t == ty && d.y > 0. && max(abs(q.x) - .75, abs(q.z + 2.1) - .12) < 0.) light = vec3(1., .84, .62) * 3.4 * on * uLight;
        // Helle Vorhänge an den Seiten
        float edge = abs(p.x) - mix(.62, .82, pick(id + 5.)); if (edge > 0. && pick(id + 9.) > .4) light = vec3(.8, .76, .68) * (.72 + .28 * sin(p.x * 60.)) * (.34 * on * uLight * vec3(1., .82, .62) + .045);
        return light;
      }`).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += room();");
  };
  m.customProgramCacheKey = () => "head rooms";
  return m;
}

let rooms = 0;

// Eine Wand mit Fenstern: `m` stellt sie auf, `s` läuft an ihr entlang,
// außen ist z = 0. Fenster: [Mitte, Unterkante, Breite, Höhe, Boden, Teilung].
function wall(kit, key, m, s0, s1, y0, y1, windows) {
  const shape = new THREE.Shape([[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(([x, y]) => new THREE.Vector2(x, y))), put = (k, g, x, y, z) => kit.add(k, g, m.clone().multiply(at(x, y, z)));
  for (const [s, y, w, h] of windows) shape.holes.push(new THREE.Path([[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([a, b]) => new THREE.Vector2(s + a * w / 2, y + b * h))));
  kit.add(key, new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false }), m.clone().multiply(at(0, 0, -THICK)));
  for (const [s, y, w, h, floor, cols = 2, rows = 1] of windows) {
    pane(kit, m, s, y, w, h, floor, -.2);
    for (let i = 0; i <= cols; i++) put("blackFrame", box(i % cols ? .055 : .08, h, .09), s - w / 2 + i * w / cols, y + h / 2, -.17);
    for (let j = 0; j <= rows; j++) put("blackFrame", box(w, j % rows ? .055 : .08, .09), s, y + (rows === 2 && j === 1 ? .68 * h : j * h / rows), -.17);
    put("fascia", box(w + .12, .05, .3), s, y - .02, -.07);
  }
}
function pane(kit, m, s, y, w, h, floor, z) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, id = ++rooms;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - .5) * w + id * 100, uv.getY(i) * h + y - floor);
  kit.add("roomGlass", g, m.clone().multiply(at(s, y + h / 2, z)));
}

// `roofAt(x)`: Höhe des Baus, der an der Seite zur Moschee anschließt (0: keiner)
export function buildHeadhouse(kit, roofAt) {
  rooms = 0;
  const add = (key, w, h, d, x, y, z, turn) => kit.add(key, box(w, h, d), at(x, y, z, turn));
  const ax = -HX + BRICK, front = at(0, 0, HZ), back = at(0, 0, -HZ, Math.PI), north = at(HX, 0, 0, Math.PI / 2);
  // Kern: hinter den Öffnungen dunkel, trägt das Dach
  add("shadow", HEADHOUSE.length - 2.6, H - .4, HEADHOUSE.depth - 1.2, .8, H / 2 - .1, 0);
  add("membrane", HEADHOUSE.length - .4, .06, HEADHOUSE.depth - .4, 0, H + .03, 0);

  // Heller Teil: unten Putz und schmale Fenster, darüber zwei Geschosse mit großen Fenstern
  const free = (x, y) => roofAt(x) < y - .15;
  for (const [m, dir] of [[front, 1], [back, -1]]) {
    const open = (x, y) => dir < 0 || free(x, y), low = [], high = [];
    for (let x = ax + 1.7; x < HX - .9; x += 2.6) if (open(x, 1.05)) low.push([x * dir, 1.05, 1.3, 1.5, 0, 1]);
    for (let f = 1; f <= 2; f++) for (let x = ax + 1.9; x < HX - 1.2; x += 3.4) if (open(x, FLOORS[f] + .85)) high.push([x * dir, FLOORS[f] + .8, 2.2, 1.95, FLOORS[f], 2, 2]);
    const [a, b] = dir > 0 ? [ax, HX] : [-HX, -ax];
    wall(kit, "render", m.clone().multiply(at(0, 0, -.12)), a, b, 0, GROUND, low); wall(kit, "boards", m, a, b, GROUND, H, high);
  }
  const ends = []; for (let f = 1; f <= 2; f++) for (const s of [-1.9, 1.9]) ends.push([s, FLOORS[f] + .8, 1.7, 1.95, FLOORS[f], 2, 2]);
  wall(kit, "render", north.clone().multiply(at(0, 0, -.12)), -HZ, HZ, 0, GROUND, []); wall(kit, "boards", north, -HZ, HZ, GROUND, H, ends);
  // Gesims und Geschossbänder
  for (const y of [GROUND, GROUND + STOREY]) for (const z of [HZ, -HZ]) add("fascia", HEADHOUSE.length - BRICK, .14, .1, (ax + HX) / 2, y, z);
  for (const y of [GROUND, GROUND + STOREY]) add("fascia", .1, .14, HEADHOUSE.depth, HX, y, 0);
  for (const z of [HZ, -HZ]) add("fascia", HEADHOUSE.length - BRICK + .1, .4, .34, (ax + HX) / 2, H + .14, z - Math.sign(z) * .1);
  add("fascia", .34, .4, HEADHOUSE.depth + .14, HX - .1, H + .14, 0);

  // Klinkerbau an der Straße, zu beiden Seiten 25 cm vor der hellen Fassade
  const bz = HZ + PROUD, top = H + .45;
  for (const [turn, dir] of [[0, 1], [Math.PI, -1]]) {
    const m = at(0, 0, dir * bz, turn), [a, b] = dir > 0 ? [-HX, ax] : [-ax, HX], x = dir * (-HX + 2.1);
    wall(kit, "brick", m, a, b, 0, top, [1.0, GROUND + .75].map((y, i) => [x, y, .95, 2.2, FLOORS[i], 1, 2]));
    kit.add("communitySign", new THREE.PlaneGeometry(5.8, 2.9), at(-HX + BRICK / 2 + .1, H - 2.15, dir * (bz + .03), turn));
    add("brick", .3, top, PROUD + .1, ax - .15, top / 2, dir * (HZ + PROUD / 2 - .05));
  }
  // Stirnseite: Eingang links, darüber Fenster, rechts die Loggien
  const S = at(-HX, 0, 0, -Math.PI / 2), put = (key, w, h, d, s, y, z) => kit.add(key, box(w, h, d), S.clone().multiply(at(s, y, z)));
  const LOGGIA = { s: 1.25, w: 4.7, deep: 1.5 }, door = [-1.2, .12, 3.2, 2.6], shape = new THREE.Shape([[-bz, 0], [bz, 0], [bz, top], [-bz, top]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = (s, y, w, h) => shape.holes.push(new THREE.Path([[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([a, b]) => new THREE.Vector2(s + a * w / 2, y + b * h))));
  const sideWindows = [1, 2].map((f) => [-2.75, FLOORS[f] + .75, 1.35, 2.2, FLOORS[f]]);
  hole(...door); for (const [s, y, w, h] of sideWindows) hole(s, y, w, h);
  for (let f = 1; f <= 2; f++) hole(LOGGIA.s, FLOORS[f] + .1, LOGGIA.w, STOREY - .45);
  kit.add("brick", new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false }), S.clone().multiply(at(0, 0, -THICK)));
  for (const [s, y, w, h, floor] of sideWindows) {
    pane(kit, S, s, y, w, h, floor, -.2);
    for (const e of [-1, 1]) put("blackFrame", .08, h, .09, s + e * w / 2, y + h / 2, -.17);
    for (const [q, t] of [[0, .08], [.68, .055], [1, .08]]) put("blackFrame", w, t, .09, s, y + q * h, -.17);
    put("fascia", w + .12, .05, .3, s, y - .02, -.07);
  }
  for (let f = 1; f <= 2; f++) {
    const y = FLOORS[f] + .1, h = STOREY - .45, { s, w, deep } = LOGGIA;
    put("render", w, .12, deep, s, y - .06, -deep / 2); put("render", w, .1, deep, s, y + h + .05, -deep / 2);
    for (const e of [-1, 1]) put("render", .12, h, deep - THICK, s + e * (w / 2 + .06), y + h / 2, -(deep + THICK) / 2);
    for (let i = 0; i < 3; i++) pane(kit, S, s + (i - 1) * w / 3, y, w / 3, h, FLOORS[f], -deep);
    for (let i = 0; i <= 6; i++) put("blackFrame", i % 2 ? .05 : .08, h, .1, s - w / 2 + i * w / 6, y + h / 2, -deep + .04);
    for (const [q, t] of [[0, .1], [1, .1], [.72, .055]]) put("blackFrame", w, t, .1, s, y + q * h, -deep + .04);
    // Brüstung: Tafeln aus Terrakotta mit Fugen, Handlauf darüber
    for (let i = 0; i < 4; i++) put("terracotta", w / 4 - .03, .92, .06, s + (i - 1.5) * w / 4, y + .5, -.04);
    put("blackFrame", w, .05, .08, s, y + 1.04, -.04); kit.add("lamp", new THREE.CylinderGeometry(.11, .11, .04, 20), S.clone().multiply(at(s, y + h - .02, -deep / 2)));
  }
  // Eingang: Glastür unter einem Vordach, eine Stufe davor
  { const [s, y, w, h] = door; pane(kit, S, s - w / 4, y, w / 2, h, 0, -.2); pane(kit, S, s + w / 4, y, w / 2, h, 0, -.2);
    for (const q of [0, .25, .5, .75, 1]) put("blackFrame", q % .5 ? .06 : .09, h, .1, s + (q - .5) * w, y + h / 2, -.16); for (const q of [0, 1]) put("blackFrame", w, .1, .1, s, y + q * h, -.16);
    for (const q of [-.1, .1]) put("steel", .035, 1.1, .05, s + q, 1.25, -.08);
    put("fascia", 4.8, .2, 1.9, s, 3.1, .95); put("blackFrame", 4.86, .05, 1.96, s, 3.0, .95); for (const q of [-1.4, 0, 1.4]) kit.add("downlight", new THREE.CylinderGeometry(.08, .08, .02, 16), S.clone().multiply(at(s + q, 2.965, 1)));
    put("paving", 5.4, .12, 2.2, s, .06, 1.1); put("shadow", 1.8, .02, .9, s, .13, .55); }
  // Rand des Klinkerbaus, Lüftung auf dem Dach, Fallrohre
  for (const z of [bz - .12, -bz + .12]) add("fascia", BRICK + .1, .09, .34, -HX + BRICK / 2, top + .03, z); for (const x of [-HX + .12, ax - .15]) add("fascia", .34, .09, bz * 2 + .1, x, top + .03, 0);
  add("steel", 3.2, 1.2, 2.4, HX - 6, H + .6, -.6); for (let i = 0; i < 7; i++) add("pole", 3.24, .03, 2.44, HX - 6, H + .2 + i * .15, -.6);
  for (const z of [HZ + .08, -HZ - .08]) kit.add("pole", new THREE.CylinderGeometry(.055, .055, H, 10), at(HX - .25, H / 2, z));
  // Sockel
  for (const z of [bz + .02, -bz - .02]) add("concrete", BRICK, .4, .05, -HX + BRICK / 2, .2, z); add("concrete", .05, .4, bz * 2, HX + .02, .2, 0);
}

// Punkte für die Lampen bei Nacht: am Schild und über dem Eingang
export const HEAD_LIGHTS = {
  sign: [1, -1].map((dir) => ({ from: [-HX + BRICK / 2, 5.95, dir * (HZ + PROUD + 1.9)], to: [-HX + BRICK / 2, H - 1.6, dir * (HZ + PROUD)] })),
  corner: [-HZ - .1, HZ + .1].map((z) => ({ from: [-HX - 1.1, .3, z * .96], to: [-HX, H - 1, z * .9] })),
  door: { from: [-HX - 1, 2.9, -1.2], to: [-HX - 1.2, 0, -1.2] },
};
