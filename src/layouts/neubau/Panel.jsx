import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LABELS, PRAYER_ORDER } from "@/lib/prayerTimes";
import { fmt } from "@/lib/time";
import { HALL_SCREEN, PANEL } from "./facade";

const IMAGE_MS = 15000;

const FRAME = {
  left: PANEL.x,
  top: PANEL.y,
  width: PANEL.w,
  height: PANEL.h,
  background: "linear-gradient(165deg, #0a4450 0%, #06303b 45%, #04222c 100%)",
};

// Der Bildschirm über dem Mihrab. Er zeigt die Gebetszeiten; ist `open`
// gesetzt, kommt er nach vorn und zeigt den Vers.
export function HallScreen({ view, open }) {
  const away = `translate(${HALL_SCREEN.x - PANEL.x}px, ${HALL_SCREEN.y - PANEL.y}px) scale(${HALL_SCREEN.w / PANEL.w}, ${HALL_SCREEN.h / PANEL.h})`;

  return (
    <div
      className="absolute overflow-hidden rounded-[14px] text-[color:var(--ink)]"
      style={{
        ...FRAME,
        transformOrigin: "0 0",
        transform: open ? "none" : away,
        boxShadow: "inset 0 0 0 2px rgba(255,210,122,0.55)",
        transition: "transform 1500ms cubic-bezier(0.6, 0, 0.2, 1)",
      }}
    >
      <Side shown={!open}><MiniBoard view={view} /></Side>
      <Side shown={open}><Verse quote={view.quote} /></Side>
    </div>
  );
}

const Side = ({ shown, children }) => (
  <div className="absolute inset-0" style={{ opacity: shown ? 1 : 0, transition: "opacity 700ms ease-in-out" }}>{children}</div>
);

// Die Anzeige über dem Mihrab. Sie erscheint auf knapp ein Drittel verkleinert,
// darum nur das Wichtigste: die Uhr und groß die sechs Zeiten.
function MiniBoard({ view }) {
  const { now, times, config, currentPrayerKey, highlightedNextKey } = view;
  const colors = (key) => {
    if (key === currentPrayerKey) return { background: "var(--glass-lit)", color: "var(--on-lit)" };
    return { background: "rgba(255,255,255,0.09)", color: key === highlightedNextKey ? "var(--gold)" : "var(--ink)" };
  };

  return (
    <div className="flex h-full flex-col gap-[10px] p-[14px] text-center tabular-nums">
      <span className="text-[104px] font-bold leading-[88px] tracking-[-0.03em]">{now.format("HH:mm")}</span>
      <div className="grid flex-1 grid-cols-3 gap-[10px]">
        {PRAYER_ORDER.map((key) => (
          <div key={key} className="flex flex-col items-center justify-center rounded-[10px]" style={colors(key)}>
            <span className="text-[42px] font-semibold leading-[42px]">{LABELS[key].tr}</span>
            <span className="text-[86px] font-bold leading-[80px] tracking-[-0.055em]">{fmt(times[key], config.tz)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const QUOTE_SIZES = { max: 64, min: 24 };
const QUOTE_HEIGHT = 312;

// Vers oder Hadith, so groß gesetzt, wie er auf die Tafel passt
function Verse({ quote }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const fit = () => {
      const text = ref.current;
      if (!text) return;
      let size = QUOTE_SIZES.max;
      do text.style.fontSize = `${size}px`;
      while (text.offsetHeight > QUOTE_HEIGHT && --size >= QUOTE_SIZES.min);
    };
    fit();
    document.fonts?.ready.then(fit); // direkt nach dem Start fehlt die Schrift noch
  }, [quote.text]);

  return (
    <div lang="de" className="flex h-full flex-col items-center justify-center gap-5 px-[40px] text-center">
      <p ref={ref} className="font-medium leading-[1.24]" style={{ textWrap: "balance" }}>{quote.text}</p>
      {quote.ref && <p className="shrink-0 text-[32px] font-semibold leading-none text-[color:var(--gold)]">{quote.ref}</p>}
    </div>
  );
}

// Eigene Bilder vor dem Kulturgebäude
export function ImagePanel({ images, open }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!open || images.length < 2) return undefined;
    const id = setInterval(() => setIndex((i) => i + 1), IMAGE_MS);
    return () => clearInterval(id);
  }, [open, images.length]);

  const image = images[index % images.length];
  return (
    <div
      className="absolute overflow-hidden rounded-[14px]"
      style={{ ...FRAME, opacity: open ? 1 : 0, transition: "opacity 1200ms ease-in-out", boxShadow: "0 0 0 2px rgba(255,210,122,0.55)" }}
    >
      <img
        key={image.id}
        src={image.src}
        alt=""
        className="absolute inset-0 h-full w-full object-contain"
        style={{ animation: "neubau-fade 900ms ease-in-out" }}
      />
    </div>
  );
}
