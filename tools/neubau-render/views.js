// Die Blickwinkel. Koordinaten in Metern, im Rahmen der Moschee oder, mit
// `world`, in dem des Grundstücks. Alle Kameras stehen waagerecht, damit keine
// Linie stürzt; `shift` verschiebt stattdessen den Fluchtpunkt aus der Bildmitte
// (Anteil an Breite und Höhe). `light` ändert Werte aus phases.js nur für diese
// Ansicht (vor allem `seed`: Wolken, die nicht hinter dem Datum stehen),
// `without` lässt einzelne Bäume des Grundstücks weg.
import { BAND } from "/facade.js";

export const VIEWS = {
  // Nur für das Fensterband mit den Gebetszeiten, das alle Bilder teilen.
  band: { position: [45, 4, 45], target: [0, 4, 0], fov: 40, shift: [BAND.vanishX / 1920 - .5, .038] },
  // Vorplatz von der Straße aus: links der flache Teil des Kulturgebäudes,
  // rechts die Moschee. Der Kopfbau steht gerade noch links außerhalb.
  // Das Minarett passt genau zwischen Uhr und Datum, darum nicht weiter nach rechts.
  platz: { world: true, position: [-6.6, 4.9, 28.5], target: [23.5, 4.9, 2.2], fov: 56.7, shift: [.115, -.023], without: [0, 1], light: { sunrise: { seed: 7 }, morning: { seed: 3 }, noon: { seed: 11 }, afternoon: { seed: 3 }, sunset: { seed: 7 } } },
  // Qibla-Seite mit dem Emblem, davor Hecke und Straße, dahinter der Vorplatz.
  // Nachmittags liegt die Fassade im Schatten, darum etwas heller belichtet.
  front: { position: [49.5, 5, 9.4], target: [8, 5, 0], fov: 48, shift: [.2, -.04], light: { sunrise: { seed: 24 }, morning: { seed: 25, exposure: .66 }, noon: { seed: 23 }, afternoon: { seed: 25, exposure: .9 }, sunset: { seed: 6 } } },
  // Kulturgebäude, vom Eingang der Moschee aus: der Kopfbau rechts neben der Uhr.
  kultur: { world: true, position: [17, 4.6, 3], target: [-14, 4.6, -4], fov: 58, shift: [0, -.04], light: { sunrise: { seed: 7 }, morning: { seed: 11, exposure: .66 }, noon: { seed: 8, exposure: .64 }, afternoon: { seed: 11 }, sunset: { seed: 1 } } },
};
