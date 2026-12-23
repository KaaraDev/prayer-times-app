// Autos als glatte Karosserie: ein Gitter aus Querschnitten entlang der Länge.
// Fensterflächen sind Teile desselben Gitters. Die Front zeigt nach +x.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Umrisse als [x, Höhe], x von hinten nach vorn; dazwischen weich verbunden
const KINDS = {
  suv: { width: 1.94, r: .39, wheels: [-1.42, 1.45], sill: .36,
    shoulder: [[-2.32, .74], [-2.24, 1.04], [-1.5, 1.12], [0, 1.07], [1.05, 1.05], [1.9, .95], [2.26, .8], [2.34, .62]],
    roof: [[-2.32, .74], [-2.2, 1.12], [-1.95, 1.34], [-1.3, 1.57], [-.3, 1.65], [.25, 1.6], [1.12, 1.07], [1.9, .97], [2.26, .82], [2.34, .62]] },
  saloon: { width: 1.86, r: .34, wheels: [-1.4, 1.46], sill: .27,
    shoulder: [[-2.4, .62], [-2.34, .92], [-1.7, .98], [0, .92], [1, .9], [1.9, .79], [2.3, .64], [2.38, .5]],
    roof: [[-2.4, .62], [-2.32, .94], [-1.85, 1.02], [-.95, 1.36], [-.15, 1.43], [.35, 1.38], [1.2, .93], [1.9, .81], [2.3, .66], [2.38, .5]] },
};

// Monoton weiche Kurve durch die Punkte (ohne Überschwingen)
function curve(points) {
  const n = points.length, slope = [], tangent = [];
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  for (let i = 0; i < n; i++) tangent.push(i === 0 ? slope[0] : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : 2 / (1 / slope[i - 1] + 1 / slope[i]));
  return (x) => {
    let i = 0; while (i < n - 2 && x > points[i + 1][0]) i++;
    const [x0, y0] = points[i], [x1, y1] = points[i + 1], h = x1 - x0, t = Math.min(1, Math.max(0, (x - x0) / h)), u = 1 - t;
    return y0 * (1 + 2 * t) * u * u + y1 * t * t * (3 - 2 * t) + tangent[i] * h * t * u * u - tangent[i + 1] * h * t * t * u;
  };
}

function body(k) {
  const shoulder = curve(k.shoulder), roof = curve(k.roof), x0 = k.roof[0][0], x1 = k.roof.at(-1)[0], N = 96, W = k.width / 2, high = Math.max(...k.roof.map((p) => p[1]));
  const width = (x) => W * (1 - .22 * Math.abs((x - .1) / (x > .1 ? x1 - .1 : x0 - .1)) ** 5);
  const ring = [], rows = [];
  for (let i = 0; i <= N; i++) {
    const x = x0 + (x1 - x0) * i / N, w = width(x), s = shoulder(x), top = Math.max(roof(x), s + .012), g = Math.min(1, (top - s) / (high - 1.05)), low = Math.min(k.sill + .12 * Math.abs(x / x1) ** 6, s - .1);
    const half = [[.9 * w, low], [.975 * w, low + .07], [w, low + (s - low) * .45], [.985 * w, low + (s - low) * .78], [.955 * w, s - .03], [.925 * w, s]];
    const upper = .925 - .2 * g; for (const t of [.12, .35, .6, .82]) half.push([(.925 + (upper - .925) * t) * w, s + (top - s) * (.95 * t)]);
    half.push([(upper - .03) * w, s + (top - s) * .955], [(upper - .14) * w, s + (top - s) * .99], [upper * .45 * w, top + .012 * g], [0, top + .02 * g]);
    ring.push([...half.map(([z, y]) => [x, y, z]), ...half.slice(0, -1).reverse().map(([z, y]) => [x, y, -z])]); rows.push({ x, s, top, slope: (roof(x + .02) - roof(x - .02)) / .04, g });
  }
  const M = ring[0].length, g = new THREE.BufferGeometry(), index = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; index.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const i of [0, N]) { const mid = i * M + (M - 1) / 2; for (let j = 0; j < M - 1; j++) index.push(...(i ? [mid, i * M + j, i * M + j + 1] : [mid, i * M + j + 1, i * M + j])); }
  g.setAttribute("position", new THREE.Float32BufferAttribute(ring.flat(2), 3)); g.setIndex(index); g.computeVertexNormals();
  // Fenster: Seiten zwischen den Säulen, dazu Front- und Heckscheibe
  const centre = (M - 1) / 2, glass = [], paint = [], [rear, fore] = k.wheels, pillar = (rear + fore) / 2 - .1;
  for (let f = 0; f < index.length; f += 6) {
    const cell = f / 6, i = Math.floor(cell / (M - 1)), j = cell % (M - 1), quad = index.slice(f, f + 6); if (i >= N) { paint.push(...quad); continue; }
    const q = rows[i], J = Math.min(j, M - 2 - j), side = J >= 6 && J <= 9 && q.g > .42 && Math.abs(q.x - pillar) > .05, screen = J >= 10 && Math.abs(q.slope) > .33 && q.g > .06 && q.g < .93;
    (side || (screen && J > 10) ? glass : paint).push(...quad);
  }
  const part = (list) => { const p = new THREE.BufferGeometry(); for (const key of ["position", "normal"]) p.setAttribute(key, g.attributes[key]); p.setIndex(list); return p.toNonIndexed(); };
  return { glass: part(glass), paint: part(paint), centre, width, x0, x1, shoulder };
}

