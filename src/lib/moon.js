// Mondphase (0 = Neumond, 0.5 = Vollmond, 1 = Neumond) für ein beliebiges Datum
export const getMoonPhase = (date) => {
  const SYNODIC = 29.53058867; // Länge eines Mondzyklus in Tagen
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14); // bekannter Neumond
  let p = (((date.getTime() - knownNewMoon) / 86400000) % SYNODIC) / SYNODIC;
  if (p < 0) p += 1;
  return p;
};

// Bewusst nur ein kurzes Wort: aus der Entfernung lesbar und immer einzeilig.
// Ob Sichel oder fast voll, zeigt das Mondbild daneben.
const MOON_PHASE_NAMES = [
  "Neumond",
  "Zunehmend",
  "Halbmond",
  "Zunehmend",
  "Vollmond",
  "Abnehmend",
  "Halbmond",
  "Abnehmend",
];

export const getMoonPhaseName = (phase) => {
  // 8 Phasen, zentriert um die Eckpunkte
  const idx = Math.round(phase * 8) % 8;
  return MOON_PHASE_NAMES[idx];
};

// Geometrie der Mondphase: liefert SVG-Pfade für die beleuchtete und die unbeleuchtete Fläche
export const moonGeometry = (phase, R, cx, cy) => {
  const f = (1 - Math.cos(phase * 2 * Math.PI)) / 2; // beleuchteter Anteil 0..1
  const rx = R * Math.abs(1 - 2 * f);                // horizontale Halbachse des Terminators
  const top = `${cx} ${cy - R}`;
  const bot = `${cx} ${cy + R}`;
  const waxing = phase <= 0.5;                        // zunehmend = rechts beleuchtet (Nordhalbkugel)
  const term = waxing ? (f <= 0.5 ? 0 : 1) : (f <= 0.5 ? 1 : 0);
  const shadow = `M ${top} A ${R} ${R} 0 0 ${waxing ? 0 : 1} ${bot} A ${rx} ${R} 0 0 ${term} ${top} Z`;
  const lit = `M ${top} A ${R} ${R} 0 0 ${waxing ? 1 : 0} ${bot} A ${rx} ${R} 0 0 ${term} ${top} Z`;
  return { f, rx, waxing, shadow, lit };
};

// Auswählbare Mond-Designs
export const MOON_DESIGNS = [
  { id: "classic", label: "Klassisch" },
  { id: "gold",    label: "Gold" },
  { id: "neon",    label: "Neon" },
  { id: "cosmic",  label: "Kosmos" },
  { id: "minimal", label: "Minimal" },
];
