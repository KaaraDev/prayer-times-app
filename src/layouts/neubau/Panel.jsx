import { useEffect, useState } from "react";
import { HALL_SCREEN, PANEL } from "./facade";
import { Verse } from "./Verse";

const IMAGE_MS = 15000;

const FRAME = {
  left: PANEL.x,
  top: PANEL.y,
  width: PANEL.w,
  height: PANEL.h,
  background: "linear-gradient(165deg, #0a4450 0%, #06303b 45%, #04222c 100%)",
};

// Der Bildschirm über dem Mihrab. Er zeigt Vers oder Hadith; ist `open` gesetzt,
// kommt er nach vorn, damit man den Text auch von hinten lesen kann.
export function HallScreen({ quote, open }) {
  const away = `translate(${HALL_SCREEN.x - PANEL.x}px, ${HALL_SCREEN.y - PANEL.y}px) scale(${HALL_SCREEN.w / PANEL.w}, ${HALL_SCREEN.h / PANEL.h})`;

  return (
    <div
      className="absolute overflow-hidden rounded-[14px]"
      style={{
        ...FRAME,
        transformOrigin: "0 0",
        transform: open ? "none" : away,
        transition: "transform 1500ms cubic-bezier(0.6, 0, 0.2, 1)",
      }}
    >
      <Verse quote={quote} />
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
