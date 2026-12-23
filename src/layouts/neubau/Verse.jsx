import { useId, useLayoutEffect, useRef } from "react";
import { PANEL } from "./facade";

const { w: W, h: H } = PANEL;

const SIZES = { max: 80, min: 24 };
const TEXT = { top: 56, height: 280 };

// Rahmenlinie: seitlich, oben und unten so weit vom Rand der Tafel
const EDGE = { side: 18, top: 28, bottom: 42 };
const NOTCH = 30; // Radius der eingezogenen Ecken

const TILE = 92; // Kantenlänge einer Kachel im Muster

// Achtzackiger Stern, dessen Spitzen die der Nachbarn berühren; dazwischen
// bleiben Kreuze. Dasselbe Muster wie auf den Kacheln um Mihrab und Fenster
// (tools/neubau-render/hall/tiles.js).
const star = (cx, cy, r) =>
  `M${Array.from({ length: 16 }, (_, i) => {
    const angle = (i * Math.PI) / 8;
    const at = i % 2 ? r * 0.7654 : r;
    return `${(cx + Math.cos(angle) * at).toFixed(2)} ${(cy + Math.sin(angle) * at).toFixed(2)}`;
  }).join("L")}Z`;

// Rechteck mit nach innen gerundeten Ecken, `inset` Pixel innerhalb des Rahmens
const plaque = (inset) => {
  const left = EDGE.side + inset;
  const right = W - left;
  const top = EDGE.top + inset;
  const bottom = H - EDGE.bottom - inset;
  const arc = (x, y) => `A${NOTCH} ${NOTCH} 0 0 0 ${x} ${y}`;
  return `M${left + NOTCH} ${top}H${right - NOTCH}${arc(right, top + NOTCH)}V${bottom - NOTCH}${arc(right - NOTCH, bottom)}H${left + NOTCH}${arc(left, bottom - NOTCH)}V${top + NOTCH}${arc(left + NOTCH, top)}Z`;
};

const CORNERS = [EDGE.side + 5, W - EDGE.side - 5].flatMap((x) => [[x, EDGE.top + 5], [x, H - EDGE.bottom - 5]]);

// Vers oder Hadith auf einer Tafel mit Goldrahmen, die Quelle unten im Rahmen
export function Verse({ quote }) {
  return (
    <div lang="de" className="absolute inset-0 text-center">
      <Ornament />
      <div key={quote.text} className="absolute inset-0" style={{ animation: "neubau-fade 1200ms ease-in-out" }}>
        <FittedText text={quote.text} />
        {quote.ref && (
          <p
            className="absolute left-1/2 flex h-[56px] -translate-x-1/2 items-center whitespace-nowrap rounded-full border-2 border-[color:var(--gold)] bg-[#06303b] px-[30px] text-[31px] font-semibold leading-none text-[color:var(--gold)]"
            style={{ top: H - EDGE.bottom - 28 }}
          >
            {quote.ref}
          </p>
        )}
      </div>
    </div>
  );
}

// So groß gesetzt, wie der Text in den Rahmen passt
function FittedText({ text }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const fit = () => {
      const node = ref.current;
      if (!node) return;
      let size = SIZES.max;
      do node.style.fontSize = `${size}px`;
      while (node.offsetHeight > TEXT.height && --size >= SIZES.min);
    };
    fit();
    document.fonts?.ready.then(fit); // direkt nach dem Start fehlt die Schrift noch
  }, [text]);

  return (
    <div className="absolute inset-x-[44px] flex items-center justify-center" style={TEXT}>
      <p ref={ref} className="font-medium leading-[1.24]" style={{ textWrap: "balance", textShadow: "0 2px 10px rgba(3,19,31,0.6)" }}>{text}</p>
    </div>
  );
}

// Sternmuster, das zur Mitte hin verschwindet, damit hinter der Schrift Ruhe
// ist, und davor der Rahmen mit einer Rosette
function Ornament() {
  const id = useId();
  const cx = W / 2;

  return (
    <svg className="absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0.42" r="0.75">
          <stop offset="0" stopColor="#0d5865" />
          <stop offset="0.55" stopColor="#073743" />
          <stop offset="1" stopColor="#04212b" />
        </radialGradient>
        <radialGradient id={`${id}-fade`} cx="0.5" cy="0.5" r="0.72">
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffe6ae" />
          <stop offset="0.5" stopColor="#d9a94a" />
          <stop offset="1" stopColor="#ffdc93" />
        </linearGradient>
        <pattern id={`${id}-tiles`} width={TILE} height={TILE} patternUnits="userSpaceOnUse" x={cx - TILE / 2} y={H / 2 - TILE / 2}>
          <path d={star(TILE / 2, TILE / 2, TILE / 2)} fill="#2fa3b0" fillOpacity="0.22" stroke="#7fdfe0" strokeOpacity="0.6" strokeWidth="1.5" />
          <path d={star(TILE / 2, TILE / 2, TILE * 0.24)} fill="none" stroke="#ffd27a" strokeOpacity="0.6" strokeWidth="1.5" />
        </pattern>
        <mask id={`${id}-mask`}><rect width={W} height={H} fill={`url(#${id}-fade)`} /></mask>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-glow)`} />
      <rect width={W} height={H} fill={`url(#${id}-tiles)`} mask={`url(#${id}-mask)`} />
      <g fill="none" stroke={`url(#${id}-gold)`}>
        <path d={plaque(0)} strokeWidth="3" />
        <path d={plaque(8)} strokeWidth="1.5" strokeOpacity="0.6" />
      </g>
      <g fill={`url(#${id}-gold)`}>
        {CORNERS.map(([x, y]) => <path key={`${x}-${y}`} d={star(x, y, 13)} />)}
        <path d={star(cx, EDGE.top + 2, 27)} />
      </g>
      <path d={star(cx, EDGE.top + 2, 21)} fill="#06303b" />
      <path d={star(cx, EDGE.top + 2, 12)} fill="#8ef3ee" />
    </svg>
  );
}
