// Das Kulturgebäude: vorn an der Einfahrt der dreigeschossige Kopfbau
// (headhouse.js), daran ein flacher Steinbau mit Glasfront zum Vorplatz und
// einem gewölbten Schindeldach wie dem der Moschee. Innen eine Teestube mit
// Sofas, Regalen und Ringleuchten, die man durch die Scheiben sieht.
//
// Rahmen: x entlang der Glasfront, z zum Vorplatz, y nach oben, Ursprung unten
// in der Mitte der Glasfront. Der Kopfbau steht an seinem wirklichen Platz, der
// flache Bau schließt an seine Seite zur Moschee an.
import * as THREE from "three";
import { Kit, box } from "./lib/mosqueModelBuilding.js";
import { HEADHOUSE, HEAD_LIGHTS, buildHeadhouse, roomGlass } from "./headhouse.js";
import { broadleaf, reseed, rnd } from "./trees.js";

const HALF = 19, DEPTH = 20, FLOOR = .16, HEAD = 4.35, EAVES = 5.5, RISE = 3.1;
const GLASS_Z = -.6, ROOM = 9.5, PIER = 1.05;
const LAMPS = [-15, -9, -3, 3, 9, 15], LAMP = { y: 3.25, z: -4.1 };

// Lage auf dem Grundstück: Drehung der Front, Mitte der Front in Metern
const ANGLE = .429, ALONG = 15.8, OUT = -17;
export const cultureMatrix = new THREE.Matrix4().makeRotationY(ANGLE)
  .setPosition(ALONG * Math.cos(ANGLE) + OUT * Math.sin(ANGLE), 0, -ALONG * Math.sin(ANGLE) + OUT * Math.cos(ANGLE));
export const atCulture = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(cultureMatrix);
// Der Kopfbau in diesem Rahmen: seine Stirnseite steht 4,1 m vor der Glasfront
const headMatrix = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(-HALF - HEADHOUSE.depth / 2, -.1, 4.13 - HEADHOUSE.length / 2);
const atHead = (p) => new THREE.Vector3(...p).applyMatrix4(headMatrix).applyMatrix4(cultureMatrix);
export const headLights = { sign: HEAD_LIGHTS.sign.map(({ from, to }) => [atHead(from), atHead(to)]), corner: HEAD_LIGHTS.corner.map(({ from, to }) => [atHead(from), atHead(to)]), door: [atHead(HEAD_LIGHTS.door.from), atHead(HEAD_LIGHTS.door.to)] };

const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
const cylinder = (r0, r1, h, n = 20) => new THREE.CylinderGeometry(r0, r1, h, n);

// Licht der Ringleuchten auf allem, was im Raum steht
export const uCultureLight = { value: 0 };
const uInverse = { value: cultureMatrix.clone().invert() };
function litByLamps(material, name) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCultureLight, uInverse });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoom; uniform mat4 uInverse;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            q = instanceMatrix * q;
          #endif
          vRoom = (uInverse * modelMatrix * q).xyz; }`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoom; uniform float uCultureLight;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float light = .3;
          for (int i = 0; i < ${LAMPS.length}; i++) {
            vec3 d = vRoom - vec3(-15. + 6. * float(i), ${LAMP.y}, ${LAMP.z}); light += 1.5 / (1. + dot(d, d) / 2.4);
          }
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .83, .63) * light * uCultureLight; }`);
  };
  material.customProgramCacheKey = () => `room ${name}`;
  return material;
}

function roof() {
  const nu = 72, nv = 40, pos = [], uv = [], index = [], hx = HALF + .1, hz = DEPTH / 2 + .1;
  const height = (u, v) => EAVES + RISE * (1 - u * u) * (1 - v * v) ** .8;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = -1 + 2 * i / nu, v = -1 + 2 * j / nv;
    pos.push(u * hx, height(u, v), v * hz - DEPTH / 2); uv.push(u * hx, v * hz * 1.08);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; index.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index); g.computeVertexNormals(); return g;
}

