import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { createMosqueTextures, disposeTextures } from "./mosqueModelPaint.js";
import { SanitiseShader, createMosqueMaterials } from "./mosqueModelMaterials.js";
import { Kit, box, buildMosque, finial } from "./mosqueModelBuilding.js";
import { ANNEX, ENTRANCES, ENTRY_MID, GROUNDS, HALL, MINARET, NICHE, clipToConvex, minaretPosition, HEDGE, PARKING, parkingBays, placement, pointInPolygon, toSite } from "./mosqueModelPlan.js";
import { buildCulture } from "./mosqueModelCulture.js";
import { buildInterior } from "./mosqueModelInterior.js";
import { levelRiver, cutRiverChannel, riverBoundary, riverVolume, RIVER_DEPTH } from "./mosqueModelRiver.js";

// Cars, bikes and the fountain come from forecourt.js; the model's simple figures are too coarse from this near.
const CARS = false, PEOPLE = false, FOUNTAIN = false, BIKE_STANDS = false;

// The 3D model of the planned mosque on /moschee-projekt: the design film's
// building (lib/mosqueModelBuilding.js), standing on its real plot at
// Heidenheimer Straße 80 among the real neighbours, streets, river and wooded
// slopes (public/models/moschee/umgebung.json, cut from the LGL town model by
// scripts/build-moschee-site.py). Self-hosted; nothing is fetched from a map
// service.
//
// The scene draws on demand: only while the camera moves, a view is flown to,
// or the light changes. It pauses when scrolled out of sight, drops resolution
// and bloom on a device that cannot keep up, and takes everything down again
// in dispose().

const SITE_URL = "/models/moschee/umgebung.json";
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function hash(n) { let h = Math.imul((n | 0) ^ 0x5bd1e995, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; }

// Three moods. Sun positions are Geislingen's: a September forenoon, the last
// sun before it drops behind the Albtrauf, and a moonlit night.
export const TIMES = {
  day: { sun: [205, 34], sunColour: "#fff0dd", sunI: 2.8, hemiSky: "#d6e3ed", hemiGround: "#817967", hemiI: 0.72, exposure: 0.62, turbidity: 3, rayleigh: 1.2, mie: 0.004, fog: "#d2dce0", fogDensity: 0.0018, bloom: 0.045, threshold: 0.98, night: 0, env: 0.65 },
  evening: { sun: [262, 5], sunColour: "#ffb070", sunI: 2.3, hemiSky: "#d6a88e", hemiGround: "#3b3230", hemiI: 0.5, exposure: 0.72, turbidity: 7, rayleigh: 2.6, mie: 0.012, fog: "#c9a08c", fogDensity: 0.0014, bloom: 0.35, threshold: 0.82, night: 0.45, env: 0.35 },
  night: { sun: [150, 32], sunColour: "#9fb5d8", sunI: 0.35, hemiSky: "#29405e", hemiGround: "#0b0b0c", hemiI: 0.38, exposure: 0.9, turbidity: 1.5, rayleigh: 0.25, mie: 0.002, fog: "#0b1523", fogDensity: 0.0016, bloom: 0.42, threshold: 0.78, night: 1, env: 0.18 }
};

// ---------------------------------------------------------------------------
// Site data

export function decode(mesh) {
  // Avoid Uint8Array.from's callback for every byte. These payloads contain
  // hundreds of thousands of values, so a tight copy cuts parse time and the
  // short-lived allocations without changing a single decoded value.
  const bytes = s => {
    const binary = atob(s), out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out.buffer;
  };
  const q = new Int16Array(bytes(mesh.positions)), idx = new Uint32Array(bytes(mesh.indices));
  const pos = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) pos[i] = q[i] / 10;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// Height of the ground anywhere on the terrain, from triangles binned on a grid.
export function groundSampler(geometry) {
  const p = geometry.attributes.position.array, idx = geometry.index.array, bins = new Map(), cell = 25;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const xs = [p[a], p[b], p[c]], zs = [p[a + 2], p[b + 2], p[c + 2]];
    for (let x = Math.floor(Math.min(...xs) / cell); x <= Math.floor(Math.max(...xs) / cell); x++)
      for (let z = Math.floor(Math.min(...zs) / cell); z <= Math.floor(Math.max(...zs) / cell); z++) {
        const key = x * 100003 + z;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(a, b, c);
      }
  }
  return (x, z) => {
    const list = bins.get(Math.floor(x / cell) * 100003 + Math.floor(z / cell));
    if (!list) return 0;
    for (let i = 0; i < list.length; i += 3) {
      const a = list[i], b = list[i + 1], c = list[i + 2];
      const d = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]);
      if (Math.abs(d) < 1e-6) continue;
      const u = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / d;
      const v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / d;
      if (u >= -1e-4 && v >= -1e-4 && u + v <= 1 + 1e-4) return u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1];
    }
    return 0;
  };
}

// Normals that are safe to shade with: a degenerate triangle in the survey
// data gives a zero-length normal, normalising it gives NaN, and one NaN pixel
// is enough for the bloom's blur chain to black out a whole block of the image.
function safeNormals(geometry) {
  geometry.computeVertexNormals();
  const n = geometry.attributes.normal.array;
  for (let i = 0; i < n.length; i += 3) {
    const len = Math.hypot(n[i], n[i + 1], n[i + 2]);
    if (!Number.isFinite(len) || len < 1e-6) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
  }
  geometry.attributes.normal.needsUpdate = true;
  return geometry;
}

// Drops zero-area triangles from a non-indexed mesh.
function withoutSlivers(geometry) {
  const p = geometry.attributes.position.array, keep = new Float32Array(p.length);
  let write = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i); b.fromArray(p, i + 3); c.fromArray(p, i + 6);
    if (b.sub(a).cross(c.sub(a)).lengthSq() > 1e-6) {
      keep.set(p.subarray(i, i + 9), write);
      write += 9;
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(keep.subarray(0, write), 3));
  geometry.dispose();
  return out;
}



// Walls, roofs and windows for the LGL buildings around the plot, which have
// shape but no façades: plaster in a spread of colours, tiled or gravelled
// roofs by pitch, and windows on a storey grid that light up in the evening.
function facadeMaterial(uniforms, { white = false } = {}) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  material.onBeforeCompile = shader => {
    shader.uniforms.uNight = uniforms.uNight;
    shader.uniforms.uWhite = { value: white ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldP;\nvarying vec3 vWorldN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWorldN = normalize(mat3(modelMatrix) * objectNormal);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vWorldP; varying vec3 vWorldN; uniform float uNight; uniform float uWhite;
        float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 n = normalize(vWorldN);
        float lot = h21(floor(vWorldP.xz / 14.0));
        vec3 plaster = mix(vec3(0.6, 0.56, 0.49), vec3(0.72, 0.68, 0.6), lot);
        plaster = mix(plaster, vec3(0.55, 0.47, 0.38), step(0.72, lot));
        plaster = mix(plaster, vec3(0.66, 0.62, 0.66), step(0.9, lot));
        plaster = mix(plaster, vec3(0.8, 0.8, 0.78), uWhite);
        float windowLit = 0.0;
        if (n.y > 0.94) {
          diffuseColor.rgb = mix(vec3(0.26, 0.26, 0.25), vec3(0.36, 0.35, 0.33), lot);
        } else if (n.y > 0.25) {
          vec3 tile = mix(vec3(0.46, 0.2, 0.14), vec3(0.36, 0.19, 0.15), lot);
          tile = mix(tile, vec3(0.3, 0.31, 0.33), step(0.78, lot));
          float course = step(0.82, fract(vWorldP.y * 3.2));
          diffuseColor.rgb = tile * (1.0 - course * 0.25);
        } else {
          vec2 t = normalize(vec2(-n.z, n.x) + 1e-5);
          float along = dot(vWorldP.xz, t);
          float bay = fract(along / 3.1), floorY = fract((vWorldP.y - 0.9) / 3.0);
          float win = step(0.3, bay) * step(bay, 0.72) * step(0.28, floorY) * step(floorY, 0.8) * step(1.0, vWorldP.y);
          // Within the window: a pale frame round it and a mullion down its
          // middle, glass that is lighter towards its head, as it mirrors the sky.
          vec2 pane = vec2((bay - 0.3) / 0.42, (floorY - 0.28) / 0.52);
          float frame = max(max(step(pane.x, 0.07), step(0.93, pane.x)), max(step(pane.y, 0.05), step(0.95, pane.y)));
          frame = max(frame, step(abs(pane.x - 0.5), 0.035));
          vec3 glass = mix(vec3(0.13, 0.16, 0.18), vec3(0.3, 0.37, 0.42), smoothstep(0.2, 1.0, pane.y) * (0.55 + 0.45 * h21(vec2(floor(along / 3.1), floor((vWorldP.y - 0.9) / 3.0)))));
          vec3 opening = mix(glass, vec3(0.86, 0.85, 0.81), frame);
          float sill = step(0.27, bay) * step(bay, 0.75) * step(0.235, floorY) * step(floorY, 0.28) * step(1.0, vWorldP.y);
          diffuseColor.rgb = mix(plaster, opening, win);
          diffuseColor.rgb = mix(diffuseColor.rgb, plaster * 0.78 + 0.12, sill);
          diffuseColor.rgb *= 0.92 + 0.08 * step(0.5, fract(vWorldP.y / 3.0));
          win *= 1.0 - frame;
          float cellId = h21(vec2(floor(along / 3.1), floor((vWorldP.y - 0.9) / 3.0)) + lot * 13.0);
          windowLit = win * step(0.45, cellId) * uNight;
        }
        // Keep the surveyed town legible, with less contrast than the project.
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.48, 0.46), 0.2);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.78, 0.48) * windowLit * 0.9;`);
  };
  material.customProgramCacheKey = () => `facade-${white}`;
  return material;
}

// Terrain: meadow and urban ground by noise, darker under the woods, with the
// plot itself cut out (the viewer lays the plot's own surfaces there).
function terrainMaterial(parcel, uniforms) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const ring = parcel.map(([x, z]) => new THREE.Vector2(x, z));
  material.onBeforeCompile = shader => {
    shader.uniforms.uParcel = { value: ring };
    shader.uniforms.uNight = uniforms.uNight;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorldP;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vWorldP; uniform vec2 uParcel[${ring.length}];
        float n21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(n21(i), n21(i + vec2(1, 0)), f.x), mix(n21(i + vec2(0, 1)), n21(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        bool inside = false;
        for (int i = 0; i < ${ring.length}; i++) {
          int j = i == 0 ? ${ring.length - 1} : i - 1;
          vec2 a = uParcel[i], b = uParcel[j];
          if ((a.y > vWorldP.z) != (b.y > vWorldP.z) && vWorldP.x < (b.x - a.x) * (vWorldP.z - a.y) / (b.y - a.y) + a.x) inside = !inside;
        }
        if (inside) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float grain = vnoise(vWorldP.xz * 0.08) * 0.6 + vnoise(vWorldP.xz * 0.6) * 0.4;
        diffuseColor.rgb *= 0.82 + grain * 0.3;`);
  };
  material.customProgramCacheKey = () => "moschee-terrain";
  return material;
}

// ---------------------------------------------------------------------------
// Trees: a broadleaf and a conifer, each one merged mesh with vertex colours,
// instanced with a tint per tree.

function treeGeometry(kind, detail) {
  const parts = [], colour = (g, c) => {
    const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
    const p = g.attributes.position;
    for (let i = 0; i < n; i++) {
      // Position-based colour agrees across duplicate vertices, avoiding the
      // speckled triangles produced by an unrelated tint for every vertex.
      const s = 0.88 + Math.sin(p.getX(i) * 2.1 + p.getZ(i) * 1.7) * 0.055 + clamp(p.getY(i) / 10, 0, 1) * 0.16;
      a[i * 3] = col.r * s; a[i * 3 + 1] = col.g * s; a[i * 3 + 2] = col.b * s;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  };
  const clean = g => { const out = g.index ? g.toNonIndexed() : g; if (out !== g) g.dispose(); out.deleteAttribute("uv"); return out; };
  if (kind === "conifer") {
    // Far off, in the woods, the parts no one sees are left out: the trunk's
    // and the tiers' bottom caps.
    parts.push(colour(clean(new THREE.CylinderGeometry(0.12, 0.2, 3, detail ? 6 : 5, 1, !detail).translate(0, 1.5, 0)), 0x4b3527));
    for (let k = 0; k < 4; k++) parts.push(colour(clean(new THREE.ConeGeometry(2.3 - k * 0.45, 3.2, detail ? 9 : 6, 1, !detail).translate(0, 3 + k * 1.9, 0)), 0x2c4a2a));
  } else {
    parts.push(colour(clean(new THREE.CylinderGeometry(0.11, 0.2, 4.4, detail ? 7 : 5, 1, !detail).translate(0, 2.2, 0)), 0x655647));
    if (detail) for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.4;
      parts.push(colour(clean(new THREE.CylinderGeometry(0.035, 0.085, 2.2, 5).rotateZ(0.55).rotateY(a).translate(-Math.cos(a) * 0.5, 3.6, Math.sin(a) * 0.5)), 0x655647));
    }
    const blobs = detail ? 28 : 4;
    for (let k = 0; k < blobs; k++) {
      const a = k * 2.39996, r = detail ? (k < 19 ? 1.45 : 0.75) * (0.8 + hash(k * 11) * 0.35) : (k === 0 ? 0 : 1.3);
      const s = detail ? 0.65 + hash(k * 19) * 0.45 : (k === 0 ? 2.4 : 1.7 + hash(k) * 0.5);
      // A far crown's blobs are plain icosahedra: with the rounded normals
      // below they read the same at a distance, at a quarter of the faces.
      const g = clean(new THREE.IcosahedronGeometry(s, detail ? 1 : 0));
      const p = g.attributes.position, nrm = g.attributes.normal;
      // Rounded shading: each blob's normals point out from its centre, so the
      // crown reads as foliage rather than facets.
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), j = 1 + (hash(Math.round(x * 50) * 7 + Math.round(y * 50) * 13 + Math.round(z * 50) + k) - 0.5) * 0.24;
        p.setXYZ(i, x * j, y * j * 0.78, z * j);
        const l = Math.hypot(x, y, z) || 1; nrm.setXYZ(i, x / l, y / l, z / l);
      }
      g.translate(Math.cos(a) * r, detail ? 4.3 + (k / blobs) * 2.2 + hash(k * 3) * 0.45 : 5 + hash(k * 3) * 1.2, Math.sin(a) * r);
      parts.push(colour(g, k % 3 ? 0x3e604a : 0x597451));
    }
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach(g => g.dispose());
  return merged;
}

