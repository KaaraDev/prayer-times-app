// A bounding volume hierarchy over triangles, split where the surface area
// heuristic says (16 bins an axis). `pos` holds nine numbers a triangle.
// Returns the nodes as eight floats each — min, left child or first triangle,
// max, triangle count (0: an inner node, its right child follows the left) —
// and the order the triangles are to be stored in.
const BINS = 16, LEAF = 4;

export function buildBvh(pos) {
  const n = pos.length / 9, order = new Uint32Array(n), box = new Float32Array(n * 6), mid = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    order[i] = i;
    for (let k = 0; k < 3; k++) {
      const a = pos[i * 9 + k], b = pos[i * 9 + 3 + k], c = pos[i * 9 + 6 + k];
      const lo = Math.min(a, b, c), hi = Math.max(a, b, c);
      box[i * 6 + k] = lo; box[i * 6 + 3 + k] = hi; mid[i * 3 + k] = (lo + hi) / 2;
    }
  }
  const nodes = new Float32Array(n * 2 * 8 + 16); let used = 2; // node 1 stays empty: siblings are pairs
  const area = (b) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const empty = () => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const grow = (b, i) => { for (let k = 0; k < 3; k++) { if (box[i * 6 + k] < b[k]) b[k] = box[i * 6 + k]; if (box[i * 6 + 3 + k] > b[3 + k]) b[3 + k] = box[i * 6 + 3 + k]; } };
  const join = (a, b) => { for (let k = 0; k < 3; k++) { if (b[k] < a[k]) a[k] = b[k]; if (b[3 + k] > a[3 + k]) a[3 + k] = b[3 + k]; } };
  const todo = [[0, 0, n]]; let depth = 0;
  while (todo.length) {
    const [node, from, to, level = 1] = todo.pop(), count = to - from, all = empty(), cb = empty(); depth = Math.max(depth, level);
    for (let j = from; j < to; j++) { const i = order[j]; grow(all, i); for (let k = 0; k < 3; k++) { const m = mid[i * 3 + k]; if (m < cb[k]) cb[k] = m; if (m > cb[3 + k]) cb[3 + k] = m; } }
    const at = node * 8; nodes.set(all.slice(0, 3), at); nodes.set(all.slice(3), at + 4);
    let best = count * area(all), axis = -1, cut = 0;
    if (count > LEAF) for (let k = 0; k < 3; k++) {
      const lo = cb[k], size = cb[3 + k] - lo; if (size < 1e-7) continue;
      const bins = Array.from({ length: BINS }, () => ({ b: empty(), c: 0 }));
      for (let j = from; j < to; j++) { const i = order[j], q = bins[Math.min(BINS - 1, Math.floor((mid[i * 3 + k] - lo) / size * BINS))]; q.c++; grow(q.b, i); }
      const right = new Float64Array(BINS); { const b = empty(); let c = 0; for (let q = BINS - 1; q > 0; q--) { join(b, bins[q].b); c += bins[q].c; right[q] = c * area(b); } }
      const b = empty(); let c = 0;
      for (let q = 1; q < BINS; q++) { join(b, bins[q - 1].b); c += bins[q - 1].c; if (!c || c === count) continue; const cost = c * area(b) + right[q] + area(all) * .8; if (cost < best) { best = cost; axis = k; cut = q; } }
    }
    let split = -1;
    if (axis >= 0) {
      const lo = cb[axis], size = cb[3 + axis] - lo; let i = from, j = to - 1;
      while (i <= j) { if (Math.min(BINS - 1, Math.floor((mid[order[i] * 3 + axis] - lo) / size * BINS)) < cut) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } }
      split = i;
    } else if (count > 12) split = (from + to) >> 1; // coincident centres
    if (split <= from || split >= to) { nodes[at + 3] = from; nodes[at + 7] = count; continue; }
    const left = used; used += 2; nodes[at + 3] = left; nodes[at + 7] = 0;
    todo.push([left, from, split, level + 1], [left + 1, split, to, level + 1]);
  }
  return { nodes: nodes.slice(0, used * 8), order, depth };
}
