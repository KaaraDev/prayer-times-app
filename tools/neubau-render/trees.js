import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
let seed = 7; export const reseed = s => { seed = s; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A spray of leaves on a transparent card.
export function leafTexture(kind = "broad") {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
  g.clearRect(0, 0, 512, 512);
  const leaf = (x, y, a, l, w, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, l * .45, 0, l); g.quadraticCurveTo(-w, l * .45, 0, 0); g.fill(); g.strokeStyle = "rgba(255,255,220,.18)"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l * .9); g.stroke(); g.restore(); };
  if (kind === "broad") for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 175, v = 150 + rnd() * 90;
    leaf(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, rnd() * 6.28, 62 + rnd() * 34, 22 + rnd() * 10, `rgb(${v * .93 | 0},${v | 0},${v * .72 | 0})`);
  } else for (let i = 0; i < 90; i++) {
    const t = i / 90, v = 140 + rnd() * 80; for (const s of [-1, 1]) leaf(256, 40 + t * 430, s * (1.9 - .3 * t) + rnd() * .3, (1 - t * .75) * 190 * (.7 + rnd() * .4), 8, `rgb(${v * .85 | 0},${v | 0},${v * .85 | 0})`);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Leaf cards thrown over a crown made of blobs; normals point out of the
// crown, so it shades as a volume, and the colour darkens towards its inside.
function cards(blobs, count, size, centre, tint) {
  const pos = [], nor = [], uv = [], col = [], total = blobs.reduce((s, b) => s + b.r * b.r, 0), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const b of blobs) {
    const n = Math.round(count * b.r * b.r / total);
    for (let i = 0; i < n; i++) {
      const d = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(), k = Math.pow(rnd(), .32), p = d.clone().multiplyScalar(b.r * k); p.y *= .82; p.add(b.c);
      if (p.y < centre.lo) continue;
      const s = size * (.65 + rnd() * .7); q.setFromEuler(e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
      const out = p.clone().sub(centre.p).normalize().multiplyScalar(.55).add(d.multiplyScalar(.75)).add(V(0, .18, 0)).normalize();
      const depth = .42 + .58 * k * Math.min(1, .55 + .45 * (p.y - centre.lo) / centre.h), j = .82 + rnd() * .36, c = [tint[0] * depth * j * (.92 + rnd() * .2), tint[1] * depth * j, tint[2] * depth * j];
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => V(x * s, y * s, 0).applyQuaternion(q).add(p));
      for (const [a, u, v] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [0, 0, 0], [2, 1, 1], [3, 0, 1]]) { pos.push(corners[a].x, corners[a].y, corners[a].z); nor.push(out.x, out.y, out.z); uv.push(u, v); col.push(...c); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1, true); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate(a.x, a.y, a.z).toNonIndexed(); };

export function broadleaf({ height = 8, count = 5200, size = .3, tint = [.2, .31, .09], detail = true } = {}) {
  const trunk = height * .3, R = height * .36, mid = V(0, height * .62, 0), blobs = [], wood = [];
  const n = 11; for (let i = 0; i < n; i++) { const a = i / n * 6.283 * 2.4 + rnd(), y = trunk + (height - trunk) * (.2 + .68 * (i / n)) , out = R * Math.sin(Math.PI * Math.min(.94, .22 + .72 * i / n)) * (.62 + rnd() * .3); blobs.push({ c: V(Math.cos(a) * out, y, Math.sin(a) * out), r: R * (.42 + rnd() * .2) }); }
  blobs.push({ c: mid, r: R * .8 });
  if (detail) { const top = V(.1, trunk * 1.25, 0); wood.push(limb(V(0, -.2, 0), top, height * .026, height * .019)); for (const b of blobs) { const m = top.clone().lerp(b.c, .5).add(V(0, -.25, 0)); wood.push(limb(top, m, height * .012, height * .007), limb(m, b.c, height * .007, height * .003)); } }
  return { leaves: cards(blobs, count, size, { p: mid, lo: trunk * .9, h: height - trunk }, tint), wood: wood.length ? mergeGeometries(wood) : null };
}
export function conifer({ height = 12, count = 900, size = .8, tint = [.1, .17, .08] } = {}) {
  const blobs = []; for (let i = 0; i < 13; i++) { const t = i / 12, r = height * .17 * (1 - t * .9); for (let k = 0; k < (t < .7 ? 3 : 1); k++) { const a = rnd() * 6.28, o = t < .7 ? r * .55 : 0; blobs.push({ c: V(Math.cos(a) * o, height * (.12 + .84 * t), Math.sin(a) * o), r: r * .75 + .12 }); } }
  return { leaves: cards(blobs, count, size, { p: V(0, height * .45, 0), lo: height * .06, h: height }, tint), wood: null };
}

// Ein Meter geschnittene Hecke aus Blättern, Höhe und Breite in Metern.
export function hedgePiece({ height = 1, width = .85, count = 520, size = .085, tint = [.13, .25, .08] } = {}) {
  const pos = [], nor = [], uv = [], col = [], q = new THREE.Quaternion(), e = new THREE.Euler(), faces = [[1, 0, height], [-1, 0, height], [0, 1, width]], total = 2 * height + width;
  for (const [nx, ny, span] of faces) for (let i = 0; i < count * span / total; i++) {
    const s = rnd() - .5, t = rnd(), out = V(nx, ny, (rnd() - .5) * .5).add(V((rnd() - .5) * .7, .25, 0)).normalize(), bump = .04 * Math.sin(s * 6.283) + (rnd() - .7) * .09;
    const p = ny ? V((t - .5) * width, height + bump, s) : V(nx * (width / 2 + bump), t * height, s), v = (.5 + .5 * Math.min(1, p.y / height)) * (.75 + rnd() * .5), k = size * (.7 + rnd() * .7); q.setFromEuler(e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => V(x * k, y * k, 0).applyQuaternion(q).add(p));
    for (const [a, u, w] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [0, 0, 0], [2, 1, 1], [3, 0, 1]]) { pos.push(corners[a].x, corners[a].y, corners[a].z); nor.push(out.x, out.y, out.z); uv.push(u, w); col.push(tint[0] * v, tint[1] * v, tint[2] * v); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
