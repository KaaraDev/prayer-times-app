// Maße des Fassadenbands in den Hintergrundbildern (public/neubau), in Pixeln
// der 1920x1080-Bühne. Diese Datei ist die einzige Quelle: auch das Rendern
// (tools/neubau-render) liest sie. Wer hier etwas ändert, muss die Bilder neu
// rendern, sonst passen Text und Leuchten nicht mehr auf die Fenster.
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const BAND = {
  arcTop: 690, // Oberkante des Bogens in der Bildmitte ...
  arcEdge: 725, // ... und am linken und rechten Rand
  head: 46, // Abstand der Fensterköpfe vom Bogen
  sill: 1020, // Unterkante der Fenster
  margin: 22, // Rand links und rechts
  gap: 20, // Pfeiler zwischen den Fenstern
  count: 6,
  vanishX: 1392, // Fluchtpunkt der Kamera
  glassDepth: 0.0125, // so weit sitzt das Glas hinter der Wand, als Anteil des Kameraabstands
};

const FRAME = 6; // schwarzer Rahmen um das Glas

export const arcY = (x) =>
  BAND.arcEdge - (BAND.arcEdge - BAND.arcTop) * (1 - ((x - WIDTH / 2) / (WIDTH / 2)) ** 2);

// Öffnungen in der Wand
const openingWidth = (WIDTH - 2 * BAND.margin - (BAND.count - 1) * BAND.gap) / BAND.count;
export const OPENINGS = Array.from({ length: BAND.count }, (_, i) => ({
  x: BAND.margin + i * (openingWidth + BAND.gap),
  w: openingWidth,
}));

// Vom Fluchtpunkt aus gesehen verdeckt die Laibung am äußeren Rand einen
// Streifen des zurückgesetzten Glases.
const behindWall = (x) => BAND.vanishX + (x - BAND.vanishX) / (1 + BAND.glassDepth);

// Sichtbares Glas je Fenster: Rechteck für den Text, Pfad für die Beleuchtung
export const PANES = OPENINGS.map(({ x, w }) => {
  const left = Math.max(x, behindWall(x) + FRAME);
  const right = Math.min(x + w, behindWall(x + w) - FRAME);
  const top = (at) => arcY(at) + BAND.head + 2;
  const mid = (left + right) / 2;
  const bottom = BAND.sill - FRAME - 4;
  // Quadratische Kurve durch die Bogenmitte, damit der Kopf dem Bogen folgt
  const control = 2 * top(mid) - (top(left) + top(right)) / 2;
  return {
    left,
    width: right - left,
    top: Math.max(top(left), top(right)),
    bottom,
    path: `M${left} ${bottom}V${top(left)}Q${mid} ${control} ${right} ${top(right)}V${bottom}Z`,
  };
});

// Linie entlang des Dachbogens, `below` Pixel unter seiner Oberkante
export const arcPath = (below) => {
  const edge = BAND.arcEdge + below;
  return `M0 ${edge}Q${WIDTH / 2} ${2 * (BAND.arcTop + below) - edge} ${WIDTH} ${edge}`;
};

// Der Bildschirm im Gebetsraum, wie er im Bild steht (SCREEN in
// tools/neubau-render/hall/room.js) ...
export const HALL_SCREEN = { x: 1288, y: 277.5, w: 224, h: 120 };
// ... und die Tafel für Vers und eigene Bilder, zu der er sich vergrößert. Sie
// beginnt unter dem Datum, auch wenn dort ein Bayram mit zwei Zeilen steht,
// und verdeckt den gerenderten Bildschirm ganz.
export const PANEL = { x: 1090, y: 272, w: 770, h: 413 };

// Fläche über dem Bogen, für die Abdunklung hinter der Uhr
const skyEdge = BAND.arcEdge - 6;
export const SKY_PATH = `M0 0H${WIDTH}V${skyEdge}Q${WIDTH / 2} ${2 * (BAND.arcTop - 6) - skyEdge} 0 ${skyEdge}Z`;