// The woods rasterised once onto a grid of `cell` metres, each cell holding the
// number of the wood it lies in (1-based; 0 outside, and in a wood's holes).
// Testing every terrain vertex and every candidate tree against every wood's
// outline took most of a second of the build; a lookup costs nothing.
export function woodMask(woods, reach = 640, cell = 4) {
  const n = Math.ceil((2 * reach) / cell), grid = new Uint8Array(n * n);
  const fill = (ring, value) => {
    for (let j = 0; j < n; j++) {
      const z = -reach + (j + 0.5) * cell, xs = [];
      for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[k];
        if ((az > z) !== (bz > z)) xs.push(ax + ((z - az) * (bx - ax)) / (bz - az));
      }
      xs.sort((a, b) => a - b);
      for (let m = 0; m + 1 < xs.length; m += 2) {
        const i0 = Math.max(0, Math.ceil((xs[m] + reach) / cell - 0.5)), i1 = Math.min(n - 1, Math.floor((xs[m + 1] + reach) / cell - 0.5));
        for (let i = i0; i <= i1; i++) grid[j * n + i] = value;
      }
    }
  };
  woods.forEach((w, index) => { fill(w.outer, index + 1); for (const h of w.holes || []) fill(h, 0); });
  return (x, z) => {
    const i = Math.floor((x + reach) / cell), j = Math.floor((z + reach) / cell);
    return i >= 0 && j >= 0 && i < n && j < n ? grid[j * n + i] : 0;
  };
}

function forest(points, { detail, cast, material, cellSize = Infinity }) {
  const group = new THREE.Group();
  for (const kind of ["broadleaf", "conifer"]) {
    const list = points.filter(p => p.kind === kind);
    if (!list.length) continue;
    const geometry = treeGeometry(kind, detail), batches = new Map();
    list.forEach((p, seed) => {
      const key = Number.isFinite(cellSize)
        ? `${Math.floor(p.x / cellSize)}:${Math.floor(p.z / cellSize)}`
        : "all";
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push({ p, seed });
    });
    for (const batch of batches.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, batch.length), o = new THREE.Object3D(), c = new THREE.Color();
      batch.forEach(({ p, seed }, instance) => {
        // Keep the original per-kind index as the random seed. Spatial
        // batching therefore changes only culling, never a tree's appearance.
        o.position.set(p.x, p.y - 0.1, p.z); o.rotation.set(0, hash(seed * 3.7 + p.x) * Math.PI * 2, 0);
        const s = p.scale; o.scale.set(s, s * (0.9 + hash(seed + 5) * 0.25), s); o.updateMatrix();
        mesh.setMatrixAt(instance, o.matrix);
        const autumn = hash(seed * 11 + Math.round(p.z));
        c.setRGB(0.85 + autumn * 0.25, 0.9 + hash(seed * 5) * 0.15, 0.8 + hash(seed) * 0.1);
        if (kind === "broadleaf" && autumn > 0.88) c.setRGB(1.35, 1.05, 0.55);
        mesh.setColorAt(instance, c);
      });
      // A single forest-wide bounds volume kept every instance in every draw.
      // Per-cell bounds let Three.js reject whole off-screen batches while all
      // visible trees retain the exact same geometry and material.
      mesh.computeBoundingBox(); mesh.computeBoundingSphere();
      mesh.castShadow = cast; mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}

// ---------------------------------------------------------------------------
// Streets: ribbons laid on the terrain, pavements beside the bigger ones, a
// dashed centre line on the through roads.

const ROAD = { primary: 8, secondary: 7.5, tertiary: 7, residential: 5.5, unclassified: 5.5, living_street: 5, service: 3.6, pedestrian: 4, footway: 2, path: 1.8, cycleway: 2, steps: 1.8 };

// The highest ground within a metre of a point: what a surface laid on the
// coarse terrain must stay above so that the terrain never shows through it.
const bridgeWidth = kind => ROAD[kind] + (["primary", "secondary", "tertiary", "residential", "unclassified"].includes(kind) ? 4.4 : 0);

const groundAbove = sample => (x, z) => Math.max(sample(x, z), sample(x + 1, z), sample(x - 1, z), sample(x, z + 1), sample(x, z - 1));

// A strip `width` wide along `points`, laid on the terrain. The terrain is a
// coarse mesh (20 m), so a strip sampled only at its edges would let the ground
// bulge up through it; instead it is a grid every 2 m along and at most 1.5 m
// across, each point at the highest ground just round it, so the ground never
// shows through a road or a pavement.
function ribbon(points, width, sample, lift, out, level = null) {
  const dense = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let k = 0; k < n; k++) dense.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  dense.push(points[points.length - 1]);
  const across = Math.max(1, Math.ceil(width / 1.5)), ground = groundAbove(sample);
  // On a bridge the surface follows the deck (`level`, over the way's length
  // from 0 to 1), not the ground under it.
  const total = dense.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - dense[i - 1][0], p[1] - dense[i - 1][1]) : 0), 0) || 1;
  let distance = 0;
  for (let i = 0; i < dense.length; i++) {
    const p = dense[i], a = dense[Math.max(0, i - 1)], b = dense[Math.min(dense.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const len = Math.hypot(tx, tz) || 1; tx /= len; tz /= len;
    if (i) distance += Math.hypot(p[0] - dense[i - 1][0], p[1] - dense[i - 1][1]);
    const base = out.pos.length / 3;
    for (let j = 0; j <= across; j++) {
      const s = (j / across - 0.5) * width, x = p[0] - tz * s, z = p[1] + tx * s;
      out.pos.push(x, (level ? level(distance / total) : ground(x, z)) + lift, z); out.uv.push(s, distance);
    }
    if (i) for (let j = 0; j < across; j++) {
      const k = base + j, prev = k - (across + 1);
      out.idx.push(prev, prev + 1, k, prev + 1, k + 1, k);
    }
  }
}

function meshOf({ pos, uv, idx }, material, order = 0) {
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); safeNormals(g);
  const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; mesh.renderOrder = order;
  return mesh;
}

// Distance from a point to a bridge's centre line, less its half width.
function nearBridge([x, z], bridges, margin) {
  return bridges.some(({ points, half }) => points.slice(1).some(([bx, bz], i) => {
    const [ax, az] = points[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(x - ax - t * dx, z - az - t * dz) < half + margin;
  }));
}

// A non-indexed geometry without the triangles over a bridge.
function withoutBridges(geometry, bridges) {
  if (!bridges.length) return geometry;
  const p = geometry.attributes.position, keep = [];
  for (let t = 0; t < p.count; t += 3) {
    const x = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3, z = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3;
    if (!nearBridge([x, z], bridges, 0.5)) keep.push(t);
  }
  if (keep.length * 3 === p.count) return geometry;
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const size = attribute.itemSize, array = new attribute.array.constructor(keep.length * 3 * size);
    keep.forEach((t, k) => array.set(attribute.array.subarray(t * size, (t + 3) * size), k * 3 * size));
    out.setAttribute(name, new THREE.BufferAttribute(array, size, attribute.normalized));
  }
  geometry.dispose();
  return out;
}

// A continuous channel with a submerged bed, depth-coloured sides and banks.
// Its footprint already passes beneath bridges, so it needs no overlay fills.
function river(geometry, sample, mats, decks = []) {
  const group = new THREE.Group(); group.name = "River";
  const p = geometry.attributes.position;
  const water = new THREE.Mesh(geometry, mats.river); water.name = "River surface";
  water.receiveShadow = true;
  const bed = new THREE.Mesh(geometry.clone().translate(0, -RIVER_DEPTH, 0), mats.riverBed);
  bed.name = "Submerged riverbed"; bed.receiveShadow = true;
  const body = new THREE.Mesh(riverVolume(geometry), mats.riverBody); body.name = "Water depth";
  group.add(bed, body, water);
  const walls = [], copes = [], wet = [], at = i => [p.getX(i), p.getY(i), p.getZ(i)], ground = groundAbove(sample);
  for (const { a, b, c } of riverBoundary(geometry)) {
    // End cross-sections at the scene boundary stay open to the wider river.
    if (Math.floor(a / 2) === Math.floor(b / 2)) continue;
    const A = at(a), B = at(b), C = at(c), len = Math.hypot(B[0] - A[0], B[2] - A[2]);
    if (len < 0.2) continue;
    let nx = -(B[2] - A[2]) / len, nz = (B[0] - A[0]) / len;
    if (nx * (C[0] - A[0]) + nz * (C[2] - A[2]) > 0) { nx = -nx; nz = -nz; }
    // Below a bridge the walls end under its deck.
    const topAt = t => {
      const x = lerp(A[0], B[0], t), z = lerp(A[2], B[2], t), surface = lerp(A[1], B[1], t), dx = (B[0] - A[0]) / len, dz = (B[2] - A[2]) / len;
      let sum = 0; for (const o of [-1.5, 0, 1.5]) sum += ground(x + nx * 0.5 + dx * o, z + nz * 0.5 + dz * o) / 3;
      const top = Math.max(surface + 0.55, sum + 0.15), deck = decks.find(({ points }) => nearBridge([x, z], [{ points, half: 6.3 }], 0));
      return deck ? Math.min(top, deck.deck(0) - 1.2, deck.deck(1) - 1.2) : top;
    };
    // Boxes whose top follows the bank instead of stepping down it.
    const slanted = (g, tilt, whole) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) if (whole || q.getY(i) > 0) q.setY(i, q.getY(i) + q.getX(i) * tilt); return g; };
    const count = Math.max(1, Math.ceil(len / 2));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count, x = lerp(A[0], B[0], t), z = lerp(A[2], B[2], t);
      const surface = lerp(A[1], B[1], t), ya = topAt(k / count), yb = topAt((k + 1) / count), top = (ya + yb) / 2, tilt = (yb - ya) / (len / count);
      const bottom = surface - RIVER_DEPTH - 0.2, h = top - bottom, ry = -Math.atan2(B[2] - A[2], B[0] - A[0]);
      const mx = x + nx * 0.25, mz = z + nz * 0.25;
      walls.push(slanted(box(len / count + 0.04, h, 0.5), tilt, false).rotateY(ry).translate(mx, bottom + h / 2, mz));
      copes.push(slanted(box(len / count + 0.05, 0.12, 0.62), tilt, true).rotateY(ry).translate(mx, top + 0.06, mz));
      wet.push(box(len / count + 0.04, 0.28, 0.025).rotateY(ry).translate(x - nx * 0.015, surface - 0.06, z - nz * 0.015));
    }
  }
  const damp = mats.riverWall.clone(); damp.color.set(0x536051);
  for (const [parts, material] of [[walls, mats.riverWall], [copes, mats.concrete], [wet, damp]]) {
    if (!parts.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    parts.forEach(g => g.dispose());
  }
  return group;
}

// A bridge along a way: a straight deck from the ground at one end to the
// ground at the other, with the road on it rather than draped over the
// ground below; a concrete slab 0.8 m deep, kerbs and open steel railings
// along both sides, and an abutment into each bank. Returns the
// deck's height over the way (0 to 1), for the road surfaces.
function bridgeProfile(points, sample, width) {
  const ground = groundAbove(sample), first = points[0], last = points[points.length - 1];
  const landing = (p, q) => {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / len, nz = (q[0] - p[0]) / len;
    let y = -Infinity;
    for (let s = -width / 2; s <= width / 2; s += 0.5) y = Math.max(y, ground(p[0] + nx * s, p[1] + nz * s));
    return y;
  };
  const y0 = landing(first, points[1]), y1 = landing(last, points[points.length - 2]);
  return t => lerp(y0, y1, t);
}

