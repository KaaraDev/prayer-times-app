import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Board } from "./Board";
import { HALL_SCREEN, HEIGHT, PANEL, WIDTH } from "./facade";
import { Picture } from "./Scenery";

const IMAGE_MS = 15000;

const FRAME = {
  left: PANEL.x,
  top: PANEL.y,
  width: PANEL.w,
  height: PANEL.h,
  background: "linear-gradient(165deg, #0a4450 0%, #06303b 45%, #04222c 100%)",
};

// Der Bildschirm über dem Mihrab. Er zeigt diese Anzeige in klein; ist `open`
// gesetzt, kommt er nach vorn und zeigt den Vers.
export function HallScreen({ view, phase, open }) {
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
      <Side shown={!open}><MiniApp view={view} phase={phase} /></Side>
      <Side shown={open}><Verse quote={view.quote} /></Side>
    </div>
  );
}

const Side = ({ shown, children }) => (
  <div className="absolute inset-0" style={{ opacity: shown ? 1 : 0, transition: "opacity 700ms ease-in-out" }}>{children}</div>
);

// Die Anzeige selbst, wie sie auf dem Fernseher steht, immer mit der Moschee von
// vorn. Der Bildschirm ist etwas flacher als 16:9, darum fehlt unten ein
// schmaler Streifen der Wand unter den Fenstern.
function MiniApp({ view, phase }) {
  return (
    <div aria-hidden="true" className="absolute left-0 top-0" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${PANEL.w / WIDTH})`, transformOrigin: "0 0" }}>
      <Picture view="front" phase={phase} />
      <Board view={view} />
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
