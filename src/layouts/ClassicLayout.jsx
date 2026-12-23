import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Quote } from "lucide-react";
import { AmbientParticles } from "@/components/AmbientParticles";
import { FitLine } from "@/components/FitLine";
import { FajrAnalogClock } from "@/components/FajrAnalogClock";
import { MoonPhase } from "@/components/MoonPhase";
import { SpecialDayPanel } from "@/components/SpecialDayPanel";
import { WeatherIcon } from "@/components/WeatherIcon";
import { Card, CardContent } from "@/components/ui/card";
import { getMoonPhaseName } from "@/lib/moon";
import { LABELS, PRAYER_ORDER, startText } from "@/lib/prayerTimes";
import { GLASS } from "@/lib/themes";
import { fmt } from "@/lib/time";
import { LOGO_SRC } from "./shared";

const IMAGE_DURATION_MS = 60 * 1000;

// Klassisches Layout, das Haupt-Layout. Es wird aus der Entfernung gelesen:
// große Schrift, und außer dem Vers/Hadith darf kein Text umbrechen.
export function ClassicLayout({ view }) {
  const showImages = view.sidePanelImages.length > 0;
  // Bayram mit Titel, Countdown, zwei Zeiten und Datum braucht jeden Pixel
  const sidePadding = showImages ? "p-4" : view.specialDay ? "p-8" : "p-12";

  return (
    <div className="relative h-full w-full p-8 flex flex-col justify-between">
      <AmbientParticles />
      <Header view={view} />
      <main className="grid grid-cols-12 gap-8 flex-[7] min-h-0 my-4">
        <CountdownCard view={view} />
        <Card className={`col-span-4 rounded-[55px] ${GLASS} ${sidePadding} flex flex-col justify-between border-t-[color:var(--accent)] border-t-8 overflow-hidden h-full`}>
          {showImages ? <ImageSlideshow images={view.sidePanelImages} /> : <CommunityPanel view={view} />}
        </Card>
      </main>
      <PrayerTimeline view={view} />
    </div>
  );
}

function Header({ view }) {
  const { config, now, weather } = view;

  return (
    <header className="flex gap-10 items-center justify-between shrink-0">
      <div className="flex flex-col gap-2 flex-1 min-w-0">
        <div className="flex items-center gap-6">
          <motion.img
            src={LOGO_SRC}
            alt="Moschee Logo"
            className="h-14 w-auto object-contain"
            initial={{ opacity: 0, y: -24, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          />

          <motion.h1
            className="flex-1 min-w-0 text-[64px] font-medium tracking-tight uppercase leading-none drop-shadow-lg"
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.1 }}
          >
            <FitLine>{config.name}</FitLine>
          </motion.h1>
        </div>
        <div className="-mt-8 flex items-center gap-6 whitespace-nowrap">
          <motion.span
            className="text-5xl text-[color:var(--accent)] font-bold mt-6"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.25 }}
          >
            {now.format("dddd, DD. MMMM")}
          </motion.span>
          {weather && (
            <motion.div
              className="mt-6 flex-1 min-w-0"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: "easeOut", delay: 0.4 }}
            >
              <Weather weather={weather} />
            </motion.div>
          )}
        </div>
      </div>

      <motion.div
        className="-mt-8 shrink-0 flex flex-col items-end"
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.7, ease: "easeOut", delay: 0.15 }}
      >
        <div className="text-[10rem] font-medium tabular-nums leading-none flex items-baseline drop-shadow-2xl">
          {now.format("HH:mm")}
          <span className="text-6xl text-[color:var(--accent)] font-medium ml-6 tracking-[0.1em] opacity-90">{now.format("ss")}</span>
        </div>
      </motion.div>
    </header>
  );
}

// Symbol, Temperatur, Wetter oder Vorhersage, Höchst- und Tiefstwert des Tages
function Weather({ weather: { kind, night, temp, text, range } }) {
  return (
    <FitLine className="text-[40px] font-medium leading-[48px]">
      <span className="flex h-16 items-center gap-4">
        <WeatherIcon kind={kind} night={night} className="h-[80px] w-[80px]" />
        <span className="text-5xl font-bold tabular-nums">{temp}</span>
        <span lang="de">{text}</span>
        {range && (
          <span className="ml-3 text-[color:var(--ink-soft)] tabular-nums">
            ↑{range.max} ↓{range.min}
          </span>
        )}
      </span>
    </FitLine>
  );
}