function bridge(points, width, out, level) {
  const first = points[0], last = points[points.length - 1], y0 = level(0), y1 = level(1);
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1])), total = lengths.reduce((a, b) => a + b, 0) || 1;
  const deck = width + 0.6;
  let done = 0;
  points.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = points[i], len = lengths[i], ya = level(done / total), yb = level((done + len) / total);
    done += len;
    if (len < 0.01) return;
    const dx = (bx - ax) / len, dz = (bz - az) / len, nx = -dz, nz = dx, ry = -Math.atan2(dz, dx), slope = Math.atan2(yb - ya, len);
    const place = (g, side, y) => g.rotateZ(slope).rotateY(ry).translate((ax + bx) / 2 + nx * side, (ya + yb) / 2 + y, (az + bz) / 2 + nz * side);
    out.concrete.push(place(box(Math.hypot(len, yb - ya) + 0.08, 0.8, deck), 0, 0.02 - 0.4));
    for (const side of [-1, 1]) {
      const edge = side * (deck / 2 - 0.16);
      out.concrete.push(place(box(Math.hypot(len, yb - ya) + 0.08, 0.24, 0.32), edge, 0.17));
      for (const railY of [0.64, 1.18]) out.steel.push(place(box(Math.hypot(len, yb - ya) + 0.08, 0.065, 0.075), edge, railY));
      const posts = Math.max(1, Math.ceil(len / 1.6));
      for (let j = 0; j <= posts; j++) {
        const t = j / posts, x = lerp(ax, bx, t) + nx * edge, z = lerp(az, bz, t) + nz * edge;
        out.steel.push(box(0.065, 0.94, 0.065).rotateY(ry).translate(x, lerp(ya, yb, t) + 0.73, z));
      }
    }
  });
  // The abutments, under the deck's ends, down into the banks.
  for (const [[px, pz], [qx, qz], y] of [[first, points[1], y0], [last, points[points.length - 2], y1]]) {
    const len = Math.hypot(px - qx, pz - qz) || 1, dx = (px - qx) / len, dz = (pz - qz) / len;
    out.concrete.push(box(1.2, 6, deck).rotateY(-Math.atan2(dz, dx)).translate(px - dx * 0.5, y + 0.02 - 0.8 - 3, pz - dz * 0.5));
  }
  return level;
}

function streets(data, sample, mats) {
  const group = new THREE.Group(); group.name = "Streets";
  const buckets = { road: { pos: [], uv: [], idx: [] }, walk: { pos: [], uv: [], idx: [] }, path: { pos: [], uv: [], idx: [] }, mark: { pos: [], uv: [], idx: [] } };
  const structure = { concrete: [], steel: [] };
  const profiles = new Map(), landings = [];
  for (const way of data) {
    if (!way.bridge || !ROAD[way.kind]) continue;
    const width = bridgeWidth(way.kind), level = way.deck || bridgeProfile(way.points, sample, width);
    profiles.set(way, level);
    const points = way.points;
    for (const [p, q, y] of [[points[0], points[1], level(0)], [points.at(-1), points.at(-2), level(1)]]) {
      const len = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
      landings.push({ p, dx: (p[0] - q[0]) / len, dz: (p[1] - q[1]) / len, y, half: width / 2 + 1.5 });
    }
  }
  // Ease adjoining road ribbons up to the same full-width bridge landing.
  // Otherwise the terrain sampled at either road edge pierces the deck ends.
  const approach = (x, z) => {
    let y = sample(x, z);
    for (const landing of landings) {
      const dx = x - landing.p[0], dz = z - landing.p[1];
      const along = dx * landing.dx + dz * landing.dz, across = Math.abs(dx * landing.dz - dz * landing.dx);
      if (along < -2 || along > 14 || across > landing.half) continue;
      const t = clamp(along / 14, 0, 1), blend = 1 - t * t * (3 - 2 * t);
      y = Math.max(y, lerp(y, landing.y, blend));
    }
    return y;
  };
  for (const way of data) {
    const width = ROAD[way.kind]; if (!width) continue;
    const lift = 0.12, footway = ["footway", "path", "cycleway", "steps", "pedestrian"].includes(way.kind), walks = !footway && !["service", "living_street"].includes(way.kind);
    const level = way.deck || (way.bridge ? bridge(way.points, bridgeWidth(way.kind), structure, profiles.get(way)) : null);
    if (footway) { ribbon(way.points, width, approach, lift, buckets.path, level); continue; }
    if (walks) ribbon(way.points, width + 4.4, approach, lift - 0.05, buckets.walk, level);
    ribbon(way.points, width, approach, lift, buckets.road, level);
    if (["primary", "secondary", "tertiary"].includes(way.kind)) ribbon(way.points, 0.14, approach, lift + 0.02, buckets.mark, level);
  }
  for (const [key, list] of Object.entries(structure)) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), key === "steel" ? mats.steel : mats.concrete);
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    list.forEach(g => g.dispose());
  }
  group.userData.road = groundAbove(approach);
  const roadMat = mats.asphalt, walkMat = new THREE.MeshStandardMaterial({ color: 0x9d9a92, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xa39a86, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
  const markMat = new THREE.MeshStandardMaterial({ color: 0xf0efe8, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4 });
  markMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float vDash;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvDash = uv.y;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vDash;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (fract(vDash / 9.0) > 0.45) discard;");
  };
  const road = roadMat.clone(); road.polygonOffset = true; road.polygonOffsetFactor = -2;
  for (const [name, mat, order] of [["walk", walkMat, 1], ["path", pathMat, 2], ["road", road, 2], ["mark", markMat, 3]]) { const m = meshOf(buckets[name], mat, order); if (m) group.add(m); }
  return group;
}

// ---------------------------------------------------------------------------
// The plot: asphalt, lawns and paving (with kerbs, clipped to the plot),
// parking, the playground, lamps, benches, cars and a few people for scale.

function slab(ring, top, thickness, capMaterial, sideMaterial) {
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); g.translate(0, top - thickness, 0);
  const mesh = new THREE.Mesh(g, [capMaterial, sideMaterial]);
  mesh.receiveShadow = true;
  return mesh;
}

const rect = (from, to) => [[from[0], from[1]], [to[0], from[1]], [to[0], to[1]], [from[0], to[1]]];

// Three kinds of car, a hatchback, a saloon and an SUV, in parts that take
// their own materials: paint (the lower body, roof, the pillars round the
// windows, mirrors, door handles), glass (the cabin), tyres, rims (a ring,
// five spokes and a hub on each wheel, and the number plates), headlamps,
// rear lamps, and trim (the dark plastic of the sills, the grille and the
// rear valance, the seams of the doors, the wheel housings). Nose along +x,
// width along z, wheels on the ground at y = 0; the lower body is cut round
// the wheels, the cabin sits narrower on it.
export const CAR_KINDS = {
  hatch: { length: 4.1, wheelbase: 2.55, r: 0.31, sill: 0.3, belt: 0.95, tail: 0.98, width: 1.76, cabin: [[1.02, 0.95], [0.3, 1.43], [-1.4, 1.46], [-1.92, 1.02]] },
  saloon: { length: 4.75, wheelbase: 2.85, r: 0.32, sill: 0.29, belt: 0.92, tail: 0.97, width: 1.82, cabin: [[1.15, 0.92], [0.38, 1.41], [-0.95, 1.43], [-1.62, 0.99]] },
  suv: { length: 4.6, wheelbase: 2.75, r: 0.37, sill: 0.4, belt: 1.08, tail: 1.12, width: 1.86, cabin: [[1.02, 1.08], [0.32, 1.63], [-1.78, 1.67], [-2.08, 1.16]] }
};

export function carGeometry(k) {
  const h = k.length / 2, wb = k.wheelbase / 2, R = k.r + 0.07, flat = g => { const n = g.index ? g.toNonIndexed() : g; if (n !== g) g.dispose(); n.clearGroups(); return n; };
  const merge = list => mergeGeometries(list.map(flat), false);
  // Lower body: along the sill, up round each wheel, over the bonnet and boot.
  const s = new THREE.Shape();
  s.moveTo(-h + 0.08, k.sill);
  for (const cx of [-wb, wb]) {
    s.lineTo(cx - R, k.sill); s.lineTo(cx - R, k.r);
    for (let i = 1; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; s.lineTo(cx + R * Math.cos(a), k.r + R * Math.sin(a)); }
    s.lineTo(cx + R, k.sill);
  }
  s.lineTo(h - 0.08, k.sill); s.lineTo(h, k.sill + 0.14); s.lineTo(h + 0.02, k.belt - 0.3);
  s.quadraticCurveTo(h, k.belt - 0.12, h - 0.25, k.belt - 0.08); s.lineTo(k.cabin[0][0], k.belt);
  s.lineTo(k.cabin[3][0], k.tail); s.quadraticCurveTo(-h + 0.05, k.tail, -h, k.tail - 0.14);
  s.lineTo(-h - 0.02, k.sill + 0.2); s.closePath();
  const lower = new THREE.ExtrudeGeometry(s, { depth: k.width - 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(k.width - 0.1) / 2);
  // The cabin, all glass, a little narrower; its roof, pillars and mirrors painted.
  const cab = new THREE.Shape(k.cabin.map(([x, y]) => new THREE.Vector2(x, y)));
  const cabinWidth = k.width - 0.26;
  const glass = new THREE.ExtrudeGeometry(cab, { depth: cabinWidth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }).translate(0, 0, -cabinWidth / 2);
  const [, top0, top1] = k.cabin;
  // The roof and the pillar stand clear of the glass (its bevel reaches 3 cm
  // out): surfaces a few millimetres apart flicker against each other.
  const roofShape = new THREE.Shape([new THREE.Vector2(top0[0] - 0.06, top0[1] - 0.05), new THREE.Vector2(top1[0] + 0.06, top1[1] - 0.05), new THREE.Vector2(top1[0] + 0.02, top1[1] + 0.07), new THREE.Vector2(top0[0] - 0.1, top0[1] + 0.065)]);
  const roof = new THREE.ExtrudeGeometry(roofShape, { depth: cabinWidth + 0.1, bevelEnabled: false }).translate(0, 0, -(cabinWidth + 0.1) / 2);
  const pillarX = (top0[0] + top1[0]) / 2 - 0.1, pillarH = (top0[1] + top1[1]) / 2 - k.belt;
  // The pillars either side of the windscreen and of the rear window, over
  // the glass: a strip from one corner of the cabin to the next.
  const strut = ([ax, ay], [bx, by], side) => new THREE.BoxGeometry(Math.hypot(bx - ax, by - ay) + 0.04, 0.085, 0.05).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, side * (cabinWidth / 2 + 0.012));
  const sides = [-1, 1], out = k.width / 2;
  const paint = merge([lower, roof,
    new THREE.BoxGeometry(0.09, pillarH, cabinWidth + 0.1).translate(pillarX, k.belt + pillarH / 2, 0),
    ...sides.flatMap(side => [
      strut(k.cabin[0], k.cabin[1], side), strut(k.cabin[2], k.cabin[3], side),
      new THREE.BoxGeometry(0.12, 0.08, 0.16).translate(k.cabin[0][0] - 0.12, k.belt + 0.06, side * (out + 0.03)),
      ...[pillarX + 0.5, pillarX - 0.42].map(x => new THREE.BoxGeometry(0.15, 0.028, 0.03).translate(x, k.belt - 0.13, side * (out + 0.008)))
    ])]);
  const wheelZ = side => side * (out - 0.14), face = side => side * (out - 0.14 + 0.112);
  const tyres = merge([-wb, wb].flatMap(x => sides.flatMap(side => [
    new THREE.CylinderGeometry(k.r, k.r, 0.22, 20).rotateX(Math.PI / 2).translate(x, k.r, wheelZ(side)),
    new THREE.CylinderGeometry(k.r * 0.9, k.r * 0.9, 0.225, 20).rotateX(Math.PI / 2).translate(x, k.r, wheelZ(side))
  ])));
  const rims = merge([
    ...[-wb, wb].flatMap(x => sides.flatMap(side => [
      new THREE.TorusGeometry(k.r * 0.63, 0.022, 6, 22).translate(x, k.r, face(side)),
      new THREE.CylinderGeometry(k.r * 0.17, k.r * 0.17, 0.03, 10).rotateX(Math.PI / 2).translate(x, k.r, face(side)),
      ...Array.from({ length: 5 }, (_, i) => new THREE.BoxGeometry(0.05, k.r * 0.56, 0.02).translate(0, k.r * 0.38, 0).rotateZ((i / 5) * Math.PI * 2 + x).translate(x, k.r, face(side)))
    ])),
    new THREE.BoxGeometry(0.02, 0.11, 0.5).translate(h + 0.012, k.sill + 0.16, 0),
    new THREE.BoxGeometry(0.02, 0.11, 0.5).translate(-h - 0.022, k.sill + 0.3, 0)
  ]);
  const head = merge(sides.map(side => new THREE.BoxGeometry(0.07, 0.085, 0.4).translate(h - 0.025, k.belt - 0.2, side * (out - 0.3))));
  const rear = merge(sides.map(side => new THREE.BoxGeometry(0.06, 0.1, 0.4).translate(-h - 0.012, k.tail - 0.13, side * (out - 0.27))));
  const trim = merge([
    ...sides.flatMap(side => [
      new THREE.BoxGeometry(k.wheelbase - 2 * R - 0.06, 0.085, 0.03).translate(0, k.sill + 0.045, side * (out + 0.004)),
      ...[k.cabin[0][0] - 0.02, pillarX - 0.03, k.cabin[3][0] + 0.12].map(x => new THREE.BoxGeometry(0.012, k.belt - k.sill - 0.14, 0.012).translate(x, (k.belt + k.sill) / 2 + 0.03, side * (out + 0.003))),
      new THREE.BoxGeometry(k.cabin[0][0] - k.cabin[3][0] - 0.1, 0.014, 0.012).translate((k.cabin[0][0] + k.cabin[3][0]) / 2 + 0.05, k.belt - 0.01, side * (out - 0.035)),
      ...[-wb, wb].map(x => new THREE.CylinderGeometry(R - 0.01, R - 0.01, 0.2, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(x, k.r, side * (out - 0.36)))
    ]),
    new THREE.BoxGeometry(0.05, 0.15, k.width - 0.5).translate(h + 0.004, k.sill + 0.34, 0),
    new THREE.BoxGeometry(0.06, 0.1, k.width - 0.3).translate(h - 0.01, k.sill + 0.03, 0),
    new THREE.BoxGeometry(0.06, 0.13, k.width - 0.36).translate(-h + 0.005, k.sill + 0.06, 0)
  ]);
  return { paint, glass: flat(glass), tyres, rims, head, rear, trim };
}

// A standing figure about 1.72 m tall, feet at the origin, facing +z, in
// parts that take their own colours: shirt (torso and arms), trousers, skin
// (neck, head, hands), hair, and a headscarf worn instead of the hair.
function personGeometry() {
  const merge = list => { const g = mergeGeometries(list, false); list.forEach(p => p.dispose()); return g; };
  const shirt = merge([
    new THREE.CylinderGeometry(0.19, 0.16, 0.58, 10).scale(1, 1, 0.62).translate(0, 1.17, 0),
    new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 0.62).translate(0, 1.46, 0),
    ...[-1, 1].map(side => new THREE.CylinderGeometry(0.052, 0.042, 0.6, 6).rotateZ(side * 0.07).translate(side * 0.235, 1.16, 0))
  ]);
  const trousers = merge([
    new THREE.CylinderGeometry(0.17, 0.16, 0.16, 10).scale(1, 1, 0.66).translate(0, 0.87, 0),
    ...[-1, 1].map(side => new THREE.CylinderGeometry(0.075, 0.058, 0.8, 7).translate(side * 0.088, 0.44, 0)),
    ...[-1, 1].map(side => new THREE.BoxGeometry(0.1, 0.07, 0.24).translate(side * 0.088, 0.035, 0.04))
  ]);
  const skin = merge([
    new THREE.CylinderGeometry(0.048, 0.055, 0.1, 7).translate(0, 1.52, 0),
    new THREE.SphereGeometry(0.105, 12, 9).scale(0.92, 1.12, 1).translate(0, 1.62, 0.005),
    ...[-1, 1].map(side => new THREE.SphereGeometry(0.045, 7, 5).scale(1, 1.3, 1).translate(side * 0.255, 0.83, 0))
  ]);
  const hair = new THREE.SphereGeometry(0.112, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.94, 1.1, 1.02).translate(0, 1.635, -0.008);
  const scarf = merge([
    new THREE.SphereGeometry(0.128, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.72).scale(0.95, 1.12, 1.05).translate(0, 1.625, -0.01),
    new THREE.CylinderGeometry(0.1, 0.21, 0.24, 10, 1, true).scale(1, 1, 0.8).translate(0, 1.42, -0.005)
  ]);
  return { shirt, trousers, skin, hair, scarf };
}

