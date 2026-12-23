import { motion } from "framer-motion";
import { ContentBand } from "@/components/ContentBand";
import { FitLine } from "@/components/FitLine";
import { MoonPhase } from "@/components/MoonPhase";
import { WeatherIcon } from "@/components/WeatherIcon";
import { getMoonPhaseName } from "@/lib/moon";
import { LABELS, PRAYER_ORDER, startText } from "@/lib/prayerTimes";
import { GLASS } from "@/lib/themes";
import { fmt } from "@/lib/time";
import { MihrabBackground } from "./MihrabBackground";
import { LOGO_SRC } from "./shared";

const FITTED_TITLE_STYLE = {
  fontSize: 45,
  lineHeight: 1.08,
  overflowWrap: "anywhere",
};

// Umriss einer Moschee-Nische (Mihrab-Bogen)
const ARCH_PATH = "M 8 128 L 8 52 Q 10 12 50 5 Q 90 12 92 52 L 92 128 Z";

// Mihrab-Layout: vertikale Gebetsliste + Moschee-Nische mit wanderndem Licht
export function MihrabLayout({ view }) {
  const {
    config, now, hijriText, times, upcoming, currentPrayerKey, highlightedNextKey,
    remaining, progressPct, moonDesign, moonPhase, weather, mihrabBg,
  } = view;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <MihrabBackground bgStyle={mihrabBg} />
      <div className="relative z-10 h-full w-full p-8 grid grid-cols-12 gap-8">
        {/* LINKS: vertikale Gebetsliste */}
        <aside className={`col-span-4 rounded-[40px] ${GLASS} border-l-[color:var(--accent2)] border-l-8 p-7 flex flex-col`}>
          <div className="flex items-center gap-4 mb-5 shrink-0">
            <img src={LOGO_SRC} alt="Moschee Logo" className="h-12 w-auto object-contain" />
            <div className="min-w-0 flex-1">
              <h1
                className="font-medium uppercase tracking-tight max-w-full whitespace-normal"
                style={FITTED_TITLE_STYLE}
              >
                {config.name}
              </h1>
              <span className="text-3xl text-[color:var(--accent2)] font-bold leading-tight">{now.format("dddd, DD. MMMM")}</span>
            </div>
          </div>

          <div className="flex-1 flex flex-col gap-3 min-h-0">
            {PRAYER_ORDER.map((k, i) => {
              const active = currentPrayerKey === k;
              const isNext = highlightedNextKey === k;
              let rowCls = "bg-[var(--surface-2)] border-[color:var(--surface-border)] text-[color:var(--ink)]";
              let dot = "var(--accent)";
              if (active) {
                rowCls = "bg-[var(--accent-strong)] border-[color:var(--accent-light)] text-black shadow-[0_0_45px_var(--accent-glow)]";
                dot = "#000000";
              } else if (isNext) {
                rowCls = "bg-[var(--surface-2)] border-[color:var(--next)] text-[color:var(--next)]";
                dot = "var(--next)";
              }
              return (
                <motion.div
                  key={k}
                  initial={{ opacity: 0, x: -28 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: i * 0.07 }}
                  className={`flex-1 rounded-2xl border-2 px-5 py-2 flex items-center justify-between overflow-visible ${rowCls}`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <motion.span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ background: dot }}
                      animate={active ? { scale: [1, 1.5, 1], opacity: [0.7, 1, 0.7] } : { scale: 1, opacity: 1 }}
                      transition={active ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }}
                    />
                    <div className="flex flex-col min-w-0 overflow-visible">
                      <span lang="tr" className="text-6xl font-medium uppercase tracking-tight leading-[1.08] whitespace-nowrap overflow-visible pb-1">{LABELS[k].tr}</span>
                      <span lang="de" className={`text-3xl uppercase leading-[1.08] pb-0.5 ${active ? "text-black/70" : "text-[color:var(--ink-soft)]"}`}>{LABELS[k].ar}</span>
                    </div>
                  </div>
                  <span className="text-7xl font-medium tabular-nums tracking-tight leading-[1.05] pb-1">{fmt(times[k], config.tz)}</span>
                </motion.div>
              );
            })}
          </div>
        </aside>

        {/* RECHTS: Uhr, Nische, Inhalts-Band */}
        <main className="col-span-8 flex flex-col gap-6 min-h-0">
          {/* Uhr + Mond */}
          <div className="flex items-center justify-between gap-8 shrink-0">
            <div className="flex items-center gap-6 min-w-0">
              <MoonPhase size={170} phase={moonPhase} variant={moonDesign} />
              <div className="flex flex-col min-w-0">
                <span className="text-3xl uppercase tracking-[0.2em] text-[color:var(--ink-soft)]" lang="de">{getMoonPhaseName(moonPhase)}</span>
                <FitLine className="text-6xl font-medium text-[color:var(--accent)] leading-tight">{hijriText}</FitLine>
              </div>
            </div>
            <div className="shrink-0 text-9xl font-medium tabular-nums leading-[1.05] flex items-baseline drop-shadow-[0_0_24px_var(--accent-glow)] pb-1">
              {now.format("HH:mm")}
              <span className="text-5xl text-[color:var(--accent)] ml-3 opacity-90">{now.format("ss")}</span>
            </div>
          </div>

          {/* Mihrab-Nische */}
          <div className="flex-1 relative flex items-center justify-center min-h-0">
            <div className="relative h-full" style={{ aspectRatio: "100 / 130" }}>
              <svg viewBox="0 0 100 130" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <defs>
                  <linearGradient id="archGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style={{ stopColor: "var(--accent)" }} />
                    <stop offset="100%" style={{ stopColor: "var(--accent-strong)" }} />
                  </linearGradient>
                </defs>
                <path d={ARCH_PATH} fill="var(--surface)" stroke="url(#archGrad)" strokeWidth="1.2" />
                <motion.path
                  d={ARCH_PATH}
                  fill="none"
                  stroke="var(--accent-light)"
                  strokeWidth="1.8"
                  pathLength={1}
                  strokeDasharray="0.08 0.92"
                  animate={{ strokeDashoffset: [0, -1] }}
                  transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                  style={{ filter: "drop-shadow(0 0 3px var(--accent))" }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6" style={{ paddingTop: "13%" }}>
                <p className="text-[color:var(--accent)] text-2xl font-medium tracking-[0.3em] uppercase mb-3">Nächstes Gebet</p>
                <h2 className="text-8xl font-medium leading-[1.08] tracking-tight pb-1">{LABELS[upcoming.key].tr}</h2>
                <p className="text-4xl text-[color:var(--accent-light)] uppercase tracking-widest leading-[1.1] mt-3 pb-1" lang="de">{LABELS[upcoming.key].ar}</p>
                <p className="text-[9rem] font-medium tabular-nums tracking-tighter leading-[1.05] mt-5 whitespace-nowrap pb-2">{remaining}</p>
                <div className="w-[78%] h-6 rounded-full bg-[var(--surface-2)] border border-[color:var(--surface-border)] overflow-hidden mt-7">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--accent-strong)] to-[var(--accent)] shadow-[0_0_20px_var(--accent-glow)]"
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                  />
                </div>
                <p className="text-3xl text-[color:var(--ink-soft)] italic mt-5">
                  {startText(upcoming, config.tz)}
                </p>
              </div>
            </div>
            {weather && <Weather weather={weather} />}
          </div>

          {/* Inhalts-Band */}
          <div className={`shrink-0 rounded-[30px] ${GLASS} px-8 py-5 flex items-center justify-center text-center overflow-visible`} style={{ minHeight: "19%" }}>
            <ContentBand view={view} maxQuoteSize="2rem" refSize="text-xl" />
          </div>
        </main>
      </div>
    </div>
  );
}

// Wetter rechts neben der Nische
function Weather({ weather: { kind, night, temp, text, range } }) {
  return (
    <div className="absolute right-0 top-1/2 flex w-[330px] -translate-y-1/2 flex-col items-center whitespace-nowrap text-center">
      <WeatherIcon kind={kind} night={night} className="h-[180px] w-[180px]" />
      <span className="mt-2 text-8xl font-medium leading-none tabular-nums">{temp}</span>
      <FitLine lang="de" className="mt-4 text-4xl font-medium leading-tight text-[color:var(--accent)]">{text}</FitLine>
      {range && <span className="mt-2 text-3xl leading-tight text-[color:var(--ink-soft)] tabular-nums">↑{range.max} ↓{range.min}</span>}
    </div>
  );
}
