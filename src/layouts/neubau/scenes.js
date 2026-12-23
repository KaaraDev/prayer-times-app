// Die Blickwinkel auf den Neubau wechseln sich ab. Welcher gerade dran ist,
// folgt allein aus der Uhrzeit: so zeigen mehrere Bildschirme dasselbe, und
// ein Neustart ändert nichts.

// [Ansicht, Minuten]; ein Durchgang dauert 15 Minuten
const CYCLE = [["platz", 5], ["front", 2], ["innen", 5], ["kultur", 3]];
// Mit eigenen Bildern bleibt die Ansicht, in der sie zu sehen sind, länger
const CYCLE_WITH_IMAGES = [["platz", 3], ["front", 2], ["innen", 5], ["kultur", 5]];

// So lange vor einem Gebet steht das Hauptbild still
const CALM_MINUTES = 10;

// Aktuelle Ansicht, seit wann und wie lange noch (Sekunden)
export function getScene({ now, upcoming, hasImages = false }) {
  const untilCalm = upcoming.t.diff(now, "second") - CALM_MINUTES * 60;
  if (untilCalm <= 0) return { view: "platz", elapsed: 0 - untilCalm, left: untilCalm + CALM_MINUTES * 60 };

  const cycle = hasImages ? CYCLE_WITH_IMAGES : CYCLE;
  const total = cycle.reduce((sum, [, minutes]) => sum + minutes * 60, 0);
  let elapsed = (now.hour() * 3600 + now.minute() * 60 + now.second()) % total;
  for (const [view, minutes] of cycle) {
    if (elapsed < minutes * 60) return { view, elapsed, left: Math.min(minutes * 60 - elapsed, untilCalm) };
    elapsed -= minutes * 60;
  }
}

// Erst wirkt das Bild, dann kommt die Tafel nach vorn, und sie geht wieder,
// bevor die Ansicht wechselt.
export const showsVerse = ({ view, elapsed, left }) => view === "innen" && elapsed >= 15 && left > 12;
export const showsImages = ({ view, elapsed, left }) => view === "kultur" && elapsed >= 12 && left > 6;