// A driveway across the pavement: a grid over the quad [plot side a, b; kerb
// side c, d] that ramps from the plot's level at its edge down onto the
// terrain at the kerb, where it lies a little above the pavement and just
// under the road, so it neither floats over the street nor fights either one.
function driveway([a, b, c, d], sample, material) {
  const pos = [], uv = [], idx = [], n = 8, m = 4, ground = groundAbove(sample);
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / m;
    const x = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v;
    const z = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v;
    pos.push(x, (1 - v) * 0.035 + v * (ground(x, z) + 0.09), z); uv.push(x, -z);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const k = j * (n + 1) + i;
    idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
  }
  return meshOf({ pos, uv, idx }, material, 1);
}

// A clipped hedge along a path (site metres), about 1 m high and 0.8 m thick:
// its top rounded, its sides and top a little uneven the way a hedge grows
// between two clippings, its green darker towards the ground and varying
// along it. At the path's corners the section turns with it; both ends are
// closed. UVs in metres, for the leaf texture.
function hedgeGeometry(path, { height = 1.0, width = 0.82 } = {}) {
  const profile = [[-0.5, 0], [-0.52, 0.35], [-0.5, 0.72], [-0.4, 0.9], [-0.18, 1], [0.18, 1], [0.4, 0.9], [0.5, 0.72], [0.52, 0.35], [0.5, 0]];
  const wave = (s, k) => 0.5 * Math.sin(s * 1.7 + k * 2.1) + 0.3 * Math.sin(s * 3.9 + k * 1.3 + 1) + 0.2 * Math.sin(s * 7.3 + k * 0.7 + 2);
  // Samples every 0.3 m, with the direction at each (averaged at the corners).
  const samples = [];
  let s = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 0.3));
    for (let k = i ? 1 : 0; k <= n; k++) samples.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, s: s + (len * k) / n });
    s += len;
  }
  samples.forEach((p, i) => {
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p.nx = -(b.z - a.z) / l; p.nz = (b.x - a.x) / l;
  });
  const pos = [], col = [], uv = [], idx = [], dark = new THREE.Color(0x2c4a26), light = new THREE.Color(0x5d8a47), c = new THREE.Color();
  const arc = profile.map((p, k) => (k ? Math.hypot((p[0] - profile[k - 1][0]) * width, (p[1] - profile[k - 1][1]) * height) : 0)).reduce((acc, d, k) => (acc.push((acc[k - 1] || 0) + d), acc), []);
  for (const p of samples) {
    const tall = height * (1 + 0.05 * Math.sin(p.s * 0.45) + 0.025 * wave(p.s, 9)), swell = 1 + 0.04 * wave(p.s, 5);
    profile.forEach(([u, v], k) => {
      const bumpy = v > 0 ? 0.035 * wave(p.s * 1.6, k) : 0;
      const across = u * width * swell + Math.sign(u) * bumpy, y = v * tall + (v > 0.85 ? 0.03 * wave(p.s * 1.3, k + 4) : 0);
      pos.push(p.x + p.nx * across, y, p.z + p.nz * across);
      c.copy(dark).lerp(light, Math.min(1, v * 0.9 + 0.1)).multiplyScalar(0.9 + 0.1 * wave(p.s * 0.7, k + 2));
      col.push(c.r, c.g, c.b); uv.push(p.s, arc[k]);
    });
  }
  const m = profile.length;
  for (let i = 0; i < samples.length - 1; i++) for (let k = 0; k < m - 1; k++) {
    // Wound so that the faces look outwards (the profile runs from the
    // left-hand side over the top to the right-hand side of the path).
    const a = i * m + k, b = a + m;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  // End caps: a fan from each end's middle, both ways round so that it is
  // solid from either side.
  for (const i of [0, samples.length - 1]) {
    const base = i * m, centre = pos.length / 3;
    pos.push(samples[i].x, height * 0.5, samples[i].z); col.push(dark.r, dark.g, dark.b); uv.push(0, 0);
    for (let k = 0; k < m - 1; k++) idx.push(centre, base + k, base + k + 1, centre, base + k + 1, base + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// A convex ring moved in by `d` metres on every side.
function insetConvex(ring, d) {
  const n = ring.length, area = ring.reduce((sum, [x0, z0], i) => { const [x1, z1] = ring[(i + 1) % n]; return sum + x0 * z1 - x1 * z0; }, 0), sign = Math.sign(area) || 1;
  // Each edge as a line moved inwards: a point on it and its direction.
  const lines = ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % n], len = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / len, dz = (bz - az) / len;
    const nx = -dz * sign, nz = dx * sign;
    return { x: ax + nx * d, z: az + nz * d, dx, dz };
  });
  // Each corner where two neighbouring lines cross.
  return lines.map((l, i) => {
    const p = lines[(i + n - 1) % n], det = p.dx * l.dz - p.dz * l.dx;
    if (Math.abs(det) < 1e-9) return [l.x, l.z];
    const t = ((l.x - p.x) * l.dz - (l.z - p.z) * l.dx) / det;
    return [p.x + p.dx * t, p.z + p.dz * t];
  });
}

