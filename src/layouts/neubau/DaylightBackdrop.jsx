import { useEffect, useState } from "react";

const FADE_MS = 4000;

// Zwei Bildgrößen: auf 1280x720 (Raspberry Pi) reicht die kleine und spart
// mehr als die Hälfte des Bildspeichers.
const imageSrc = (phase) => {
  const pixels = window.innerWidth * (window.devicePixelRatio || 1);
  return `/neubau/${phase}-${pixels <= 1400 ? 1280 : 1920}.webp`;
};

// Hintergrundbild der Tageszeit. Außer während der Überblendung liegt genau
// ein Bild im Speicher, und es bewegt sich nichts.
export function DaylightBackdrop({ phase }) {
  const [layers, setLayers] = useState(() => [{ phase, src: imageSrc(phase) }]);
  const current = layers.at(-1).phase;

  useEffect(() => {
    if (phase === current) return undefined;
    let active = true;
    const src = imageSrc(phase);
    const image = new Image();
    image.src = src;
    // Erst einblenden, wenn das Bild fertig dekodiert ist. Schlägt das fehl,
    // bleibt das bisherige stehen, bis die nächste Tageszeit beginnt.
    image.decode().then(
      () => active && setLayers((old) => [old.at(-1), { phase, src }]),
      () => {}
    );
    return () => {
      active = false;
    };
  }, [phase, current]);

  useEffect(() => {
    if (layers.length < 2) return undefined;
    const id = setTimeout(() => setLayers((old) => old.slice(-1)), FADE_MS + 500);
    return () => clearTimeout(id);
  }, [layers]);

  return layers.map((layer, i) => (
    <img
      key={layer.phase}
      src={layer.src}
      alt=""
      className="absolute inset-0 h-full w-full"
      style={i > 0 ? { animation: `neubau-fade ${FADE_MS}ms ease-in-out` } : undefined}
    />
  ));
}
