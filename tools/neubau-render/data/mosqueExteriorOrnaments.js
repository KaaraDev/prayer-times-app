// The green marks on the mosque's exterior, redrawn as clean vector paths
// from the design film (no fonts involved). Each mark is { width, height, path }
// in its own units; lib/mosqueModelPaint.js scales it onto a canvas.

const n = v => +v.toFixed(2);
const polygon = points => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}z`;
const rect = (x0, y0, x1, y1) => polygon([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

// The basmala in square Kufic over the annex gable (film still 05). Sampled
// from the film onto its lattice: even columns are the 27 vertical strokes,
// odd columns the gaps between them; even rows are the four horizontal bars,
// odd rows the gaps. "#" is green. Read right to left, as the script runs.
const BASMALA_GRID = [
  "###.#.#####.#.#.###.#.#####.#.#.#####.#.#.###.#.#.#.#",
  "#.#.#.....#.#.#.#.#.#.....#.#.#.....#.#.#.#.#.#.#.#.#",
  "###########.#.#.#.#.#######.#.#.###.#.#.#.###.#.#.#.#",
  "#...........#.#.#...#.#.#...#.#...#.#.#.#.#.#.#.#.#.#",
  "#####.....#.#.#.#####.###.#.#.#.###.#.#.#.#.#########",
  "..........#.#.#...........#.#.#.#.#.#.#.#.#..........",
  "#############.#.#############.#.#######.#.#########.."
];

function basmala() {
  // Stroke and gap sizes in the proportions of the film, sized so the mark
  // keeps its aspect on the 8.8 m × 1.55 m gable panel.
  const stroke = 10, gapX = 7, gapY = 9, margin = [8, 7.5];
  const edges = (count, gap) => {
    const e = [0];
    for (let i = 0; i < count; i++) e.push(e[i] + (i % 2 ? gap : stroke));
    return e;
  };
  const xs = edges(BASMALA_GRID[0].length, gapX), ys = edges(BASMALA_GRID.length, gapY);
  let path = "";
  BASMALA_GRID.forEach((row, r) => {
    for (const run of row.matchAll(/#+/g)) {
      const c0 = run.index, c1 = c0 + run[0].length;
      path += rect(margin[0] + xs[c0], margin[1] + ys[r], margin[0] + xs[c1], margin[1] + ys[r + 1]);
    }
  });
  return { width: n(xs.at(-1) + margin[0] * 2), height: n(ys.at(-1) + margin[1] * 2), path };
}

// The emblem in the niche of the Qibla front (film still 01): five strokes
// rising to a pointed arch, gathered over a stepped base of three bars.
function emblem() {
  const cx = 40, pitch = 8.2, stroke = 5.8;
  const strokes = [-2, -1, 0, 1, 2].map(k => [cx + k * pitch - stroke / 2, cx + k * pitch + stroke / 2]);
  const [s1, s2, s3, s4, s5] = strokes;
  // The strokes' tops follow one ogee roofline, highest in the middle.
  const roof = x => { const d = Math.abs(x - cx); return 6 + 0.9 * d + 0.03 * d * d; };
  const barA = [118.5, 124.5], barB = [129, 135], barC = [137, 143.2], foot = [145, 151];
  const shapes = strokes.map(([a, b], i) => {
    const top = [];
    for (let t = 0; t <= 4; t++) top.push([a + (b - a) * t / 4, roof(a + (b - a) * t / 4)]);
    if (i === 2) top.splice(2, 1, [cx, roof(cx)]);
    // Only the gap between the second and middle strokes runs on into the top bar.
    const bottom = i === 1 || i === 2 ? 122 : barA[0];
    return polygon([...top, [b, bottom], [a, bottom]]);
  });
  shapes.push(
    rect(s1[1], 77, s2[0], 97), rect(s4[1], 77, s5[0], 97), // bridges tying the outer pairs
    polygon([[s5[1], 107.5], [64.5, 112.7], [64.5, barA[0]], [s5[1], barA[0]]]), // shoulder on the right
    polygon([[13.5, barA[0]], [s2[1], barA[0]], [s2[1], 122], [s3[0], 122], [s3[0], barA[0]], [72, barA[0]], [74.5, barA[1]], [9.5, barA[1]]]),
    rect(s2[0], barA[1], 40.2, barB[0]), // spine down to the middle bar
    polygon([[8.8, barB[0]], [50, barB[0]], [50, barB[1]], [35, barB[1]], [35, barC[0]], [25.5, barC[0]], [25.5, barB[1]], [13, barB[1]], [13, barC[0]], [67, barC[0]], [67, barC[1]], [5.5, barC[1]]]),
    polygon([[s5[0], barB[0]], [s5[1], 132.5], [s5[1], barC[0]], [s5[0], barC[0]]]), // two short strokes on the right
    polygon([[61.8, barB[0]], [66.8, 132], [66.8, barC[0]], [61.8, barC[0]]]),
    polygon([[s2[0], barC[1]], [s2[1], barC[1]], [s2[1], foot[1]], [17, foot[1]], [21, foot[0]], [s2[0], foot[0]]]), // left foot
    rect(s5[0], foot[0], s5[1], 150.8), // the dot
    polygon([[61.8, barC[1]], [66.8, barC[1]], [66.8, 144.8], [70.2, 144.8], [76.2, foot[1]], [61.8, foot[1]]]) // right foot
  );
  // Centre the strokes in the mark's 78-unit width.
  const shift = 39 - cx;
  const path = shapes.join("").replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${n(+x + shift)} ${y}`);
  return { width: 78, height: 156, path };
}

// The raised letter و at the left of the entrance building's end wall (film
// stills 10 and 11, ~0:52): a round head with a small eye, whose stroke sweeps
// down and round into a tail rising at the left. Drawn in smooth curves over
// the film's outline, with the wall's foreshortening taken out.
function waw() {
  const outline = [
    "M18.5 27C16 40 12 52 12.5 64C13 78 20 88 34 90.5C46 92.5 58 84 68 74C76 66 83 57 84.5 48",
    "C86 40 84 30 81 22C78 13 73 9.5 66 9.5C58 9.5 54 14 53.5 23C53 32 55 39 62 41.5",
    "C67 43 72 43 74 45C75.5 47 74 51 70 55C62 63 50 73 40 76C32 78.5 25 76 22.5 68",
    "C20.5 60 21.5 45 25 31C25.5 29 24 26.5 21.5 26z"
  ].join("");
  const eye = "M61 27C61 23 65 21.5 69 22.5C72 23.3 72.5 26 70 28C67.5 30 61 30.5 61 27z";
  // Shift into a box with a small margin round the letter.
  const path = (outline + eye).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${n(+x - 10)} ${n(+y - 8)}`);
  return { width: 78, height: 86, path, rule: "evenodd" };
}

// The tall letter ا at the right of the end wall: a straight stem, one stroke
// wide, whose pointed head carries a barb to the right, as in the film.
function alif() {
  const w = 10, h = 118;
  const path = polygon([[4, 0], [13.5, 23], [w, 25], [w, h - 8]]).replace("z", "") +
    `C${w} ${h - 4} ${w - 1} ${h - 1} ${w / 2 + 0.5} ${h}C2 ${h - 1} 0 ${h - 4} 0 ${h - 8}L0 5z`;
  return { width: 14, height: h, path };
}

export const GABLE_BASMALA = basmala();
export const FACADE_EMBLEM = emblem();
export const ENTRANCE_WAW = waw();
export const ENTRANCE_ALIF = alif();