function shell(kit) {
  const mid = -DEPTH / 2;
  // Steinrahmen: Pfeiler, Sturz über der Glasfront, Wände
  for (const side of [-1, 1]) {
    kit.add("stone", box(PIER, EAVES, .9), at(side * (HALF - PIER / 2), EAVES / 2, -.45));
    kit.add("stone", box(.5, EAVES, DEPTH - .9), at(side * (HALF - .25), EAVES / 2, mid - .45));
    kit.add("concrete", box(.08, .42, DEPTH), at(side * (HALF + .03), .21, mid));
  }
  kit.add("stone", box(HALF * 2 - PIER * 2, EAVES - HEAD, .9), at(0, (EAVES + HEAD) / 2, -.45));
  kit.add("stone", box(HALF * 2, EAVES, .5), at(0, EAVES / 2, -DEPTH + .25));
  // Umlaufendes Gesims unter dem Dach
  for (const [w, d, x, z] of [[HALF * 2 + .5, .5, 0, .05], [HALF * 2 + .5, .5, 0, -DEPTH - .05], [.5, DEPTH, HALF + .05, mid], [.5, DEPTH, -HALF - .05, mid]]) {
    kit.add("fascia", box(w, .34, d), at(x, EAVES + .02, z)); kit.add("trim", box(w - .1, .06, d - .06), at(x, EAVES - .19, z));
  }
  kit.add("roof", roof());
  // Schmale hohe Fenster in der freien Stirnseite, wie an der Moschee
  for (const side of [1]) for (let i = 0; i < 6; i++) {
    const z = -3.4 - i * 2.6, turn = side * Math.PI / 2, x = side * HALF;
    kit.add("annexGlass", new THREE.PlaneGeometry(.95, 3.4), at(x + side * .012, 2.5, z, turn));
    for (const [w, h, dy, dz] of [[.07, 3.5, 0, -.48], [.07, 3.5, 0, .48], [1.03, .07, -1.7, 0], [1.03, .07, 1.7, 0], [.95, .05, .55, 0]]) kit.add("blackFrame", box(w, h, .1), at(x + side * .04, 2.5 + dy, z + dz, turn));
  }
  // Plattenweg vor der Front
  kit.add("paving", box(HALF * 2 + 1.6, .15, 3), at(0, .075, 1.5)); kit.add("kerb", box(HALF * 2 + 1.8, .13, .16), at(0, .065, 3.06));
}

function front(kit, panes) {
  const half = HALF - PIER, count = 28, step = half * 2 / count, tall = HEAD - FLOOR, door = [17, 19];
  panes.push(new THREE.PlaneGeometry(half * 2, tall).applyMatrix4(at(0, FLOOR + tall / 2, GLASS_Z)));
  for (let i = 0; i <= count; i++) kit.add("blackFrame", box(i % 4 ? .05 : .08, tall, .1), at(-half + i * step, FLOOR + tall / 2, GLASS_Z + .02));
  for (const [y, h] of [[FLOOR + .06, .12], [HEAD - .06, .12], [2.72, .06]]) kit.add("blackFrame", box(half * 2, h, .14), at(0, y, GLASS_Z + .02));
  // Doppeltür mit Griffen und Fußmatte
  const x = -half + (door[0] + 1) * step; kit.add("blackFrame", box(step * 2 + .1, .1, .2), at(x, 2.72, GLASS_Z + .04));
  for (const s of [-1, 1]) { kit.add("blackFrame", box(.1, 2.6, .2), at(x + s * step, FLOOR + 1.3, GLASS_Z + .04)); kit.add("steel", box(.035, 1.1, .05), at(x + s * .11, 1.25, GLASS_Z + .14)); }
  kit.add("shadow", box(2, .02, 1), at(x, .16, .5));
}

