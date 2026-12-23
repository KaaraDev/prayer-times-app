// The strip of façade that carries the six prayer times: the hall's stone wall
// under its arched grey fascia, with six windows. Laid out in the pixels of
// the 1920 x 1080 display, so the text can be set exactly into the panes.
import * as THREE from "three";
import { BAND, OPENINGS, arcY } from "/facade.js"; // the app's own measures, see server.mjs
import { box } from "./lib/mosqueModelBuilding.js";
const FASCIA = 24;

export function buildBand({ eye, view, across, D = 12, f, pp, mats }) {
  const g = new THREE.Group(), m = D / f, a = x => (x - pp[0]) * m, b = y => (pp[1] - y) * m, depth = .34, glassZ = -D * BAND.glassDepth;
  const at = new THREE.Matrix4().makeBasis(across, new THREE.Vector3(0, 1, 0), view.clone().negate()).setPosition(eye.clone().addScaledVector(view, D));
  const arc = (x0, x1, dy, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n; return new THREE.Vector2(a(x), b(arcY(x) + dy)); });
  const add = (geo, mat, z = 0, cast = true) => { const o = new THREE.Mesh(geo, mat); o.position.z = z; o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
  const X0 = -260, X1 = 2180, stone = mats.stone.clone(); stone.bumpScale = .3;
  // Wall with its six openings.
  const wall = new THREE.Shape([...arc(X0, X1, 0, 90), new THREE.Vector2(a(X1), b(1130)), new THREE.Vector2(a(X0), b(1130))]);
  const outline = (p, grow = 0) => [...arc(p.x - grow, p.x + p.w + grow, BAND.head - grow, 24), new THREE.Vector2(a(p.x + p.w + grow), b(BAND.sill + grow)), new THREE.Vector2(a(p.x - grow), b(BAND.sill + grow))];
  for (const p of OPENINGS) wall.holes.push(new THREE.Path(outline(p).reverse()));
  add(new THREE.ExtrudeGeometry(wall, { depth, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 4 }), stone, -depth);
  // The fascia along the arc, as on the hall: a band proud of the wall with a drip below.
  const strip = (dy0, dy1, z, d) => add(new THREE.ExtrudeGeometry(new THREE.Shape([...arc(X0, X1, dy0, 90), ...arc(X0, X1, dy1, 90).reverse()]), { depth: d, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }), mats.fascia, z);
  strip(-4, FASCIA - 7, -.3, .52); strip(FASCIA - 7, FASCIA, -.1, .22);
  // Panes: dark turquoise glass, kept calm for the figures on it, in slim black frames.
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b6470, roughness: .22, metalness: .1, envMapIntensity: .55, clearcoat: .6, clearcoatRoughness: .1, emissive: 0x0a5d68, emissiveIntensity: .0 }); g.userData.glass = glass;
  const frame = new THREE.MeshStandardMaterial({ color: 0x0d1214, metalness: .5, roughness: .4 });
  for (const p of OPENINGS) {
    add(new THREE.ShapeGeometry(new THREE.Shape(outline(p, 4))), glass, glassZ, false);
    const ring = new THREE.Shape(outline(p, 3)); ring.holes.push(new THREE.Path(outline(p, -4).reverse())); add(new THREE.ExtrudeGeometry(ring, { depth: .05, bevelEnabled: false }), frame, glassZ);
  }
  // Sill course at the foot.
  add(box((X1 - X0) * m, 10 * m, .1), mats.fascia, 0).position.set((a(X0) + a(X1)) / 2, b(BAND.sill + 11), .03);
  g.applyMatrix4(at); g.updateMatrixWorld(true);
  const world = (x, y, out) => new THREE.Vector3(a(x), b(y), out).applyMatrix4(at);
  return { group: g, world };
}