// `freeBays`: [row, index] pairs of PARKING bays that stay empty (the walk on
// /veranstaltungen parks in one of them).
function buildSite(data, mats, place, sample, { freeBays = [] } = {}) {
  const group = new THREE.Group(); group.name = "Site"; let site_bushes = null;
  const parcel = data.parcel;
  const clip = ring => clipToConvex(ring, parcel);
  const mosque = pts => pts.map(p => toSite(p, place));

  // The plot's ground: asphalt, with its edge a kerb's height above the
  // terrain (which scripts/build-moschee-site.py levels onto the plot).
  group.add(slab(parcel, 0.02, 0.4, mats.asphalt, mats.kerb));
  // The two ways in: driveways across the pavement, flush with it.
  const drive = mats.asphalt.clone(); drive.polygonOffset = true; drive.polygonOffsetFactor = -1.5; drive.side = THREE.DoubleSide;
  for (const ring of Object.values(ENTRANCES)) { const d = driveway(ring, sample, drive); if (d) group.add(d); }
  const L = HALL.length / 2, W = HALL.width / 2, apron = GROUNDS.apron;
  // Paving, in pieces that meet but never overlap (overlapping surfaces at one
  // height flicker): the apron round the whole mosque, widened before the end
  // wall into the entrance plaza; the walk from the car park in the west past
  // the minaret, and its branch to the şadırvan. No path crosses the front
  // garden: in the film (~0:41) the emblem front stands behind a strip of lawn
  // and shrubs.
  const fountain = GROUNDS.fountain;
  const paving = [
    mosque(rect([-L - ANNEX.depth - GROUNDS.plaza, -W - apron], [L + apron, W + apron])),
    mosque(rect([-L - ANNEX.depth, W + apron], [GROUNDS.playground.from[0] - 0.5, W + apron + 3])),
    mosque(rect([fountain.centre[0] - 0.9, W + apron + 3], [fountain.centre[0] + 0.9, fountain.centre[1] - fountain.radius + 0.4]))
  ];
  // Lawns: the front garden and the street frontage, the garden round the
  // playground. The strip west of the culture building is car park, and the
  // building itself now reaches the plot's back wall.
  const lawns = [
    mosque(rect([L + apron, -W - 3], [L + apron + 9, W + 3])),
    // (The street frontage stops at the car park's street-side aisle.)
    [[4, 9.32], [4, 14.5], [30, 14], [54, 14], [58.5, 8.5], [50, 5.5], [26, 3.5], [19.76, 2.11]],
    mosque(rect([-L - ANNEX.depth, W + apron], [L + apron, W + apron + 9])),
  ];
  // Stacked by height where they overlap: lawn over asphalt, paths and the
  // playground over lawn. Lawns that overlap each other each get their own
  // height, a centimetre apart, so that no two of them share a plane.
  const lawnRings = lawns.map(clip).filter(c => c.length > 2);
  lawnRings.forEach((c, i) => group.add(slab(c, 0.1 + i * 0.01, 0.25, mats.lawn, mats.kerb)));
  // The paving stops at the hedge (0.7 m in from the plot's edge, 0.8 m thick),
  // which stands in the lawn.
  const insideHedge = insetConvex(parcel, 1.2);
  for (const ring of paving) { const c = clipToConvex(ring, insideHedge); if (c.length > 2) group.add(slab(c, 0.16, 0.3, mats.paving, mats.kerb)); }
  const play = mosque(rect(GROUNDS.playground.from, GROUNDS.playground.to));
  group.add(slab(play, 0.18, 0.3, mats.rubber, mats.kerb));

  const kit = new Kit(), m4 = () => new THREE.Matrix4();
  const put = (key, g, x, y, z, ry = 0) => kit.add(key, g, m4().makeTranslation(x, y, z).multiply(m4().makeRotationY(ry)));
  const mosqueAngle = place.angle;
  const inMosque = (x, y, z, ry = 0) => { const [sx, sz] = toSite([x, z], place); return [sx, y, sz, ry + mosqueAngle]; };

  // Parking, row by row: a white line at every bay's edge (one line between
  // neighbours), a line along the heads of the double row, concrete wheel
  // stops where the heads meet a wall or a fence, and the accessible bays
  // painted blue with the wheelchair sign.
  const bays = parkingBays();
  PARKING.forEach(row => {
    const width = row.width || 2.5, depth = row.depth || 5, c = Math.cos(row.angle), s = Math.sin(row.angle), head = -(row.aisle || 1);
    const rowAt = (u, v) => [row.start[0] + u * c + v * s, row.start[1] - u * s + v * c];
    for (let k = 0; k <= row.count; k++) { const [x, z] = rowAt(k * width, 0); put("line", box(0.12, 0.02, depth), x, 0.035, z, row.angle); }
    if (!row.stops && depth === 5) { const [x, z] = rowAt((row.count * width) / 2, head * depth / 2); put("line", box(row.count * width + 0.12, 0.02, 0.12), x, 0.035, z, row.angle); }
    for (let k = 0; k < row.count; k++) {
      const u = (k + 0.5) * width;
      if (row.stops && depth === 5) { const [x, z] = rowAt(u, head * (depth / 2 - 0.75)); put("kerb", box(1.5, 0.12, 0.16), x, 0.08, z, row.angle); }
      if (row.kind === "accessible") {
        const [x, z] = rowAt(u, 0); put("accessibleBlue", box(width - 0.14, 0.012, depth - 0.14), x, 0.03, z, row.angle);
        const [sx, sz] = rowAt(u, -head * 0.8); kit.add("wheelchairSign", new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), m4().makeTranslation(sx, 0.04, sz).multiply(m4().makeRotationY(row.angle + (head > 0 ? 0 : Math.PI))));
      }
    }
  });
  // The hedge along the street (HEDGE in lib/mosqueModelPlan.js), from one
  // driveway round the corner to the other; the white slatted fence along the
  // east drive (film ~0:38), north of the Karl-Benz-Straße driveway.
  const run = (key, [ax, az], [bx, bz], g, y) => put(key, g(Math.hypot(bx - ax, bz - az)), (ax + bx) / 2, y, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
  const hedgeRow = new THREE.Mesh(hedgeGeometry(HEDGE), mats.hedgeRow);
  hedgeRow.castShadow = hedgeRow.receiveShadow = true; hedgeRow.name = "Hedge";
  group.add(hedgeRow);
  for (const [a, b] of [[[59.7, -13.3], [60.6, -16]], [[60.6, -16], [54, -46]]]) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(len / 2.2);
    for (let i = 0; i <= n; i++) { const t = i / n; put("pole", box(0.08, 1.5, 0.08), a[0] + (b[0] - a[0]) * t, 0.77, a[1] + (b[1] - a[1]) * t); }
    for (const y of [0.35, 0.75, 1.15]) run("picket", a, b, l => box(l, 0.3, 0.03), y);
  }

  // Playground (film ~1:16), 12 × 5.9 m on a red rubber floor inside a white
  // picket fence, laid out so nothing crosses the fence or another piece's
  // play space: the gate on the side of the mosque's paving; to the west a
  // timber tower with a roofed deck, a ladder up its west side and a slide
  // down its east side; to the east a swing set of two seats between A-frames;
  // at the back a sandpit, and by the gate a spring rider for the smallest.
  const P = (x, z) => [GROUNDS.playground.from[0] + x, GROUNDS.playground.from[1] + z];
  const T = (key, g, [x, z], y, ry = 0) => { const [sx, , sz, r] = inMosque(x, y, z, ry); put(key, g, sx, y, sz, r); };
  // T with a further turn about the piece's own centre (ladder, slide, swing legs).
  const TM = (key, g, [x, z], y, turn) => { const [sx, , sz, r] = inMosque(x, y, z); kit.add(key, g, m4().makeTranslation(sx, y, sz).multiply(m4().makeRotationY(r)).multiply(turn)); };
  const G = 0.18, deck = G + 1.2;   // the rubber floor, and the tower's deck on it

  // The tower: four posts, a deck, plank walls to the north and south, a
  // pyramid roof.
  const tower = P(2.2, 2.8), [tx, tz] = tower;
  for (const [dx, dz] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) T("timber", box(0.12, 2.5, 0.12), [tx + dx, tz + dz], G + 1.25);
  T("timber", box(1.82, 0.08, 1.82), tower, deck);
  for (const dz of [-0.88, 0.88]) {
    T("timber", box(1.7, 0.55, 0.05), [tx, tz + dz], deck + 0.36);
    T("timber", box(1.82, 0.06, 0.1), [tx, tz + dz], deck + 0.66);
  }
  T("slide", new THREE.ConeGeometry(1.4, 0.9, 4, 1).rotateY(Math.PI / 4), tower, G + 2.5 + 0.45);
  // The ladder up the west side: two rails and rungs, leaning onto the deck.
  const lean = Math.atan2(0.8, 1.2), rail = Math.hypot(0.8, 1.2);
  for (const dz of [-0.28, 0.28]) TM("timber", box(0.06, rail, 0.06), [tx - 0.85 - 0.4, tz + dz], G + 0.6, m4().makeRotationZ(-lean));
  for (let h = 0.25; h < 1.2; h += 0.28) T("timber", box(0.05, 0.05, 0.56), [tx - 0.85 - 0.8 + (h / 1.2) * 0.8, tz], G + h);
  // The slide down the east side: a chute with rails, then a flat run-out on
  // two legs, ending in the middle of the playground.
  const drop = 0.9, reach = 2.2, tilt = Math.atan2(drop, reach), chute = Math.hypot(drop, reach), sx0 = tx + 0.9;
  TM("slide", box(chute, 0.04, 0.5), [sx0 + reach / 2, tz], deck - drop / 2, m4().makeRotationZ(-tilt));
  for (const dz of [-0.26, 0.26]) TM("slide", box(chute, 0.22, 0.04), [sx0 + reach / 2, tz + dz], deck - drop / 2 + 0.1, m4().makeRotationZ(-tilt));
  T("slide", box(0.6, 0.04, 0.5), [sx0 + reach + 0.3, tz], deck - drop);
  for (const dz of [-0.26, 0.26]) T("slide", box(0.6, 0.12, 0.04), [sx0 + reach + 0.3, tz + dz], deck - drop + 0.06);
  for (const dz of [-0.2, 0.2]) T("pole", box(0.05, deck - drop - G, 0.05), [sx0 + reach + 0.5, tz + dz], (deck - drop + G) / 2);

  // The swing set: a beam on an A-frame at each end, two seats on chains.
  const swing = P(9.3, 3.0), [wx, wz] = swing, beam = G + 2.3, splay = 0.75;
  T("pole", new THREE.CylinderGeometry(0.06, 0.06, 3.4, 12).rotateZ(Math.PI / 2), swing, beam);
  const legTilt = Math.atan2(splay, beam - G), leg = Math.hypot(splay, beam - G);
  for (const dx of [-1.55, 1.55]) {
    for (const side of [-1, 1]) TM("timber", box(0.12, leg, 0.12), [wx + dx, wz + (side * splay) / 2], (beam + G) / 2, m4().makeRotationX(-side * legTilt));
    T("timber", box(0.08, 0.08, 2 * splay * (1 - 0.7 / (beam - G)) + 0.1), [wx + dx, wz], G + 0.7);
  }
  for (const dx of [-0.75, 0.75]) {
    for (const cx of [-0.2, 0.2]) T("steel", new THREE.CylinderGeometry(0.012, 0.012, beam - (G + 0.45), 6), [wx + dx + cx, wz], (beam + G + 0.45) / 2);
    T("rubberSeat", box(0.46, 0.05, 0.18), [wx + dx, wz], G + 0.45);
  }

  // The sandpit at the back: a timber frame and sand.
  const pit = P(6.1, 4.4), [px, pz] = pit;
  for (const dz of [-0.9, 0.9]) T("timber", box(2.3, 0.3, 0.12), [px, pz + dz], G + 0.15);
  for (const dx of [-1.1, 1.1]) T("timber", box(0.12, 0.3, 1.8), [px + dx, pz], G + 0.15);
  T("sand", box(2.1, 0.22, 1.68), pit, G + 0.11);

  // A spring rider near the gate.
  const rider = P(5.2, 1.4);
  T("steel", new THREE.CylinderGeometry(0.1, 0.1, 0.45, 12), rider, G + 0.23);
  T("slide", box(0.7, 0.3, 0.26), rider, G + 0.6);
  T("slide", box(0.22, 0.3, 0.24), [rider[0] + 0.3, rider[1]], G + 0.85);
  T("pole", box(0.04, 0.04, 0.4), [rider[0] + 0.2, rider[1]], G + 0.95);

  // The picket fence round it, with a gate towards the mosque's paving, set
  // between two of the bollard lights.
  const pr = rect(GROUNDS.playground.from, GROUNDS.playground.to), gate = { x: 1.9, half: 0.55 };
  for (let e = 0; e < 4; e++) {
    const a = pr[e], b = pr[(e + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(len / 0.16);
    const turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    const open = x => e === 0 && Math.abs(x - gate.x) < gate.half;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      if (!open(x)) T("picket", box(0.08, 0.95, 0.025), [x, z], 0.6, turn);
    }
    // Rails, in two pieces either side of the gate on the gate's side.
    const spans = e === 0 ? [[a[0], gate.x - gate.half], [gate.x + gate.half, b[0]]].map(([x0, x1]) => [[x0, a[1]], [x1, a[1]]]) : [[a, b]];
    for (const [p, q] of spans) for (const y of [0.35, 0.85]) T("picket", box(Math.hypot(q[0] - p[0], q[1] - p[1]), 0.06, 0.03), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], y, turn);
    T("picket", box(0.1, 1.1, 0.1), a, 0.6);
  }
  for (const dx of [-gate.half, gate.half]) T("pole", box(0.08, 1.15, 0.08), [gate.x + dx, pr[0][1]], 0.62);

  // A hexagonal gazebo beside the playground (film ~0:54), on its own paved
  // floor against the mosque's paving and well inside the street hedge: a
  // table and benches under a six-sided roof.
  const gz = GROUNDS.gazebo.centre;
  const hex = (r, turn = 0) => Array.from({ length: 6 }, (_, k) => { const a = turn + (k * Math.PI) / 3; return [gz[0] + r * Math.cos(a), gz[1] + r * Math.sin(a)]; });
  group.add(slab(clip(mosque(hex(2.3))), 0.17, 0.3, mats.paving, mats.kerb));
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; T("picket", box(0.12, 2.5, 0.12), [gz[0] + Math.cos(a) * 1.7, gz[1] + Math.sin(a) * 1.7], 1.42); }
  T("fascia", new THREE.ConeGeometry(2.3, 1.1, 6, 1), gz, 3.2, Math.PI / 6);
  T("timber", new THREE.CylinderGeometry(0.6, 0.6, 0.06, 6), gz, 0.92);
  T("pole", new THREE.CylinderGeometry(0.06, 0.06, 0.72, 8), gz, 0.53);
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.5) * Math.PI) / 3;
    T("timber", box(0.95, 0.06, 0.34), [gz[0] + Math.cos(a) * 1.25, gz[1] + Math.sin(a) * 1.25], 0.62, Math.PI / 2 - a);
  }

  // Benches along the street-side wall.
  const bench = (x, z, ry) => {
    // A point (u along the seat, v across it, back at -v) turned with the bench.
    const at = (u, v) => [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)];
    T("timber", box(1.8, 0.07, 0.45), at(0, 0), 0.48, ry);
    T("timber", box(1.8, 0.4, 0.06), at(0, -0.2), 0.72, ry);
    for (const u of [-0.75, 0.75]) T("pole", box(0.06, 0.46, 0.4), at(u, 0), 0.24, ry);
  };
  // Street-side ones sit midway between two bollard lights (5.4 m apart), so no post stands before a seat.
  for (const x of [-14.3, -8.9]) bench(x, W + apron - 0.6, 0);

  // Planting at the foot of the emblem front (film ~0:41): a bed either side
  // of the niche, a large shrub against its frame and low ones between the
  // windows.
  const nicheEdge = NICHE.width / 2 + NICHE.frame + 0.15;
  for (const side of [-1, 1]) {
    group.add(slab(mosque(rect([L + 0.05, side * nicheEdge], [L + 1.35, side * (W - 0.7)])), 0.22, 0.12, mats.soil, mats.kerb));
    const bush = (z, r, h, seedAt) => { const [bx, bz] = toSite([L + 0.7, z], place); (site_bushes ||= []).push({ x: bx, z: bz, r, h }); };
    bush(side * (nicheEdge + 0.75), 0.72, 1.45, side + 7);
    for (const [k, z] of [4.55, 6.55, 8.4].entries()) bush(side * z, 0.42, 0.7, side * 5 + k);
  }

  // Bollard lights along the apron, lamp posts along the drive and the car park.
  const lampsAt = [];
  for (let x = -L - ANNEX.depth; x <= L; x += 5.4) for (const z of [W + apron - 0.2, -W - apron + 0.2]) {
    const [sx, , sz] = inMosque(x, 0, z); lampsAt.push({ x: sx, z: sz, kind: "bollard" });
  }
  for (const [x, z] of [[-29.1, -6.4], [-33.2, -15.5], [59, -15.2], [57.1, -30.3], [55.5, -37.6], [45.5, -48.5], [39.3, -59.3]]) lampsAt.push({ x, z, kind: "pole" });
  const heads = [];
  for (const lamp of lampsAt) {
    if (lamp.kind === "bollard") { put("pole", new THREE.CylinderGeometry(0.08, 0.09, 0.9, 10), lamp.x, 0.55, lamp.z); heads.push([lamp.x, 0.95, lamp.z, 0.07]); }
    else { put("pole", new THREE.CylinderGeometry(0.06, 0.1, 5.2, 10), lamp.x, 2.7, lamp.z); put("pole", box(0.5, 0.12, 0.25), lamp.x + 0.18, 5.3, lamp.z); heads.push([lamp.x + 0.3, 5.22, lamp.z, 0.13]); }
  }
  for (const [x, y, z, r] of heads) put("lampHead", new THREE.SphereGeometry(r, 10, 8), x, y, z);

  // Bike stands on the plaza, to the left of the canopy.
  if (BIKE_STANDS) for (let i = 0; i < 5; i++) {
    const [sx, , sz, r] = inMosque(-L - ANNEX.depth - 4.2, 0.45, GROUNDS.canopy.from - 1.4 - i * 0.8, 0);
    kit.add("steel", new THREE.TorusGeometry(0.38, 0.03, 6, 18, Math.PI), m4().makeTranslation(sx, 0.16, sz).multiply(m4().makeRotationY(r)));
  }

  // The şadırvan: an octagonal marble basin with taps all round and stools
  // before them, a column in the middle, under an eight-columned pavilion
  // with a lead-grey dome and a gold crescent, on a raised stone platform.
  if (FOUNTAIN) {
    const fc = fountain.centre, oct = (r, turn = 0) => Array.from({ length: 8 }, (_, k) => { const a = turn + (k * Math.PI) / 4; return [fc[0] + r * Math.cos(a), fc[1] + r * Math.sin(a)]; });
    const base = 0.24;
    group.add(slab(clip(mosque(oct(fountain.radius, Math.PI / 8))), base, 0.35, mats.paving, mats.kerb));
    // A piece at angle a round the centre, facing out along a (T turns +z of the piece's frame to the direction).
    const around = (key, g, a, r, y) => T(key, g, [fc[0] + r * Math.cos(a), fc[1] + r * Math.sin(a)], y, Math.PI / 2 - a);
    const side = (r, t) => 2 * r * Math.tan(Math.PI / 8) + t * 0.2;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      around("marble", box(side(1.8, 1), 0.72, 0.3), a, 1.65, base + 0.36);
      around("marble", box(side(1.9, 1), 0.08, 0.46), a, 1.68, base + 0.76);
      around("brass", new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8).rotateX(Math.PI / 2), a, 1.9, base + 0.52);
      around("brass", new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), a, 1.9, base + 0.6);
      around("timber", new THREE.CylinderGeometry(0.19, 0.19, 0.06, 16), a, 2.4, base + 0.44);
      around("steel", new THREE.CylinderGeometry(0.03, 0.05, 0.41, 8), a, 2.4, base + 0.2);
      const c = a + Math.PI / 8;
      around("white", new THREE.CylinderGeometry(0.1, 0.13, 2.9, 12), c, 3.4, base + 1.45);
      around("fascia", box(side(3.4, 1), 0.32, 0.4), a, 3.2, base + 3.05);
    }
    T("water", new THREE.CylinderGeometry(1.6, 1.6, 0.04, 8), fc, base + 0.62, Math.PI / 8);
    T("marble", new THREE.CylinderGeometry(0.3, 0.38, 1.5, 8), fc, base + 0.75, Math.PI / 8);
    T("marble", new THREE.CylinderGeometry(0.55, 0.28, 0.24, 8), fc, base + 1.6, Math.PI / 8);
    T("brass", new THREE.SphereGeometry(0.12, 12, 8), fc, base + 1.8);
    T("fascia", new THREE.SphereGeometry(3.55, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), fc, base + 3.2, Math.PI / 8);
    // The same gold finial and crescent as on the mosque, smaller.
    const [fx, , fz, fr] = inMosque(fc[0], 0, fc[1]);
    finial(kit, 0, 0, 0, 1.1, 0, m4().makeTranslation(fx, base + 4.95, fz).multiply(m4().makeRotationY(fr)));
  }

  const extra = {
    line: mats.line, accessibleBlue: mats.accessibleBlue, wheelchairSign: mats.wheelchairSign, kerb: mats.kerb, hedge: mats.hedge, timber: mats.timber, slide: new THREE.MeshStandardMaterial({ color: 0x2f8a78, roughness: 0.4 }), pole: mats.pole,
    rubberSeat: new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 }), picket: mats.picket, fascia: mats.fascia, steel: mats.steel,
    lampHead: mats.lamp, sand: new THREE.MeshStandardMaterial({ color: 0xdcc89a, roughness: 1 }), marble: mats.marble, brass: mats.brass, white: mats.white, gold: mats.gold, water: mats.water
  };
  group.add(kit.meshes(extra, { name: "Furniture" }));

  // Cars. Most park nose in, towards the wall or the head of the row; one in
  // five has backed in; in parallel bays they stand along the lane. Each sits
  // a little off its bay's middle and a degree or two askew, over its own soft
  // shade. Bays near the entrance are fuller than those far from it, and one
  // of the two accessible bays is taken. Hatchbacks, saloons and SUVs, in the
  // colours cars mostly come in.
  const entrance = toSite([-L - ANNEX.depth - 2, ENTRY_MID], place), kinds = Object.keys(CAR_KINDS);
  const paints = [0xefefec, 0xefefec, 0xe6e6e2, 0x121417, 0x121417, 0x1c1f23, 0x3b4046, 0x4d5358, 0xb4b8bc, 0xa9adb1, 0x23344c, 0x1d2b3f, 0x7c1d22, 0x2f4436, 0x6b5a4a];
  const parked = kinds.map(() => []);
  bays.forEach((bay, i) => {
    if (freeBays.some(([row, index]) => bay.row === row && bay.index === index)) return;
    const near = Math.hypot(bay.centre[0] - entrance[0], bay.centre[1] - entrance[1]);
    if (!CARS) return; const chance = bay.kind === "accessible" ? (bay.index === 0 ? 1 : 0) : clamp(0.95 - near / 75, 0.35, 0.9);
    if (hash(i * 17 + 3) >= chance) return;
    const c = Math.cos(bay.angle), s = Math.sin(bay.angle), parallel = bay.width > bay.depth;
    const kind = hash(i * 5 + 1) < 0.4 ? 0 : hash(i * 5 + 1) < 0.75 ? 1 : 2, len = CAR_KINDS[kinds[kind]].length;
    const backed = hash(i * 23) < 0.2, head = -bay.aisle;
    // Along the bay (u) and across it towards its head (v): nose to the head, a little short of it.
    const u = (hash(i * 31) - 0.5) * 0.24, v = parallel ? 0 : head * Math.max(0, (bay.depth - len) / 2 - 0.25);
    let ry = parallel ? bay.angle + (hash(i * 7) < 0.5 ? 0 : Math.PI) : bay.angle + (head > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (backed && !parallel) ry += Math.PI;
    ry += (hash(i * 13) - 0.5) * 0.06;
    parked[kind].push({ x: bay.centre[0] + u * c + v * s, z: bay.centre[1] - u * s + v * c, ry, paint: paints[Math.floor(hash(i * 29) * paints.length)], kind });
  });
  const paintMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  const carGlass = new THREE.MeshPhysicalMaterial({ color: 0x27333a, metalness: 0.35, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.3 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85 }), rimMat = new THREE.MeshStandardMaterial({ color: 0xc4c7ca, metalness: 0.85, roughness: 0.3 });
  const headMat = new THREE.MeshPhysicalMaterial({ color: 0xdfe6ea, roughness: 0.1, clearcoat: 1 }), rearMat = new THREE.MeshStandardMaterial({ color: 0x8e1418, roughness: 0.3 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.7 });
  const o = new THREE.Object3D(), col = new THREE.Color(), shade = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  kinds.forEach((name, k) => {
    const list = parked[k]; if (!list.length) return;
    const parts = carGeometry(CAR_KINDS[name]), spec = CAR_KINDS[name];
    const meshes = [[parts.paint, paintMat], [parts.glass, carGlass], [parts.tyres, tyreMat], [parts.rims, rimMat], [parts.head, headMat], [parts.rear, rearMat], [parts.trim, trimMat]].map(([g, m]) => new THREE.InstancedMesh(g, m, list.length));
    const shadows = new THREE.InstancedMesh(shade, mats.carShadow, list.length);
    list.forEach((p, i) => {
      o.position.set(p.x, 0.04, p.z); o.rotation.set(0, p.ry, 0); o.scale.set(1, 1, 1); o.updateMatrix();
      meshes.forEach(m => m.setMatrixAt(i, o.matrix));
      meshes[0].setColorAt(i, col.setHex(p.paint));
      o.position.y = 0.05; o.scale.set(spec.length + 0.5, 1, spec.width + 0.45); o.updateMatrix();
      shadows.setMatrixAt(i, o.matrix);
    });
    meshes.forEach(m => { m.castShadow = true; m.receiveShadow = true; group.add(m); });
    group.add(shadows);
  });

  // People for scale: by the entrance, in the forecourt, at the playground.
  // Every third wears a headscarf; two at the playground are children.
  const person = personGeometry(), crowd = [];
  const a0 = -L - ANNEX.depth;
  const spotsPeople = [[a0 - 2, -5], [a0 - 2.6, -4.2], [a0 - 5, 2], [a0 - 3.5, 4.5], [a0 - 1.5, -7.5], [0.9, 13.5], [1.6, 18], [-4.8, 17.4], [-7, W + 1.2], [-12.2, W + 1.4], [L - 3, -W - 1.6]];
  for (const [x, z] of PEOPLE ? spotsPeople : [[0, 200]]) { const [sx, , sz] = inMosque(x, 0, z); crowd.push([sx, sz]); }
  const clothes = [0x2d3a4f, 0xe9e5dc, 0x7c8c9a, 0x6b4f3f, 0x1f2b27, 0x9aa7b0, 0x7a3434, 0xd8d2c4, 0x3f5a6b, 0xb9a88c];
  const trouserColours = [0x2a2d33, 0x3b4452, 0x5d5446, 0x1d1f22, 0x6c7178];
  const skinTones = [0xc69a78, 0xa87858, 0xe0b595, 0x8a5d43, 0xd4a986];
  const hairColours = [0x1c1714, 0x2e241c, 0x55493f, 0xb9b4ad];
  const scarves = [0x3d5a7a, 0x6d4f6e, 0xd8cfc0, 0x2f4a3c, 0x8c5a4a];
  const people = crowd.map(([x, z], i) => ({ x, z, i, scarf: i % 3 === 1, s: i === 6 ? 0.6 : i === 5 ? 0.7 : 0.95 + hash(i * 13) * 0.1 }));
  const instanced = (geometry, material, list, colours) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((p, k) => {
      o.position.set(p.x, 0.1, p.z); o.rotation.set(0, hash(p.i) * 6, 0); o.scale.set(p.s, p.s, p.s); o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix);
      mesh.setColorAt(k, col.setHex(colours[Math.floor(hash(p.i * 7 + colours.length) * colours.length)]));
    });
    mesh.castShadow = true;
    return mesh;
  };
  const cloth = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), skinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  group.add(
    instanced(person.shirt, cloth, people, clothes),
    instanced(person.trousers, cloth, people, trouserColours),
    instanced(person.skin, skinMat, people, skinTones),
    instanced(person.hair, cloth, people.filter(p => !p.scarf), hairColours),
    instanced(person.scarf, cloth, people.filter(p => p.scarf), scarves)
  );

  // Trees on the plot: two along the street and one on the island at the
  // double row's west end. None stands before the emblem front, which the film
  // (~0:41) shows open to the street, nor in the car park or at its edge.
  const trees = [[9, 11.5], [16, 10], [-21.13, 5.96]];
  return { group, trees, lamps: lampsAt, bushes: site_bushes || [] };
}