// Teestube: Boden, Holzwand mit Regalen, Sitzgruppen, Tresen, Leuchten
function room(kit) {
  const half = HALF - .5, add = (key, w, h, d, x, y, z, turn) => kit.add(key, box(w, h, d), at(x, y, z, turn));
  add("roomFloor", half * 2, .04, ROOM, 0, FLOOR - .02, GLASS_Z - ROOM / 2);
  add("roomWhite", half * 2, .06, ROOM, 0, HEAD + .03, GLASS_Z - ROOM / 2);
  add("roomWood", half * 2, HEAD - FLOOR, .1, 0, (HEAD + FLOOR) / 2, GLASS_Z - ROOM);
  for (let x = -half + .15; x < half; x += .3) add("roomDark", .025, HEAD - FLOOR, .02, x, (HEAD + FLOOR) / 2, GLASS_Z - ROOM + .06);
  for (const x of [-half, half]) add("roomWhite", .06, HEAD - FLOOR, ROOM, x, (HEAD + FLOOR) / 2, GLASS_Z - ROOM / 2);
  // Regale mit Büchern
  reseed(5);
  for (const x of [-14.6, -5.6, 13.6]) {
    add("roomDark", 4.4, 2.9, .06, x, FLOOR + 1.45, GLASS_Z - ROOM + .12);
    for (let r = 0; r <= 5; r++) add("roomWood", 4.4, .05, .36, x, FLOOR + .06 + r * .56, GLASS_Z - ROOM + .3);
    for (let r = 0; r < 5; r++) for (let b = -2.1; b < 2.1;) { const w = .04 + rnd() * .05, h = .28 + rnd() * .16; if (rnd() > .18) add(["roomBook0", "roomBook1", "roomBook2", "roomBook3"][Math.floor(rnd() * 4)], w, h, .22, x + b, FLOOR + .09 + r * .56 + h / 2, GLASS_Z - ROOM + .32); b += w + .008; }
  }
  // Tresen mit Samowar
  add("roomWood", 5.2, 1.05, .8, 4.4, FLOOR + .52, -8.1); add("roomWhite", 5.4, .06, .95, 4.4, FLOOR + 1.08, -8.1);
  kit.add("gold", cylinder(.16, .2, .5), at(3, FLOOR + 1.36, -8.1)); kit.add("gold", new THREE.SphereGeometry(.17, 20, 12), at(3, FLOOR + 1.62, -8.1));
  // Sofas um niedrige Tische, auf Teppichen
  const sofa = (x, z, turn, w = 2.2) => { const m = at(x, 0, z, turn), part = (key, a, b, c, dx, y, dz) => kit.add(key, box(a, b, c), m.clone().multiply(at(dx, FLOOR + y, dz)));
    part("roomSofa", w, .3, .9, 0, .27, 0); part("roomSofa", w, .5, .2, 0, .58, -.36); for (const s of [-1, 1]) part("roomSofa", .2, .34, .9, s * (w / 2 - .1), .52, 0);
    for (const s of [-.45, .45]) part("roomCushion", .46, .36, .14, s * w * .55, .6, -.2); part("roomDark", w - .2, .1, .7, 0, .06, 0); };
  for (const [k, x] of [-15, -9, -3, 9, 15].entries()) {
    add("roomRug", 4, .015, 3, x, FLOOR + .01, -3.7);
    sofa(x, -5, 0, 2.5); sofa(x - 1.75, -3.6, Math.PI / 2, 1.6); if (k % 2) sofa(x + 1.75, -3.6, -Math.PI / 2, 1.6);
    kit.add("roomWood", cylinder(.52, .52, .05, 28), at(x, FLOOR + .42, -3.5)); kit.add("roomDark", cylinder(.05, .3, .4), at(x, FLOOR + .21, -3.5));
    for (let i = 0; i < 3; i++) kit.add("roomWhite", cylinder(.05, .04, .1, 12), at(x + Math.cos(i * 2.1) * .3, FLOOR + .49, -3.5 + Math.sin(i * 2.1) * .3));
  }
  // Ringleuchten
  for (const x of LAMPS) {
    for (const [r, y] of [[.95, 0], [.6, .32]]) { kit.add("roomLamp", new THREE.TorusGeometry(r, .035, 8, 48).rotateX(Math.PI / 2), at(x, LAMP.y + y, LAMP.z)); kit.add("gold", new THREE.TorusGeometry(r, .03, 8, 48).rotateX(Math.PI / 2), at(x, LAMP.y + y + .05, LAMP.z)); }
    for (let i = 0; i < 3; i++) kit.add("roomDark", cylinder(.006, .006, HEAD - LAMP.y, 5), at(x + Math.cos(i * 2.094) * .9, (HEAD + LAMP.y) / 2, LAMP.z + Math.sin(i * 2.094) * .9));
  }
  // Pflanzkübel; die Blätter kommen in buildCulturalCentre dazu
  for (const [x, z] of PLANTS) kit.add("roomWhite", cylinder(.26, .19, .5), at(x, FLOOR + .25, z));
}
const PLANTS = [[-17.2, -1.7], [-12, -1.6], [-6, -1.7], [1.1, -1.6], [6.3, -1.6], [12, -1.7], [17.2, -1.7], [-11.8, -8.7], [.4, -8.6], [10.4, -8.7]];