function car(k) {
  const b = body(k), join = (list) => mergeGeometries(list.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); return n; })), sides = [-1, 1];
  const wheel = (fn) => k.wheels.flatMap((x) => sides.flatMap((s) => fn(x, s, s * (b.width(x) - .02))));
  const disc = (r, h, x, z, n = 32) => new THREE.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2).translate(x, k.r, z);
  const arch = (r, h, x, z) => new THREE.CylinderGeometry(r, r, h, 32, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(x, k.r, z);
  const bar = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z);
  const head = b.shoulder(b.x1 - .22) - .1, back = b.shoulder(b.x0 + .1) - .06;
  return {
    paint: join([b.paint, ...sides.map((s) => new THREE.SphereGeometry(1, 12, 8).scale(.11, .075, .12).translate(k.roof.at(-4)[0] - .25, b.shoulder(.6) + .1, s * (b.width(.6) + .06)))]), glass: b.glass,
    dark: join([
      ...wheel((x, s, z) => [arch(k.r + .07, .06, x, z), disc(k.r, .24, x, z - s * .1), disc(k.r * .74, .03, x, z + s * .012)]),
      bar(b.x1 - b.x0 - .5, .16, k.width - .16, 0, k.sill + .02, 0), bar(.05, .2, k.width * .55, b.x1 - .03, k.sill + .16, 0), bar(.04, .12, k.width * .8, b.x0 + .02, k.sill + .12, 0)
    ]),
    rims: join(wheel((x, s, z) => [new THREE.TorusGeometry(k.r * .7, .018, 6, 32).translate(x, k.r, z + s * .035), ...Array.from({ length: 10 }, (_, i) => new THREE.BoxGeometry(.03, k.r * .62, .02).translate(0, k.r * .37, 0).rotateZ(i * Math.PI / 5).translate(x, k.r, z + s * .032)), disc(k.r * .13, .05, x, z + s * .02, 12)])),
    light: join([...sides.map((s) => bar(.05, .07, .42, b.x1 - .12, head, s * (k.width / 2 - .36), s * .5)), bar(.02, .11, .5, b.x1 + .005, k.sill + .22, 0), bar(.02, .11, .5, b.x0 - .012, k.sill + .32, 0)]),
    rear: join([bar(.03, .035, k.width * .72, b.x0 + .012, back, 0), ...sides.map((s) => bar(.05, .08, .34, b.x0 + .06, back, s * (k.width / 2 - .34), -s * .35))]),
  };
}

// `list`: { x, z, turn, kind, paint }
export function parkCars(list, shadeMaterial) {
  const group = new THREE.Group(); group.name = "Autos";
  const coat = (color, more) => new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide, ...more });
  const mats = { paint: coat(0xffffff, { metalness: .25 }), glass: coat(0x0d1214, { roughness: .05, envMapIntensity: 1.2 }), dark: new THREE.MeshStandardMaterial({ color: 0x111213, roughness: .75, side: THREE.DoubleSide }), rims: new THREE.MeshStandardMaterial({ color: 0xaeb2b5, metalness: .9, roughness: .3 }), light: coat(0xe8edf0, { roughness: .1 }), rear: coat(0x8c1216, { roughness: .2 }) };
  const colour = new THREE.Color(), place = new THREE.Object3D();
  for (const kind of Object.keys(KINDS)) {
    const cars = list.filter((c) => c.kind === kind); if (!cars.length) continue;
    const each = (mesh, set) => { cars.forEach((c, i) => { place.position.set(c.x, .03, c.z); place.rotation.y = c.turn; place.scale.set(1, 1, 1); set?.(c); place.updateMatrix(); mesh.setMatrixAt(i, place.matrix); }); mesh.receiveShadow = true; group.add(mesh); };
    for (const [name, geometry] of Object.entries(car(KINDS[kind]))) {
      const mesh = new THREE.InstancedMesh(geometry, mats[name], cars.length); mesh.castShadow = true; each(mesh);
      if (name === "paint") cars.forEach((c, i) => mesh.setColorAt(i, colour.setHex(c.paint)));
    }
    each(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadeMaterial, cars.length), () => { place.position.y = .05; place.scale.set(5.2, 1, 2.35); });
  }
  return group;
}