// Everything round the mosque, in site metres: the terrain and the town cut
// from the survey (neighbours, streets, the Fils, the wooded slopes), the
// culture building, and the plot with its car park, playground and people.
// The 3D model here and the walk on /veranstaltungen (lib/eventGalleryScene.js)
// both stand the mosque among it. `woods: false` leaves out the slopes' far
// trees, the heaviest part, for a device that cannot carry them.
export function buildSurroundings(data, mats, { place = placement(), uniforms = { uNight: { value: 0 } }, constrained = false, woods: withWoods = true, freeBays = [], mark = () => {} } = {}) {
  const group = new THREE.Group(); group.name = "Surroundings";
  const surveyedTerrain = decode(data.terrain);
  const sample = groundSampler(surveyedTerrain);
  const riverGeo = levelRiver(decode(data.water));
  const terrainGeo = cutRiverChannel(surveyedTerrain, riverGeo);
  surveyedTerrain.dispose();
  safeNormals(terrainGeo);
  const tp = terrainGeo.attributes.position, colours = new Float32Array(tp.count * 3), c = new THREE.Color();
  const woods = data.woods || [], woodAt = woodMask(woods);
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), y = tp.getY(i);
    if (woodAt(x, z)) c.setRGB(0.16, 0.22, 0.12); else if (y < 6) c.setRGB(0.36, 0.4, 0.3); else c.setRGB(0.34, 0.42, 0.24);
    colours.set([c.r, c.g, c.b], i * 3);
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const terrain = new THREE.Mesh(terrainGeo, terrainMaterial(data.parcel, uniforms));
  terrain.receiveShadow = true; terrain.name = "Terrain";
  group.add(terrain);
  mark("terrain");

  const flat = g => { const n = g.toNonIndexed(); g.dispose(); return safeNormals(withoutSlivers(n)); };
  const bridges = data.streets.filter(w => w.bridge && ROAD[w.kind]).map(w => ({ points: w.points, half: (bridgeWidth(w.kind) + 0.6) / 2 }));
  // The survey models the Heidenheimer Straße bridge as a building, a slab
  // lying over the road; the bridges are built anew (see bridge()), so its
  // faces are left out.
  const neighbours = new THREE.Mesh(withoutBridges(flat(decode(data.buildings)), bridges), facadeMaterial(uniforms));
  neighbours.castShadow = neighbours.receiveShadow = true; neighbours.name = "Neighbours";
  group.add(neighbours, river(riverGeo, sample, mats, data.streets.filter(w => w.deck)), streets(data.streets, sample, mats));
  mark("town");

  // The culture building: the kept buildings, rebuilt on their footprints
  // (lib/mosqueModelCulture.js), their front towards the mosque.
  const culture = buildCulture(mats, data, place);
  group.add(culture.group);
  mark("culture");

  const site = buildSite(data, mats, place, sample, { freeBays });
  group.add(site.group);
  mark("site");

  // Trees: the plot's, the mapped street trees, and the woods on the slopes.
  const treeMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const near = [...site.trees.map(([x, z]) => [x, z, 0.13]), ...(data.trees || []).filter(p => !pointInPolygon(p, data.parcel)).map(([x, z]) => [x, z, sample(x, z)])]
    .map(([x, z, y], i) => ({ x, z, y, kind: i < site.trees.length ? "broadleaf" : hash(i * 7) < 0.15 ? "conifer" : "broadleaf", scale: i < site.trees.length ? 0.68 + hash(i * 3) * 0.2 : 0.85 + hash(i * 3) * 0.45 }));
  group.add(forest(near, { detail: true, cast: true, material: treeMaterial }));
  mark("near trees");
  if (withWoods) {
    const far = [];
    woods.forEach((w, index) => {
      const xs = w.outer.map(p => p[0]), zs = w.outer.map(p => p[1]);
      const step = constrained ? 11 : 8;
      for (let x = Math.max(-600, Math.min(...xs)); x < Math.min(600, Math.max(...xs)); x += step)
        for (let z = Math.max(-600, Math.min(...zs)); z < Math.min(600, Math.max(...zs)); z += step) {
          const jx = x + (hash(x * 31 + z) - 0.5) * step, jz = z + (hash(z * 17 - x) - 0.5) * step;
          if (woodAt(jx, jz) !== index + 1) continue;
          far.push({ x: jx, z: jz, y: sample(jx, jz), kind: hash(jx * 3 + jz) < 0.35 ? "conifer" : "broadleaf", scale: 1.1 + hash(jx + jz * 7) * 0.7 });
          if (far.length > (constrained ? 3500 : 7000)) break;
        }
    });
    group.add(forest(far, { detail: false, cast: false, material: treeMaterial, cellSize: 160 }));
    mark("woods");
  }
  return { group, sample, culture, site };
}

