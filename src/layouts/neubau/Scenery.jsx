import { useEffect, useId, useState } from "react";
import { HEIGHT, SKY_PATH, WIDTH } from "./facade";
import shade from "./shade.json";

const FADE_MS = 4000;

// Zwei Bildgrößen: auf 1280x720 (Raspberry Pi) reicht die kleine und spart
// mehr als die Hälfte des Bildspeichers.
const imageSrc = (name) => {
  const pixels = window.innerWidth * (window.devicePixelRatio || 1);
  return `/neubau/${name}-${pixels <= 1400 ? 1280 : 1920}.webp`;
};

// Das Bild zu Ansicht und Tageszeit. Außer während der Überblendung liegt genau
// eines im Speicher, und es bewegt sich nichts. Das Fensterband ist in allen
// Ansichten gleich, darum scheint es beim Wechsel stillzustehen. `overlay`
// liefert, was in einer Ansicht vor dem Bild steht, und blendet mit ihr über.
export function Scenery({ view, phase, overlay }) {
  const name = `${view}-${phase}`;
  const [layers, setLayers] = useState(() => [{ name, view, phase }]);
  const current = layers.at(-1).name;

  useEffect(() => {
    if (name === current) return undefined;
    let active = true;
    const image = new Image();
    image.src = imageSrc(name);
    // Erst einblenden, wenn das Bild fertig dekodiert ist. Schlägt das fehl,
    // bleibt das bisherige stehen, bis die nächste Ansicht an der Reihe ist.
    image.decode().then(
      () => active && setLayers((old) => [old.at(-1), { name, view, phase }]),
      () => {}
    );
    return () => {
      active = false;
    };
  }, [name, view, phase, current]);

  useEffect(() => {
    if (layers.length < 2) return undefined;
    const id = setTimeout(() => setLayers((old) => old.slice(-1)), FADE_MS + 500);
    return () => clearTimeout(id);
  }, [layers]);

  return layers.map((layer, i) => (
    <div
      key={layer.name}
      className="absolute inset-0"
      style={i > 0 ? { animation: `neubau-fade ${FADE_MS}ms ease-in-out` } : undefined}
    >
      <Picture view={layer.view} phase={layer.phase} />
      {overlay(layer.view)}
    </div>
  ));
}

// Ein Bild samt der Abdunklung, vor der die Schrift lesbar ist
export function Picture({ view, phase }) {
  return (
    <>
      <img src={imageSrc(`${view}-${phase}`)} alt="" className="absolute inset-0 h-full w-full" />
      <Shade {...shade.pictures[view][phase]} />
    </>
  );
}

// Abdunklung hinter der Schrift: links für die Uhr, oben für das Datum. Die
// Stärken in shade.json sind je Bild so knapp gewählt, dass jeder Text noch gut
// lesbar ist (siehe tools/neubau-render/kontrast.py).
function Shade({ left, top }) {
  const id = useId();
  const stops = (line, strength) =>
    line.map(([offset, opacity]) => (
      <stop key={offset} offset={offset} stopColor={shade.color} stopOpacity={Math.min(1, opacity * strength)} />
    ));

  return (
    <svg className="absolute inset-0" width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-left`} x1="0" x2="1" y1="0" y2="0">{stops(shade.left, left)}</linearGradient>
        <linearGradient id={`${id}-top`} x1="0" x2="0" y1="0" y2="1">{stops(shade.top, top)}</linearGradient>
      </defs>
      <path d={SKY_PATH} fill={`url(#${id}-left)`} />
      <path d={SKY_PATH} fill={`url(#${id}-top)`} />
    </svg>
  );
}