export function buildCulturalCentre(mats, leafMaterial) {
  const flat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...more }), kit = new Kit(), panes = [];
  const own = Object.fromEntries(Object.entries({
    roomFloor: flat(0xb99a76, { roughness: .4 }), roomWhite: flat(0xe9e3d8), roomWood: flat(0x9a6b42), roomDark: flat(0x2a2320), roomSofa: flat(0xcbbda6), roomCushion: flat(0x1f7f86), roomRug: flat(0x7d2f2c),
    roomBook0: flat(0x7b2f2a), roomBook1: flat(0x27525e), roomBook2: flat(0xc9b37e), roomBook3: flat(0x3d4b33),
  }).map(([name, material]) => [name, litByLamps(material, name)]));
  own.roomLamp = new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffc877, emissiveIntensity: 1 });
  shell(kit); front(kit, panes); room(kit);
  const group = kit.meshes({ ...mats, ...own }, { name: "Kulturgebäude" });
  const head = new Kit(), reach = [HEADHOUSE.length / 2 - 4.13, HEADHOUSE.length / 2 - 4.13 - DEPTH].map((v) => -v).sort((a, b) => a - b);
  const headBrick = mats.brick.clone(); headBrick.color.setRGB(1.75, 1.7, 1.66);
  buildHeadhouse(head, (x) => (x > reach[0] - 1.2 && x < reach[1] + 1.2 ? EAVES + .7 : 0));
  const headGroup = head.meshes({ ...mats, brick: headBrick, terracotta: flat(0x94503a, { roughness: .6 }), roomGlass: roomGlass(uCultureLight) }, { name: "Kopfbau" }); headGroup.applyMatrix4(headMatrix); group.add(headGroup);
  // Blätter im Raum
  reseed(23); const plant = broadleaf({ height: 1.7, count: 420, size: .13, tint: [.16, .3, .1], detail: false }).leaves, leaf = litByLamps(leafMaterial.clone(), "leaf"), tint = leafMaterial.onBeforeCompile, lamps = leaf.onBeforeCompile;
  leaf.defines = { ...leafMaterial.defines }; leaf.onBeforeCompile = (shader, r) => { tint.call(leaf, shader, r); lamps.call(leaf, shader, r); };
  const plants = new THREE.InstancedMesh(plant, leaf, PLANTS.length); PLANTS.forEach(([x, z], i) => plants.setMatrixAt(i, at(x, FLOOR + .1, z, i * 1.7))); plants.castShadow = true; group.add(plants);
  // Scheiben: dämpfen, was dahinter liegt, und legen ihre Spiegelung darüber
  for (const pane of panes) {
    const tint = new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ color: 0xc4cfcd, blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    const shine = new THREE.Mesh(pane, new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: .03, ior: 1.75, envMapIntensity: 1.5, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    tint.renderOrder = 5; shine.renderOrder = 6; group.add(tint, shine);
  }
  group.applyMatrix4(cultureMatrix);
  return { group, lamp: own.roomLamp, lamps: LAMPS };
}
