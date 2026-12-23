import { memo } from "react";
import { motion } from "framer-motion";
import { FitLine } from "@/components/FitLine";
import { SidePanelContent } from "@/components/SidePanelContent";
import { WeatherBadge } from "@/components/WeatherBadge";
import { LABELS, PRAYER_ORDER, startText } from "@/lib/prayerTimes";
import { GLASS } from "@/lib/themes";
import { fmt } from "@/lib/time";
import { LOGO_SRC } from "./shared";

// Animierter Hintergrund: geometrisches Muster, driftende Lichtkugeln, funkelnde Sterne
const STARS = [
  [12, 18], [24, 70], [40, 30], [58, 14], [70, 60], [82, 28],
  [88, 75], [18, 48], [50, 82], [34, 55], [66, 40], [92, 52],
];

const AnimatedBackground = memo(function AnimatedBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* geometrisches Muster */}
      <svg className="absolute inset-0 h-full w-full text-[color:var(--accent)]" style={{ opacity: 0.06 }} aria-hidden="true">
        <defs>
          <pattern id="auroraGeo" width="84" height="84" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="currentColor" strokeWidth="1.1">
              <rect x="22" y="22" width="40" height="40" />
              <rect x="22" y="22" width="40" height="40" transform="rotate(45 42 42)" />
              <circle cx="42" cy="42" r="5" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#auroraGeo)" />
      </svg>

      {/* driftende Lichtkugeln */}
      <motion.div
        className="absolute rounded-full blur-3xl"
        style={{ width: 806, height: 806, top: "-10%", left: "-8%", background: "radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)" }}
        animate={{ x: [0, 60, 0], y: [0, 40, 0], scale: [1, 1.15, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute rounded-full blur-3xl"
        style={{ width: 730, height: 730, bottom: "-12%", right: "-6%", background: "radial-gradient(circle, var(--accent2-soft) 0%, transparent 70%)" }}
        animate={{ x: [0, -50, 0], y: [0, -30, 0], scale: [1, 1.2, 1] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute rounded-full blur-3xl"
        style={{ width: 576, height: 576, top: "28%", left: "52%", background: "radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)" }}
        animate={{ x: [0, -40, 30, 0], y: [0, 30, -20, 0], scale: [1, 1.1, 0.95, 1] }}
        transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* funkelnde Sterne */}
      {STARS.map(([x, y], i) => (
        <motion.div
          key={i}
          className="absolute rounded-full bg-[color:var(--ink)]"
          style={{ width: 4, height: 4, left: `${x}%`, top: `${y}%` }}
          animate={{ opacity: [0.1, 0.7, 0.1], scale: [0.8, 1.3, 0.8] }}
          transition={{ duration: 3 + (i % 4), repeat: Infinity, delay: i * 0.4, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
});

// Aurora-Layout: aufwändigstes, am stärksten animiertes Design
export function AuroraLayout({ view }) {
  const {
    config, now, times, upcoming, currentPrayerKey, highlightedNextKey, remaining, progressPct, weather,
  } = view;

  const RING_R = 88;
  const C = 2 * Math.PI * RING_R;
  const dashoffset = C * (1 - progressPct / 100);
  // Winkel des Fortschritts-Kopfes; die -90°-Drehung übernimmt die Gruppe unten
  const ang = ((360 * progressPct) / 100) * (Math.PI / 180);
  const dotX = 100 + RING_R * Math.cos(ang);
  const dotY = 100 + RING_R * Math.sin(ang);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <AnimatedBackground />
      <div className="relative z-10 h-full w-full p-10 flex flex-col gap-6">
        {/* KOPF */}
        <header className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-5">
            <img src={LOGO_SRC} alt="Moschee Logo" className="h-16 w-auto object-contain drop-shadow-[0_0_20px_var(--accent-glow)]" />
            <div className="flex flex-col min-w-0">
              <FitLine as="h1" className="max-w-[1050px] text-6xl font-medium uppercase tracking-tight leading-none">{config.name}</FitLine>
              <div className="flex items-center gap-4 mt-2">
                <span className="text-3xl text-[color:var(--accent2)] font-bold">{now.format("dddd, DD. MMMM")}</span>
                {weather && <WeatherBadge weather={weather} iconSize="h-7 w-7" textSize="text-2xl" />}
              </div>
            </div>
          </div>
          <div className="text-8xl font-medium tabular-nums leading-none flex items-baseline drop-shadow-[0_0_30px_var(--accent-glow)]">
            {now.format("HH:mm")}
            <span className="text-4xl text-[color:var(--accent)] ml-3 opacity-90">{now.format("ss")}</span>
          </div>
        </header>

        {/* MITTE */}
        <div className="flex-1 flex items-center gap-10 min-h-0">
          {/* Schwebender Ring mit leuchtendem Punkt */}
          <motion.div
            className="relative shrink-0"
            style={{ width: 518, height: 518 }}
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          >
            <svg viewBox="0 0 200 200" className="w-full h-full">
              <defs>
                <linearGradient id="auroraRing" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" style={{ stopColor: "var(--accent-strong)" }} />
                  <stop offset="100%" style={{ stopColor: "var(--accent)" }} />
                </linearGradient>
              </defs>
              <g transform="rotate(-90 100 100)">
                <circle cx="100" cy="100" r={RING_R} fill="none" stroke="var(--surface-2)" strokeWidth="12" />
                <motion.circle
                  cx="100"
                  cy="100"
                  r={RING_R}
                  fill="none"
                  stroke="url(#auroraRing)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  initial={false}
                  animate={{ strokeDashoffset: dashoffset }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  style={{ filter: "drop-shadow(0 0 12px var(--accent-glow))" }}
                />
                <motion.circle
                  r="7"
                  fill="var(--accent-light)"
                  initial={false}
                  animate={{ cx: dotX, cy: dotY }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  style={{ filter: "drop-shadow(0 0 10px var(--accent))" }}
                />
              </g>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-12">
              <p className="text-[color:var(--accent)] text-xl font-medium tracking-[0.3em] uppercase mb-3">Nächstes Gebet</p>
              <h2 className="text-6xl font-medium leading-none tracking-tight">{LABELS[upcoming.key].tr}</h2>
              <p className="text-2xl text-[color:var(--accent-light)] uppercase tracking-widest mt-2" lang="de">{LABELS[upcoming.key].ar}</p>
              <motion.span
                className="mt-6 text-7xl font-medium tabular-nums tracking-tighter leading-none bg-clip-text text-transparent"
                style={{
                  backgroundImage: "linear-gradient(100deg, var(--ink) 0%, var(--ink) 35%, var(--accent) 50%, var(--ink) 65%, var(--ink) 100%)",
                  backgroundSize: "220% 100%",
                }}
                animate={{ backgroundPosition: ["140% 0%", "-40% 0%"] }}
                transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
              >
                {remaining}
              </motion.span>
              <p className="text-xl text-[color:var(--ink-soft)] italic mt-4">
                {startText(upcoming, config.tz)}
              </p>
            </div>
          </motion.div>

          {/* Seitenpanel */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className={`flex-1 h-full rounded-[45px] ${GLASS} border-t-[color:var(--accent2)] border-t-8 p-8 flex flex-col gap-5 min-h-0`}
          >
            <SidePanelContent view={view} moonSize={120} />
          </motion.div>
        </div>

        {/* ZEITLEISTE */}
        <footer className="flex items-stretch gap-4 shrink-0">
          {PRAYER_ORDER.map((k, i) => {
            const active = currentPrayerKey === k;
            const isNext = highlightedNextKey === k;
            let cls = "bg-[var(--surface-2)] border-[color:var(--surface-border)] text-[color:var(--ink)]";
            if (active) {
              cls = "bg-[var(--accent-strong)] border-[color:var(--accent-light)] text-black";
            } else if (isNext) {
              cls = "bg-[var(--surface-2)] border-[color:var(--next)] text-[color:var(--next)]";
            }
            const anim = active
              ? { opacity: 1, y: 0, boxShadow: ["0 0 0px var(--accent-glow)", "0 0 50px var(--accent-glow)", "0 0 0px var(--accent-glow)"] }
              : { opacity: 1, y: 0 };
            const trans = active
              ? { boxShadow: { duration: 2.6, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: 0.5, delay: i * 0.08 }, y: { duration: 0.5, delay: i * 0.08 } }
              : { duration: 0.5, delay: i * 0.08 };
            return (
              <motion.div
                key={k}
                initial={{ opacity: 0, y: 24 }}
                animate={anim}
                transition={trans}
                className={`flex-1 rounded-3xl border-2 px-3 py-4 flex flex-col items-center gap-1 ${cls}`}
              >
                <span lang="tr" className="text-xl font-medium uppercase tracking-wide leading-none">{LABELS[k].tr}</span>
                <span className="text-4xl font-medium tabular-nums leading-none">{fmt(times[k], config.tz)}</span>
                <span lang="de" className={`text-sm uppercase ${active ? "text-black/70" : "text-[color:var(--ink-soft)]"}`}>{LABELS[k].ar}</span>
              </motion.div>
            );
          })}
        </footer>
      </div>
    </div>
  );
}
