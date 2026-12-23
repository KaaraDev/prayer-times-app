import { AnimatePresence, motion } from "framer-motion";
import { Clock, Quote } from "lucide-react";
import { getMoonPhaseName } from "@/lib/moon";
import { fmt } from "@/lib/time";
import { MoonPhase } from "./MoonPhase";
import { SpecialDayPanel } from "./SpecialDayPanel";
import { WeatherIcon } from "./WeatherIcon";

// Inhalt des Seitenpanels (Aurora): Mond + Hijri-Datum und Wetter, darunter
// religiöser Tag, Vers/Hadith oder Iqama-Zeit
export function SidePanelContent({ view, moonSize }) {
  const {
    config, hijriText, specialDay, quote, quoteFontSize,
    currentLabel, iqamaTime, showIqama, moonDesign, moonPhase, weather,
  } = view;

  return (
    <>
      <div className="flex items-center gap-5 shrink-0">
        <MoonPhase size={moonSize} phase={moonPhase} variant={moonDesign} />
        <div className="flex flex-col min-w-0">
          <span className="text-base uppercase tracking-[0.2em] text-[color:var(--ink-soft)] mb-1" lang="de">{getMoonPhaseName(moonPhase)}</span>
          <span className="text-3xl font-medium text-[color:var(--accent)] leading-tight whitespace-nowrap">{hijriText}</span>
        </div>
        {weather && (
          <div className="ml-auto flex items-center gap-5 pr-4 whitespace-nowrap">
            <WeatherIcon kind={weather.kind} night={weather.night} className="h-[120px] w-[120px]" />
            <div className="flex flex-col">
              <span className="text-6xl font-medium leading-none tabular-nums">{weather.temp}</span>
              <span className="mt-2 text-3xl font-medium leading-tight text-[color:var(--ink-soft)]" lang="de">{weather.text}</span>
            </div>
          </div>
        )}
      </div>

      <div className="h-px w-full bg-[var(--surface-border)] shrink-0" />

      <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center overflow-hidden">
        <AnimatePresence mode="wait">
          {specialDay ? (
            <motion.div key="special" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full flex flex-col items-center text-center">
              <SpecialDayPanel specialDay={specialDay} tz={config.tz} variant="panel" />
            </motion.div>
          ) : !showIqama ? (
            <motion.div key="ayah" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full flex flex-col items-center" style={{ hyphens: "auto", wordBreak: "break-word" }}>
              <Quote className="h-9 w-9 text-[color:var(--accent)] mb-3 opacity-30" />
              <p lang="de" className="font-medium text-[color:var(--ink)] italic leading-[1.25] px-2 text-center" style={{ fontSize: quoteFontSize, transition: "font-size 0.3s ease" }}>
                "{quote.text}"
              </p>
              <p className="mt-3 text-base text-[color:var(--accent)] font-medium uppercase tracking-widest opacity-70"><span lang="de">{quote.ref}</span></p>
            </motion.div>
          ) : (
            <motion.div key="iqama" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
              <p className="text-xl text-[color:var(--accent2)] uppercase tracking-[0.3em] mb-1">Aktuell</p>
              <h3 className="text-4xl font-medium italic mb-4">{currentLabel}</h3>
              <Clock className="h-9 w-9 text-[color:var(--accent)] mb-2 opacity-70" />
              <p className="text-lg text-[color:var(--ink-soft)] uppercase tracking-widest mb-1">Gamet / Iqama</p>
              <p className="text-6xl font-medium tabular-nums leading-none">
                {fmt(iqamaTime, config.tz)}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
