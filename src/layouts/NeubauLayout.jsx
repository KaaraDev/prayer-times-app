import { getDaylightPhase } from "@/lib/daylight";
import { Board } from "./neubau/Board";
import { HEIGHT, WIDTH } from "./neubau/facade";
import { HallScreen, ImagePanel } from "./neubau/Panel";
import { Scenery } from "./neubau/Scenery";
import { getScene, showsImages, showsVerse } from "./neubau/scenes";

// Farben des Neubaus statt des gewählten Farbschemas: weißer Stein, türkises
// Glas, Gold von Umgang und Halbmond.
const COLORS = {
  "--ink": "#ffffff",
  "--ink-soft": "#dcebf0",
  "--gold": "#ffd27a",
  "--glass-lit": "#8ef3ee",
  "--on-lit": "#032a30",
};

// Die geplante Moschee aus wechselnden Blickwinkeln, im Licht der jeweiligen
// Tageszeit; darunter die sechs Zeiten in den Fenstern ihrer Fassade. Uhr,
// Countdown und Zeiten stehen immer an derselben Stelle. Für den Raspberry Pi 4
// gebaut: alles Räumliche ist vorab gerendert, hier gibt es weder WebGL noch
// Weichzeichner noch Dauer-Animationen.
export function NeubauLayout({ view }) {
  const images = view.sidePanelImages;
  const scene = getScene({
    now: view.now,
    upcoming: view.upcoming,
    hasImages: images.length > 0,
    mode: view.neubauScene,
  });
  const phase = getDaylightPhase(view.now, view.times);
  const overlay = (name) => {
    if (name === "innen") return <HallScreen quote={view.quote} open={showsVerse(scene)} />;
    if (name === "kultur" && images.length > 0) return <ImagePanel images={images} open={showsImages(scene)} />;
    return null;
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#04141c]">
      <div
        className="relative shrink-0 overflow-hidden text-[color:var(--ink)]"
        style={{ ...COLORS, width: WIDTH, height: HEIGHT, fontFamily: "Geist, var(--font-sans)" }}
      >
        <Scenery view={scene.view} phase={phase} overlay={overlay} />
        <Board view={view} />
      </div>
    </div>
  );
}
