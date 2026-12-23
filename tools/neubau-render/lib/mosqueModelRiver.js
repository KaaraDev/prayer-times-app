import * as THREE from "three";

export const RIVER_DEPTH = 1.65;

// The town exporter emits paired banks, but drapes EACH bank on the terrain.
// Retain its mapped footprint, replacing that cross-slope with a water level.
export function levelRiver(geometry) {
  const p = geometry.attributes.position, rows = [];
  for (let i = 0; i < p.count; i += 2) rows.push({
    x: (p.getX(i) + p.getX(i + 1)) / 2,
    z: (p.getZ(i) + p.getZ(i + 1)) / 2,
    y: Math.min(p.getY(i), p.getY(i + 1))
  });
  rows.forEach((row, i) => {
    let height = 0, weight = 0;
    for (const other of rows) {
      const w = Math.max(0, 1 - Math.hypot(row.x - other.x, row.z - other.z) / 24);
      height += other.y * w; weight += w;
    }
    // A fuller channel, still below the adjoining road and bridge decks.
    const y = height / weight + 0.55;
    p.setY(i * 2, y); p.setY(i * 2 + 1, y);
  });
  const indices = Array.from(geometry.index.array), degree = new Map(), links = new Set();
  for (let i = 0; i < indices.length; i += 3) {
    const pair = [...new Set(indices.slice(i, i + 3).map(v => Math.floor(v / 2)))];
    if (pair.length !== 2) continue;
    pair.sort((a, b) => a - b);
    const key = pair.join(",");
    if (links.has(key)) continue;
    links.add(key);
    pair.forEach(v => degree.set(v, (degree.get(v) || 0) + 1));
  }
  // Separate OSM ways can stop less than a metre apart. Join those end
  // cross-sections, never arbitrary bridge-shaped rectangles over the banks.
  const ends = [...degree.keys()].filter(i => degree.get(i) === 1), joined = new Set();
  for (const a of ends) for (const b of ends) {
    if (b <= a || joined.has(a) || joined.has(b) || links.has(`${a},${b}`)) continue;
    if (Math.hypot(rows[a].x - rows[b].x, rows[a].z - rows[b].z) > 2) continue;
    const ai = a * 2, bi = b * 2;
    const same = Math.hypot(p.getX(ai) - p.getX(bi), p.getZ(ai) - p.getZ(bi)) <
      Math.hypot(p.getX(ai) - p.getX(bi + 1), p.getZ(ai) - p.getZ(bi + 1));
    const c = same ? bi : bi + 1, d = same ? bi + 1 : bi;
    indices.push(ai, ai + 1, c, ai + 1, d, c);
    joined.add(a); joined.add(b);
  }
  // Keep every face upward, including the newly stitched joins.
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3);
    const ny = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
    if (ny < 0) [indices[i + 1], indices[i + 2]] = [c, b];
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const uv = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i), p.getZ(i));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("riverAcross", new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => i % 2), 1));
  return geometry;
}

const bounds = poly => ({ minX: Math.min(...poly.map(p => p[0])), maxX: Math.max(...poly.map(p => p[0])), minZ: Math.min(...poly.map(p => p[2])), maxZ: Math.max(...poly.map(p => p[2])) });
const overlaps = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
const cross = (a, b, p) => (b[0] - a[0]) * (p[2] - a[2]) - (b[2] - a[2]) * (p[0] - a[0]);

function split(poly, a, b, sign) {
  const inside = [], outside = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const dp = cross(a, b, p) * sign, dq = cross(a, b, q) * sign;
    (dp >= 0 ? inside : outside).push(p);
    if ((dp >= 0) !== (dq >= 0)) {
      const t = dp / (dp - dq), hit = p.map((v, k) => v + (q[k] - v) * t);
      inside.push(hit); outside.push(hit);
    }
  }
  return { inside, outside };
}

// Exact polygon subtraction leaves the channel open even beneath bridges.
// Merely lowering a few vertices of the coarse terrain leaves earth triangles
// spanning the river, which is what made the old surface disappear in patches.
export function cutRiverChannel(terrain, river) {
  const rp = river.attributes.position, ri = river.index.array, cuts = [];
  const at = (p, i) => [p.getX(i), p.getY(i), p.getZ(i)];
  for (let i = 0; i < ri.length; i += 3) {
    const poly = Array.from(ri.slice(i, i + 3), v => at(rp, v));
    const area = cross(poly[0], poly[1], poly[2]);
    if (Math.abs(area) > 1e-7) cuts.push({ poly, bounds: bounds(poly), sign: Math.sign(area) });
  }
  const tp = terrain.attributes.position, ti = terrain.index.array, positions = [];
  for (let i = 0; i < ti.length; i += 3) {
    const triangle = Array.from(ti.slice(i, i + 3), v => at(tp, v)), box = bounds(triangle);
    let pieces = [triangle];
    for (const cut of cuts) {
      if (!overlaps(box, cut.bounds)) continue;
      const remaining = [];
      for (const piece of pieces) {
        let inside = piece;
        for (let edge = 0; edge < 3 && inside.length >= 3; edge++) {
          const result = split(inside, cut.poly[edge], cut.poly[(edge + 1) % 3], cut.sign);
          if (result.outside.length >= 3) remaining.push(result.outside);
          inside = result.inside;
        }
      }
      pieces = remaining;
    }
    for (const poly of pieces) for (let k = 1; k < poly.length - 1; k++) {
      if (Math.abs(cross(poly[0], poly[k], poly[k + 1])) > 1e-7) positions.push(...poly[0], ...poly[k], ...poly[k + 1]);
    }
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  result.computeVertexNormals();
  return result;
}

export function riverBoundary(geometry) {
  const edges = new Map(), index = geometry.index.array;
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = index[t + e], b = index[t + (e + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`;
    const entry = edges.get(key);
    if (entry) entry.count++; else edges.set(key, { a, b, c: index[t + (e + 2) % 3], count: 1 });
  }
  return [...edges.values()].filter(edge => edge.count === 1);
}

export function riverVolume(geometry) {
  const p = geometry.attributes.position, positions = [], colours = [];
  const top = new THREE.Color(0x426e61), bottom = new THREE.Color(0x102d2b);
  for (const { a, b } of riverBoundary(geometry)) {
    const A = [p.getX(a), p.getY(a), p.getZ(a)], B = [p.getX(b), p.getY(b), p.getZ(b)];
    const C = [A[0], A[1] - RIVER_DEPTH, A[2]], D = [B[0], B[1] - RIVER_DEPTH, B[2]];
    for (const [point, colour] of [[A, top], [C, bottom], [B, top], [B, top], [C, bottom], [D, bottom]]) {
      positions.push(...point); colours.push(colour.r, colour.g, colour.b);
    }
  }
  const sides = new THREE.BufferGeometry();
  sides.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  sides.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  sides.computeVertexNormals();
  return sides;
}
