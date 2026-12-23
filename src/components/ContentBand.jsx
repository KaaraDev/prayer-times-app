import { AnimatePresence, motion } from "framer-motion";
import { fmt } from "@/lib/time";
import { SpecialDayPanel } from "./SpecialDayPanel";

// Einzeiliges Inhalts-Band (Mihrab): religiöser Tag, Vers/Hadith oder Iqama-Zeit
export function ContentBand({ view, maxQuoteSize, refSize }) {
  const { config, specialDay, quote, quoteFontSize, currentLabel, iqamaTime, showIqama } = view;

  return (
    <AnimatePresence mode="wait">
      {specialDay ? (
        <motion.div key="special" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center justify-center gap-x-10 gap-y-2">
          <SpecialDayPanel specialDay={specialDay} tz={config.tz} variant="band" />
        </motion.div>
      ) : !showIqama ? (
        <motion.div key="ayah" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center" style={{ hyphens: "auto", wordBreak: "break-word" }}>
          <p lang="de" className="font-medium text-[color:var(--ink)] italic leading-snug text-center" style={{ fontSize: `min(${quoteFontSize}, ${maxQuoteSize})`, transition: "font-size 0.3s ease" }}>"{quote.text}"</p>
          <p className={`mt-2 ${refSize} text-[color:var(--accent)] font-medium uppercase tracking-widest opacity-70`}><span lang="de">{quote.ref}</span></p>
        </motion.div>
      ) : (
        <motion.div key="iqama" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center justify-center gap-12">
          <div className="flex items-baseline gap-3">
            <span className="text-2xl text-[color:var(--accent2)] uppercase tracking-[0.2em]">Aktuell</span>
            <span className="text-5xl font-medium italic leading-[1.12] pb-1">{currentLabel}</span>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-2xl text-[color:var(--ink-soft)] uppercase tracking-widest">Gamet / Iqama</span>
            <span className="text-6xl font-medium tabular-nums text-[color:var(--accent)] leading-[1.08] pb-1">
              {fmt(iqamaTime, config.tz)}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