// ---------------------------------------------------------------------------

export function mountMosqueModel(host, { time: initialTime = "day", view: initialView = "overview", onReady, onError, onProgress, onView } = {}) {
  let disposed = false, sceneReady = false, frame = 0, dirty = true, flight = null, time = initialTime, roofOpen = false, rotating = false, visible = true;
  let slowFrames = 0, sampleFrames = 0, lastFrame = 0, degraded = false, currentView = initialView;
  let viewportWidth = 0, viewportHeight = 0, compiling = null;
  const stats = { build: 0, frame: 0, parts: {} };
  const abort = new AbortController();
  const constrained = Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) <= 4;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  // Queue work only when the image can change. An idle model now has no RAF
  // callback at all; interaction, camera damping, flights and auto-rotation
  // wake it again. This keeps the same frames while eliminating background
  // main-thread work for the overwhelmingly common, stationary case.
  function scheduleRender(markDirty = true) {
    if (markDirty) dirty = true;
    if (!frame && sceneReady && visible && !document.hidden && !disposed) frame = requestAnimationFrame(render);
  }

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: process.env.NODE_ENV !== "production" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, constrained ? 1.25 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  // Count a whole frame (every pass), not only the last pass drawn.
  renderer.info.autoReset = false;
  host.append(renderer.domElement);
  renderer.domElement.style.touchAction = "none";

  const scene = new THREE.Scene();
  // A near plane of 0.25 m keeps the depth buffer fine enough that glass set a
  // few centimetres before a wall does not flicker against it from afar.
  const camera = new THREE.PerspectiveCamera(42, 1, 0.25, 6000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 4; controls.maxDistance = 520; controls.maxPolarAngle = 88 * DEG;
  controls.addEventListener("change", () => scheduleRender());
  controls.addEventListener("start", () => { if (flight) flight = null; onView?.({ view: null }); });

  const uniforms = { uNight: { value: 0 } };
  // The site data downloads while the textures are painted, not after.
  const download = fetch(SITE_URL, { signal: abort.signal });
  download.catch(() => {});
  let lap = performance.now();
  const textures = createMosqueTextures();
  stats.parts.textures = Math.round(performance.now() - lap);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  [textures.roof.map, textures.stone.map, textures.carpet.map, textures.paving.map, textures.asphalt.map].forEach(t => { t.anisotropy = Math.min(8, anisotropy); });
  const mats = createMosqueMaterials(textures);

  // Sky, sun and moon, stars.
  const sky = new Sky(); sky.scale.setScalar(4500); scene.add(sky);
  const skyScene = new THREE.Scene(), skyForEnv = new Sky(); skyForEnv.scale.setScalar(4500); skyScene.add(skyForEnv);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTarget = null;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(constrained ? 2048 : 4096, constrained ? 2048 : 4096);
  const sc = sun.shadow.camera; sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 10; sc.far = 900;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const stars = (() => {
    const n = 1600, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = hash(i * 3), v = hash(i * 3 + 1) * 0.9 + 0.08; const a = u * Math.PI * 2, e = Math.asin(v); p[i * 3] = Math.cos(a) * Math.cos(e) * 4000; p[i * 3 + 1] = Math.sin(e) * 4000; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 4000; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  })();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf4f1e6, fog: false, transparent: true, opacity: 0 }));
  scene.add(stars, moon);
  scene.fog = new THREE.FogExp2(0xc6d3dc, 0.0011);

  // Night lights, placed once the mosque is.
  const nightLights = new THREE.Group(); scene.add(nightLights);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: constrained ? 0 : 4 }));
  composer.addPass(new RenderPass(scene, camera));
  // Contact shading around the building and inside the hall on capable
  // devices. Skip it at town scale, where these details are subpixel anyway.
  let gtao = null;
  if (!constrained) {
    gtao = new GTAOPass(scene, camera, 512, 512);
    gtao.updateGtaoMaterial({ radius: 1.2, distanceExponent: 1.6, thickness: 2, scale: 1.2, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.blendIntensity = 0.45;
    gtao.enabled = false;
    composer.addPass(gtao);
  }
  composer.addPass(new ShaderPass(SanitiseShader));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.5, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const world = new THREE.Group(); scene.add(world);
  // Lights inside the prayer hall (added with the hall); on only when the
  // camera is inside or the roof is off, so they cost nothing from outside.
  const insideLights = new THREE.Group(); insideLights.visible = false;
  // Exposure and bloom: the time of day's outside; inside the hall, which is
  // lit by its own lamps at any hour, a steadier grade so the night does not
  // burn the lamps and the white walls out.
  let cameraInHall = false;
  function grade() {
    const t = TIMES[time] || TIMES.day;
    renderer.toneMappingExposure = cameraInHall ? Math.min(t.exposure, 0.52) : t.exposure;
    bloom.strength = degraded ? 0 : cameraInHall ? 0.18 : t.bloom;
    bloom.threshold = cameraInHall ? 0.97 : t.threshold;
    scheduleRender();
  }
  function updateInside() {
    if (!mosqueGroup) return;
    const local = mosqueGroup.worldToLocal(camera.position.clone());
    const inHall = Math.abs(local.x) < HALL.length / 2 && Math.abs(local.z) < HALL.width / 2 && local.y < 12;
    const on = inHall || roofOpen;
    if (insideLights.visible !== on) { insideLights.visible = on; dirty = true; }
    if (gtao) {
      gtao.enabled = !degraded && (inHall || local.length() < 130);
      gtao.blendIntensity = inHall ? 0.9 : 0.45;
    }
    if (inHall !== cameraInHall) { cameraInHall = inHall; grade(); }
  }
  let site = null, mosqueGroup = null, roofGroup = null, anchors = null, place = placement(), sample = () => 0, communityInfo = null;
  const views = {};

  function applyTime(name) {
    const t = TIMES[name] || TIMES.day;
    time = name;
    const [az, el] = t.sun, a = az * DEG, e = el * DEG;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    const centre = new THREE.Vector3(place.centre[0], 0, place.centre[1]);
    const skySun = name === "night" ? new THREE.Vector3(Math.sin(a) * Math.cos(-0.35), -0.35, -Math.cos(a)) : dir.clone();
    for (const s of [sky, skyForEnv]) {
      const u = s.material.uniforms;
      u.turbidity.value = t.turbidity; u.rayleigh.value = t.rayleigh; u.mieCoefficient.value = t.mie; u.mieDirectionalG.value = 0.82;
      u.sunPosition.value.copy(skySun);
    }
    sun.position.copy(centre).addScaledVector(dir, 400); sun.target.position.copy(centre);
    sun.color.set(t.sunColour); sun.intensity = t.sunI;
    hemi.color.set(t.hemiSky); hemi.groundColor.set(t.hemiGround); hemi.intensity = t.hemiI;
    scene.fog.color.set(t.fog); scene.fog.density = t.fogDensity;
    grade();
    const night = t.night;
    uniforms.uNight.value = night;
    // The physical sky has no night: after dark it gives way to a deep blue.
    sky.visible = night < 0.9;
    scene.background = night < 0.9 ? null : new THREE.Color(0x08121f);
    stars.material.opacity = night > 0.9 ? 0.85 : 0;
    moon.material.opacity = night > 0.9 ? 1 : 0;
    moon.position.copy(centre).addScaledVector(dir, 4500);
    mats.glass.emissiveIntensity = lerp(0.045, 0.62, night);
    mats.glass.opacity = lerp(0.86, 0.94, night);
    mats.minaretGlass.emissiveIntensity = lerp(0.04, 1.35, night);
    mats.warmGlass.emissiveIntensity = lerp(0, 0.9, night);
    mats.doorGlass.emissiveIntensity = lerp(0, 1.3, night);
    mats.darkGlass.emissiveIntensity = lerp(0, 0.55, night);
    mats.lattice.emissiveIntensity = lerp(0.02, 1.5, night);
    mats.gold.emissiveIntensity = lerp(0, 0.12, night);
    mats.lamp.emissiveIntensity = lerp(0.2, 3.2, night);
    mats.downlight.emissiveIntensity = lerp(0.2, 4, night);
    mats.ceiling.emissiveIntensity = lerp(0, 0.35, night);
    mats.mihrab.emissiveIntensity = lerp(0.15, 0.6, night);
    // Inside, the lights are on by day too; the stained glass glows with the
    // daylight behind it.
    mats.cove.emissiveIntensity = lerp(2.2, 3.2, night);
    mats.bulb.emissiveIntensity = lerp(2.4, 3.6, night);
    mats.backlight.emissiveIntensity = lerp(1.2, 1.8, night);
    mats.screen.emissiveIntensity = lerp(0, 0.08, night);
    mats.vitray.emissiveIntensity = lerp(0.55, 0.12, night);
    nightLights.visible = night > 0.3;
    nightLights.children.forEach(l => { l.intensity = (l.userData.base || 0) * night; });
    // Image-based light from this sky, for the glass, the gold and the zinc.
    const envSun = name === "night" ? new THREE.Vector3(0.3, 0.05, 0.2) : dir;
    skyForEnv.material.uniforms.sunPosition.value.copy(envSun);
    envTarget?.dispose();
    envTarget = pmrem.fromScene(skyScene, 0, 1, 10000);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = t.env;
    renderer.shadowMap.needsUpdate = true;
    scheduleRender();
  }

  function resize(force = false) {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    if (!force && w === viewportWidth && h === viewportHeight) return;
    viewportWidth = w; viewportHeight = h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    scheduleRender();
  }
  const observer = new ResizeObserver(() => resize()); observer.observe(host);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) scheduleRender();
    else {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      lastFrame = 0; sampleFrames = slowFrames = 0;
    }
  });
  seen.observe(host);
  const onVisibilityChange = () => {
    if (document.hidden) {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      lastFrame = 0; sampleFrames = slowFrames = 0;
    }
    else if (!document.hidden) scheduleRender();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  // Views: camera position and target in the mosque's frame (m) or the site's (s).
  function defineViews() {
    const M = (x, y, z) => { const [sx, sz] = toSite([x, z], place); return new THREE.Vector3(sx, y, sz); };
    const L = HALL.length / 2, [mx, mz] = minaretPosition();
    const c = communityInfo;
    Object.assign(views, {
      // The same camera as the still, public/models/moschee/preview.webp.
      overview: { position: M(33, 25, 43), target: M(-3, 9, 0) },
      front: { position: M(36, 3.6, 4), target: M(L, 6.4, 0) },
      entrance: { position: M(-31, 3.6, ENTRY_MID + 8.5), target: M(-L - ANNEX.depth, 3.6, ENTRY_MID - 1.5) },
      minaret: { position: new THREE.Vector3(4, 3.4, 2), target: M(mx, 16, mz) },
      playground: { position: M(-3.5, 3, 27), target: M(-3.5, 2.2, 15.5) },
      // From the Heidenheimer Straße entrance: the street end and the sign.
      community: { position: new THREE.Vector3(-1, 5.5, 5), target: new THREE.Vector3(c.centre[0] - c.axis[0] * 6, 6, c.centre[1] - c.axis[1] * 6) },
      // Target inside the hall: the orbit is limited to 12 m in here.
      interior: { position: M(-4.4, HALL.plinth + 2.1, 3), target: M(6, HALL.plinth + 3.6, 0), inside: true },
      location: { position: new THREE.Vector3(-230, 190, 250), target: new THREE.Vector3(25, 0, -20) }
    });
  }

  function limitsFor(inside) {
    if (inside) { controls.minDistance = 0.5; controls.maxDistance = 12; controls.maxPolarAngle = 150 * DEG; controls.enablePan = false; }
    else { controls.minDistance = 4; controls.maxDistance = 520; controls.maxPolarAngle = 88 * DEG; controls.enablePan = true; }
  }

  function flyTo(id, instant = false) {
    const v = views[id]; if (!v) return;
    currentView = id;
    const inside = Boolean(v.inside);
    // Keep the minaret and both façades in frame on the tall mobile canvas.
    const destination = v.position.clone();
    if (id === "overview") destination.sub(v.target).multiplyScalar(Math.max(1, 1.15 / ((host.clientWidth || 1) / (host.clientHeight || 1)))).add(v.target);
    if (roofGroup) roofGroup.visible = !roofOpen || inside;
    if (instant || motion.matches) {
      camera.position.copy(destination); controls.target.copy(v.target); limitsFor(inside); controls.update(); flight = null;
    } else {
      const fromP = camera.position.clone(), fromT = controls.target.clone();
      // Out of the hall first, or into it last: never through a wall.
      const toP = destination;
      flight = { fromP, fromT, toP, toT: v.target.clone(), start: performance.now(), duration: 2200, inside, lift: Math.min(40, fromP.distanceTo(toP) * 0.25) };
      limitsFor(false);
    }
    updateInside();
    onView?.({ view: id });
    scheduleRender();
  }

  // Keep the camera out of the ground, and inside the hall in the interior view.
  function constrain() {
    const p = camera.position;
    if (currentView === "interior" && !flight && views.interior) {
      const local = p.clone().sub(new THREE.Vector3(place.centre[0], 0, place.centre[1])).applyAxisAngle(new THREE.Vector3(0, 1, 0), -place.angle);
      const L = HALL.length / 2 - 0.8, W = HALL.width / 2 - 0.8;
      local.x = clamp(local.x, -L, L); local.z = clamp(local.z, -W, W); local.y = clamp(local.y, HALL.plinth + 0.9, 9);
      const back = local.applyAxisAngle(new THREE.Vector3(0, 1, 0), place.angle).add(new THREE.Vector3(place.centre[0], 0, place.centre[1]));
      if (back.distanceToSquared(p) > 1e-6) p.copy(back);
    } else {
      const floor = sample(p.x, p.z) + 1.2;
      if (p.y < floor) p.y = floor;
    }
  }

  function render(now) {
    frame = 0;
    if (!sceneReady || !visible || document.hidden || disposed) return;
    if (flight) {
      const t = clamp((now - flight.start) / flight.duration, 0, 1), k = ease(t);
      // Arc up and over on long flights so the camera clears the buildings.
      const lift = Math.sin(Math.PI * t) * flight.lift * (flight.inside && t > 0.7 ? 0 : 1);
      camera.position.lerpVectors(flight.fromP, flight.toP, k); camera.position.y += lift;
      controls.target.lerpVectors(flight.fromT, flight.toT, k);
      if (t >= 1) { const inside = flight.inside; flight = null; limitsFor(inside); }
      dirty = true;
    }
    if (rotating && !flight) { controls.autoRotate = true; controls.autoRotateSpeed = 0.6; }
    else controls.autoRotate = false;
    const moved = controls.update();
    if (moved || flight) updateInside();
    if (moved) constrain();
    const continuous = Boolean(moved || flight || controls.autoRotate);
    if (!dirty && !continuous) return;
    dirty = false;
    renderer.info.reset();
    const began = performance.now();
    composer.render();
    stats.frame = performance.now() - began;
    // Step down only after a genuinely continuous run of slow frames. Idle
    // gaps used to count as slow frames and could silently reduce quality
    // after enough isolated interactions.
    if (continuous && lastFrame) {
      const dt = now - lastFrame;
      sampleFrames++;
      if (dt > 45) slowFrames++;
      if (sampleFrames >= 40) {
        if (slowFrames > 26 && !degraded) {
          degraded = true; bloom.strength = 0;
          if (gtao) gtao.enabled = false;
          renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() * 0.7)); resize(true);
        }
        sampleFrames = slowFrames = 0;
      }
    }
    if (continuous) {
      lastFrame = now;
      scheduleRender(false);
    } else {
      lastFrame = 0; sampleFrames = slowFrames = 0;
    }
  }

  // The scene is drawn into the composer's target, not the canvas: linear and
  // without tone mapping, so with other shader variants than the canvas would
  // need. Compiled for the canvas, every one was compiled again, blocking, in
  // the first frame. The passes' own shaders (ambient occlusion, bloom, the
  // final grade) are compiled alongside, each on a quad as the passes draw
  // them: unlit, through an orthographic camera.
  function precompile() {
    const passes = new THREE.Scene(), quad = new THREE.PlaneGeometry(2, 2), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    for (const pass of composer.passes) for (const value of Object.values(pass))
      for (const material of Array.isArray(value) ? value : [value])
        if (material?.isShaderMaterial) passes.add(new THREE.Mesh(quad, material));
    renderer.setRenderTarget(composer.readBuffer);
    const compiled = Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(passes, flat)]);
    renderer.setRenderTarget(null);
    return (compiling = compiled.finally(() => quad.dispose()));
  }

  // The lights in the scene change at dusk (the night lights come on) and in
  // the hall (its lamps do), and every lit shader depends on the lights there
  // are: the first switch compiled some fifty shaders again, blocking the page
  // for seconds where the browser had none of them cached. Once the model is
  // on screen, those variants are compiled in the background instead, where
  // the browser can do that in parallel; three.js then keeps them for the
  // switch.
  async function prewarm() {
    if (!renderer.extensions.has("KHR_parallel_shader_compile")) return;
    for (const [night, inside] of [[true, false], [false, true], [true, true]]) {
      if (disposed) return;
      const was = [nightLights.visible, insideLights.visible];
      nightLights.visible = night; insideLights.visible = inside;
      renderer.setRenderTarget(composer.readBuffer);
      const compiled = (compiling = renderer.compileAsync(scene, camera));
      renderer.setRenderTarget(null);
      [nightLights.visible, insideLights.visible] = was;
      await compiled;
    }
  }

  async function load() {
    try {
      let lap = performance.now();
      const response = await download;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const total = Number(response.headers.get("content-length")) || 0;
      let data;
      if (response.body && total) {
        const reader = response.body.getReader(), chunks = []; let loaded = 0;
        for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); loaded += value.length; onProgress?.({ loaded, total }); }
        const body = new Uint8Array(loaded); let offset = 0;
        for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
        data = JSON.parse(new TextDecoder().decode(body));
      } else data = await response.json();
      if (disposed) return;
      stats.parts.fetch = Math.round(performance.now() - lap);
      const began = performance.now();
      build(data);
      stats.build = performance.now() - began;
      applyTime(time);
      flyTo(initialView, true);
      resize();
      // The first frame sets everything up on the GPU (shaders, buffers, the
      // shadow map); later ones take a few milliseconds. Compile the shaders in
      // parallel where the browser can, then draw that first frame while the
      // loading bar still shows, so the model appears ready rather than
      // freezing once it is on screen. A shader compiled in the frame itself
      // blocks the page for around a tenth of a second, each.
      lap = performance.now();
      await precompile();
      if (disposed) return;
      stats.parts.compile = Math.round(performance.now() - lap); lap = performance.now();
      composer.render();
      stats.parts.firstFrame = Math.round(performance.now() - lap);
      sceneReady = true;
      dirty = false;
      onReady?.();
      prewarm();
    } catch (error) {
      if (disposed || error.name === "AbortError") return;
      if (process.env.NODE_ENV !== "production") console.error("mosque model:", error);
      onError?.(error);
    }
  }

  function build(data) {
    let lap = performance.now();
    const mark = name => { const now = performance.now(); stats.parts[name] = Math.round(now - lap); lap = now; };
    // Terrain, the town around the plot, the culture building, the plot
    // itself and the trees.
    const town = buildSurroundings(data, mats, { place, uniforms, constrained, mark });
    sample = town.sample;
    communityInfo = town.culture.block;
    site = town.site;
    const culture = town.culture;
    world.add(town.group);
    lap = performance.now();

    // The mosque.
    const built = buildMosque(mats);
    mosqueGroup = new THREE.Group(); mosqueGroup.name = "Mosque";
    mosqueGroup.add(built.outside, built.roof);
    const hallInside = buildInterior(mats);
    mosqueGroup.add(hallInside.group);
    // What the piers carry comes off with the roof.
    built.roof.add(hallInside.vault);
    // Its lights, on whenever the camera is in the hall or looking in from above.
    for (const l of hallInside.lights) {
      const light = new THREE.PointLight(l.colour, l.intensity, l.distance, 1.6);
      light.position.set(...l.position);
      insideLights.add(light);
    }
    mosqueGroup.add(insideLights);
    roofGroup = built.roof;
    mosqueGroup.position.set(place.centre[0], 0, place.centre[1]);
    mosqueGroup.rotation.y = place.angle;
    world.add(mosqueGroup);
    anchors = built.anchors;
    mark("mosque");

    // Night: floodlights up the walls, the minaret's crown and balcony, the
    // canopy, the chandelier, the lamp posts.
    const mosqueM = new THREE.Matrix4().makeRotationY(place.angle).setPosition(place.centre[0], 0, place.centre[1]);
    const inM = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(mosqueM);
    const L = HALL.length / 2, W = HALL.width / 2;
    const spot = (from, to, colour, base, angle = 0.62, penumbra = 0.7) => {
      const s = new THREE.SpotLight(colour, 0, 40, angle, penumbra, 1.6);
      s.position.copy(from); s.target.position.copy(to); s.userData.base = base;
      nightLights.add(s, s.target);
    };
    // The walls are washed from ground lights set some 5 m out, with wide,
    // fully soft beams: from close by they left bright discs on the stone,
    // where the film shows the walls evenly white. Each stands between two
    // windows, so that its lamp is not mirrored in the glass.
    for (const x of [-6.6, 0, 6.6]) for (const side of [1, -1]) spot(inM(x, 0.2, side * (W + 5)), inM(x, 6.5, side * W), 0xeaf4ff, 120, 0.78, 1);
    for (const z of [-4.55, 4.55]) spot(inM(L + 5.5, 0.2, z), inM(L, 6.5, z), 0xeaf4ff, 110, 0.78, 1);
    spot(inM(-L - ANNEX.depth - 2, 0.3, -2), inM(-L - ANNEX.depth, 7, -2), 0xfff1da, 90);
    const [mx, mz] = minaretPosition();
    spot(inM(mx - 3.2, ANNEX.height + 0.3, mz - 1.5), inM(mx, MINARET.shaft, mz), 0xfff4e0, 380, 0.25);
    const point = (at, colour, base, distance) => { const p = new THREE.PointLight(colour, 0, distance, 1.8); p.position.copy(at); p.userData.base = base; nightLights.add(p); };
    point(inM(mx, MINARET.lattice[0] + 1.7, mz), 0x39e6e6, 60, 14);
    point(inM(mx, MINARET.balcony[0] + 0.6, mz), 0xffc76a, 45, 7);
    point(inM(...anchors.canopy), 0xfff0d8, 35, 12);
    point(inM(...anchors.chandelier), 0xffdca8, 160, 26);
    point(inM(0, HALL.plinth + 8, 0), 0xfff4e2, 60, 24);
    for (const lamp of site.lamps.filter(l => l.kind === "pole")) point(new THREE.Vector3(lamp.x + 0.3, 5, lamp.z), 0xffd9a0, 40, 20);
    if (culture.door) point(new THREE.Vector3(...culture.door), 0xfff0d8, 25, 9);

    defineViews();
    // The site never moves after construction. Freeze its local matrices so
    // every interactive frame can skip walking and recomputing the full town,
    // forest and interior transform hierarchy.
    world.traverse(object => { object.updateMatrix(); object.matrixAutoUpdate = false; });
    world.updateMatrixWorld(true);
    renderer.shadowMap.needsUpdate = true;
  }

  load();

  function snapshot(type = "image/webp", quality = 0.9) { composer.render(); return renderer.domElement.toDataURL(type, quality); }

  return {
    setTime(name) { if (TIMES[name] && name !== time) applyTime(name); },
    setView(id) { flyTo(id); },
    setRoofOpen(open) { roofOpen = open; if (roofGroup) roofGroup.visible = !open || currentView === "interior"; updateInside(); renderer.shadowMap.needsUpdate = true; scheduleRender(); },
    setRotating(on) { rotating = on; scheduleRender(); },
    zoom(factor) {
      const offset = camera.position.clone().sub(controls.target).multiplyScalar(factor);
      const d = clamp(offset.length(), controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(offset.setLength(d)); controls.update(); scheduleRender();
    },
    snapshot: process.env.NODE_ENV !== "production" ? snapshot : undefined,
    // Development only: time a frame with and without redrawing the shadows.
    profile: process.env.NODE_ENV !== "production" ? () => {
      const gl = renderer.getContext(), time = f => { const t = performance.now(); f(); gl.finish(); return +(performance.now() - t).toFixed(1); };
      const plain = time(() => composer.render());
      const shadowed = time(() => { renderer.shadowMap.needsUpdate = true; composer.render(); });
      const scenePass = time(() => renderer.render(scene, camera));
      return { plain, shadowed, scenePass };
    } : undefined,
    // Development only: triangles and meshes per part of the scene.
    breakdown: process.env.NODE_ENV !== "production" ? () => {
      const parts = {};
      scene.traverse(o => {
        if (!o.isMesh && !o.isInstancedMesh) return;
        let key = o.name || "?", p = o.parent;
        while (p && p !== world && p !== scene) { key = `${p.name || "?"}/${key}`; p = p.parent; }
        key = key.split("/").slice(0, 2).join("/");
        const g = o.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
        const e = parts[key] ||= { meshes: 0, tris: 0 }; e.meshes++; e.tris += Math.round(tris);
      });
      return Object.entries(parts).sort((a, b) => b[1].tris - a[1].tris).slice(0, 25);
    } : undefined,
    // Development only: put the camera anywhere (site metres) for close checks.
    lookAt: process.env.NODE_ENV !== "production" ? (position, target, inside = false) => { flight = null; limitsFor(inside); camera.position.set(...position); controls.target.set(...target); controls.update(); updateInside(); scheduleRender(); } : undefined,
    inspect: () => ({ view: currentView, time, camera: camera.position.toArray().map(v => +v.toFixed(2)), target: controls.target.toArray().map(v => +v.toFixed(2)), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length, buildMs: Math.round(stats.build), buildParts: stats.parts, frameMs: +stats.frame.toFixed(1), degraded, pixelRatio: renderer.getPixelRatio() }),
    dispose() {
      disposed = true; sceneReady = false; abort.abort(); cancelAnimationFrame(frame); frame = 0;
      observer.disconnect(); seen.disconnect(); controls.dispose();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.remove();
      // three.js polls a compile in progress on its materials; free them
      // only once it has finished.
      Promise.resolve(compiling).finally(release);
    }
  };

  function release() {
    const geometries = new Set(), materials = new Set();
    scene.traverse(o => {
      if (o.geometry) geometries.add(o.geometry);
      const list = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      list.forEach(m => materials.add(m));
    });
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
    disposeTextures(textures);
    envTarget?.dispose(); pmrem.dispose(); composer.dispose(); renderer.dispose();
  }
}