function CountdownCard({ view }) {
  const { config, upcoming, remaining, progressPct, nextSabahTime, hijriText, moonDesign, moonPhase } = view;

  return (
    <Card className={`col-span-8 rounded-[55px] ${GLASS} border-t-[color:var(--accent)] border-t-8 flex flex-col`}>
      <CardContent className="relative p-12 h-full flex flex-col justify-between overflow-hidden">
        <div>
          <p className="text-[color:var(--accent)] text-2xl font-medium tracking-[0.3em] uppercase mb-6 flex items-center gap-4">
            <span className="w-14 h-1.5 bg-[var(--accent)]" /> Nächstes Gebet
          </p>
          <h2 className="text-[6rem] font-medium leading-none tracking-tighter whitespace-nowrap">
            {LABELS[upcoming.key].tr} <span className="text-[color:var(--ink-soft)] font-thin text-[inherit] mx-4">/</span> <span className="text-[color:var(--accent-light)] text-[inherit]">{LABELS[upcoming.key].ar}</span>
          </h2>
          <p className="whitespace-nowrap text-5xl font-bold text-[color:var(--ink-soft)] mt-3 tracking-tight italic">
            {startText(upcoming, config.tz)}
          </p>
        </div>

        <div className="absolute top-6 right-10 z-10 w-[42%] max-w-[340px] flex flex-col items-center justify-center gap-3 bg-[var(--surface-2)] px-6 py-4 rounded-[40px] border border-[color:var(--surface-border)] shadow-inner">
          <FajrAnalogClock size={140} time={nextSabahTime} tz={config.tz} />
          <div className="flex flex-col items-center text-center text-[color:var(--accent)] min-w-0">
            <span className="text-2xl font-semibold uppercase tracking-[0.08em] text-[color:var(--ink)] mb-1">Sabah / Fajr Farz</span>
            <span className="text-5xl font-medium leading-tight tabular-nums">{fmt(nextSabahTime, config.tz)}</span>
          </div>
        </div>

        <div className="flex justify-between items-end gap-8">
          <div className="flex-1 min-w-0">
            <p lang="de" className="text-[color:var(--ink-soft)] text-2xl font-medium mt-4 mb-3 uppercase tracking-widest">Verbleibend</p>
            <p className="text-[8rem] font-medium tabular-nums tracking-tighter leading-none">{remaining}</p>
            <div className="h-7 w-full bg-[var(--surface-2)] rounded-full mt-8 overflow-hidden border border-[color:var(--surface-border)] p-1 shadow-inner">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                className="relative h-full overflow-hidden bg-gradient-to-r from-[var(--accent-strong)] to-[var(--accent)] rounded-full shadow-[0_0_40px_var(--accent-glow)]"
              >
                <motion.div
                  className="absolute inset-y-0 w-1/3"
                  style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)" }}
                  animate={{ x: ["-120%", "220%"] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                />
              </motion.div>
            </div>
          </div>

          {/* Datum in eigener Zeile über die volle Breite, damit auch
              "30 Cemaziyelevvel 1448" groß und ohne Umbruch hineinpasst */}
          <div className="w-[560px] shrink-0 flex flex-col gap-2 bg-[var(--surface-2)] px-7 py-4 rounded-[35px] border border-[color:var(--surface-border)] shadow-xl">
            <div className="flex items-center justify-center gap-6">
              <motion.div
                className="shrink-0"
                animate={{
                  y: [0, -6, 0],
                  filter: [
                    "drop-shadow(0 0 8px var(--accent-glow))",
                    "drop-shadow(0 0 20px var(--accent-glow))",
                    "drop-shadow(0 0 8px var(--accent-glow))",
                  ],
                }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              >
                <MoonPhase size={100} phase={moonPhase} variant={moonDesign} />
              </motion.div>
              <span className="text-4xl font-medium uppercase tracking-[0.1em] whitespace-nowrap text-[color:var(--ink-soft)]" lang="de">
                {getMoonPhaseName(moonPhase)}
              </span>
            </div>
            <FitLine className="text-[44px] font-medium leading-tight text-center text-[color:var(--accent)]">{hijriText}</FitLine>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Eigene Bilder statt der "Aktuell"-Box, wechselnd im Minutentakt
function ImageSlideshow({ images }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (images.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % images.length), IMAGE_DURATION_MS);
    return () => clearInterval(id);
  }, [images.length]);

  const image = images[index % images.length];
  return (
    <div className="relative w-full h-full rounded-[40px] overflow-hidden bg-[var(--surface-2)]">
      <AnimatePresence mode="wait">
        <motion.img
          key={image.id}
          src={image.src}
          alt=""
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="absolute inset-0 w-full h-full object-contain"
        />
      </AnimatePresence>
    </div>
  );
}

// Aktuelles Gebet, darunter religiöser Tag, Vers/Hadith oder Iqama-Zeit
function CommunityPanel({ view }) {
  const {
    config, specialDay, currentPrayerKey, currentStart, currentLabel, quote, quoteFontSize, showIqama, iqamaTime,
  } = view;

  return (
    <>
      {!specialDay && (
        <div className="shrink-0">
          <p className="text-[color:var(--accent)] text-2xl font-medium tracking-[0.3em] uppercase mb-2">Aktuell</p>
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="min-w-0 text-4xl font-medium leading-tight italic truncate">
              {currentLabel} <span className="text-[color:var(--ink-soft)] text-2xl">/ {LABELS[currentPrayerKey].ar}</span>
            </h3>
            <p className="shrink-0 text-right text-[28px] font-bold text-[color:var(--accent)] tabular-nums">
              Seit {fmt(currentStart, config.tz)}
            </p>
          </div>
        </div>
      )}

      <div className={`${specialDay ? "" : "mt-6"} bg-[var(--surface-2)] rounded-[45px] p-6 text-center border border-[color:var(--surface-border)] shadow-inner flex flex-col justify-center items-center overflow-hidden flex-1 min-h-0`}>
      <AnimatePresence mode="wait">
        {specialDay ? (
          <motion.div
            key="special"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="w-full h-full flex flex-col items-center justify-center text-center px-4"
          >
            <SpecialDayPanel specialDay={specialDay} tz={config.tz} variant={specialDay.type === "eid" ? "panel" : "panelLg"} />
          </motion.div>
        ) : !showIqama ? (
          <motion.div
            key="ayah"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="w-full flex flex-col items-center justify-center"
            style={{ hyphens: "auto", wordBreak: "break-word" }}
          >
            <Quote className="h-10 w-10 text-[color:var(--accent)] mb-4 opacity-30 shrink-0" />
            <p
              lang="de"
              className="font-medium text-[color:var(--ink)] italic leading-[1.2] px-4 text-center antialiased"
              style={{
                fontSize: quoteFontSize,
                transition: "font-size 0.3s ease"
              }}
            >
              "{quote.text}"
            </p>
            <FitLine lang="de" className="mt-4 text-xl text-center text-[color:var(--accent)] font-medium uppercase tracking-wider shrink-0 opacity-70">
              {quote.ref}
            </FitLine>
          </motion.div>
        ) : (
          <motion.div
            key="iqama"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="flex flex-col items-center"
          >
            <Clock className="h-12 w-12 text-[color:var(--accent)] mb-4 opacity-70" />
            <p className="text-2xl font-medium text-[color:var(--ink-soft)] uppercase tracking-widest mb-2">
              Gamet / Iqama
            </p>
            <p className="text-[7.5rem] font-medium tabular-nums leading-none">
              {fmt(iqamaTime, config.tz)}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </>
  );
}

function PrayerTimeline({ view }) {
  const { config, theme, times, currentPrayerKey, highlightedNextKey } = view;

  return (
    <footer className="grid grid-cols-6 gap-6 flex-[3] min-h-0 mt-4 mb-2">
      {PRAYER_ORDER.map((k) => {
        const active = currentPrayerKey === k;

        const isNext = highlightedNextKey === k;
        const useDarkerTimelineText = theme.id === "turquoise" && !active && !isNext;

        // Logik für die dynamischen Klassen
        let statusClasses = `bg-[var(--surface-2)] border-transparent opacity-90 ${useDarkerTimelineText ? "text-[#021b19]" : "text-[color:var(--ink)]"}`; // Standard (Vergangen/Zukünftig)

        if (active) {
          statusClasses = "bg-[var(--accent-strong)] border-[color:var(--accent-light)] shadow-[0_0_80px_var(--accent-glow)] scale-110 z-20 text-black";
        } else if (isNext) {
          // Hervorhebung für das nächste Gebet
          statusClasses = "bg-[var(--next)] border-[color:var(--next-border)] shadow-[0_0_60px_var(--next-glow)] z-10 text-[color:var(--next-ink)]";
        }

        return (
          <div
            key={k}
            className={`rounded-[45px] p-8 border-4 transition-all duration-700 flex flex-col justify-center items-center text-center ${statusClasses}`}
          >
            <div className="flex flex-col mb-4">
              <span lang="tr" className="text-4xl font-medium uppercase tracking-tighter leading-none">
                {LABELS[k].tr}
              </span>
              <span lang="de" className={`text-2xl font-bold opacity-70 uppercase leading-none mt-2 ${active ? "text-black" : isNext ? "text-[color:var(--next-ink)]" : useDarkerTimelineText ? "text-[#021b19]" : "text-[color:var(--ink-soft)]"}`}>
                {LABELS[k].ar}
              </span>
            </div>
            <p className={`text-[5.5rem] font-medium tabular-nums leading-none tracking-tighter ${active ? "text-black" : isNext ? "text-[color:var(--next-ink)]" : useDarkerTimelineText ? "text-[#021b19]" : "text-[color:var(--ink)]"}`}>
              {fmt(times[k], config.tz)}
            </p>
          </div>
        );
      })}
    </footer>
  );
}
