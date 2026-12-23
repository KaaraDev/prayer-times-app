import { FitLine } from "@/components/FitLine";
import { MoonPhase } from "@/components/MoonPhase";
import { WeatherBadge } from "@/components/WeatherBadge";
import { getDaylightPhase } from "@/lib/daylight";
import { getMoonPhaseName } from "@/lib/moon";
import { LABELS, PRAYER_ORDER } from "@/lib/prayerTimes";
import dayjs, { fmt } from "@/lib/time";
import { HEIGHT, PANES, WIDTH, arcPath } from "./neubau/facade";
import { HallScreen, ImagePanel } from "./neubau/Panel";
import { Scenery } from "./neubau/Scenery";
import { getScene, showsImages, showsVerse } from "./neubau/scenes";
import { LOGO_SRC } from "./shared";

// Farben des Neubaus statt des gewählten Farbschemas: weißer Stein, türkises
// Glas, Gold von Umgang und Halbmond.
const COLORS = {
  "--ink": "#ffffff",
  "--ink-soft": "#dcebf0",
  "--gold": "#ffd27a",
  "--glass-lit": "#8ef3ee",
  "--on-lit": "#032a30",
};

const TEXT_SHADOW = { textShadow: "0 2px 12px rgba(3,19,31,0.55)" };

// Die geplante Moschee aus wechselnden Blickwinkeln, im Licht der jeweiligen
// Tageszeit; darunter die sechs Zeiten in den Fenstern ihrer Fassade. Uhr,
// Countdown und Zeiten stehen immer an derselben Stelle. Für den Raspberry Pi 4
// gebaut: alles Räumliche ist vorab gerendert, hier gibt es weder WebGL noch
// Weichzeichner noch Dauer-Animationen.
export function NeubauLayout({ view }) {
  const images = view.sidePanelImages;
  const scene = getScene({ now: view.now, upcoming: view.upcoming, hasImages: images.length > 0 });
  const overlay = (name) => {
    if (name === "innen") return <HallScreen view={view} open={showsVerse(scene)} />;
    if (name === "kultur" && images.length > 0) return <ImagePanel images={images} open={showsImages(scene)} />;
    return null;
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#04141c]">
      <div
        className="relative shrink-0 overflow-hidden text-[color:var(--ink)]"
        style={{ ...COLORS, width: WIDTH, height: HEIGHT, fontFamily: "Geist, var(--font-sans)" }}
      >
        <Scenery view={scene.view} phase={getDaylightPhase(view.now, view.times)} overlay={overlay} />
        <FacadeLight activeKey={view.currentPrayerKey} nextKey={view.highlightedNextKey} progress={view.progressPct} />
        <ClockBlock view={view} />
        <DateBlock view={view} />
        <PrayerWindows view={view} />
      </div>
    </div>
  );
}

// Der Fortschritt bis zum nächsten Gebet als goldene Linie im Dachbogen, das
// erleuchtete Fenster des aktuellen und der Goldrahmen des nächsten Gebets
function FacadeLight({ activeKey, nextKey, progress }) {
  const active = PANES[PRAYER_ORDER.indexOf(activeKey)];
  const next = PANES[PRAYER_ORDER.indexOf(nextKey)];
  const done = progress.toFixed(1); // Zehntel genügen, so wird nur selten neu gezeichnet

  return (
    <svg className="absolute inset-0" width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <defs>
        <linearGradient id="neubauLit" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#c9fffb" />
          <stop offset="0.55" stopColor="#8ef3ee" />
          <stop offset="1" stopColor="#4fd3d6" />
        </linearGradient>
      </defs>
      <path d={arcPath(8)} fill="none" stroke="#03131f" strokeOpacity="0.45" strokeWidth="12" />
      <path d={arcPath(8)} fill="none" stroke="var(--gold)" strokeWidth="12" pathLength="100" strokeDasharray={`${done} 101`} />
      {active && <path d={active.path} fill="url(#neubauLit)" />}
      {next && <path d={next.path} fill="#ffd27a" fillOpacity="0.1" stroke="var(--gold)" strokeWidth="8" strokeLinejoin="round" />}
    </svg>
  );
}

function ClockBlock({ view }) {
  const { config, now, upcoming, remaining } = view;
  const side = getSideTime(view);

  return (
    <div className="absolute left-[60px] top-[36px] w-[930px] whitespace-nowrap" style={TEXT_SHADOW}>
      <div className="flex h-[64px] items-center gap-5">
        <img src={LOGO_SRC} alt="" className="h-[54px] w-auto shrink-0 object-contain" />
        <FitLine as="h1" className="text-[46px] font-semibold leading-[64px]">{config.name}</FitLine>
      </div>

      <div className="mt-[18px] flex items-baseline font-semibold leading-none tabular-nums">
        <span className="-ml-[10px] text-[300px] leading-[250px] tracking-[-0.045em]">{now.format("HH:mm")}</span>
        <span className="ml-6 text-[88px] font-medium text-[color:var(--glass-lit)]">{now.format("ss")}</span>
      </div>

      <div className="mt-[44px] flex items-end justify-between gap-6">
        <div>
          <p className="text-[44px] font-medium leading-none text-[color:var(--gold)]">
            Noch bis <span className="font-semibold">{LABELS[upcoming.key].tr}</span>
          </p>
          <p className="mt-[16px] text-[152px] font-semibold leading-[122px] tracking-[-0.03em] tabular-nums">{remaining}</p>
        </div>
        {side && (
          <div className="pr-[14px]">
            <p className="text-[36px] font-medium leading-none">{side.label}</p>
            <p className="mt-[18px] text-[92px] font-semibold leading-[78px] tracking-[-0.04em] tabular-nums">{fmt(side.time, config.tz)}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// Neben dem Countdown: nachts bis Sonnenaufgang das Sabah-Gebet, sonst die
// Iqama, falls eine eingestellt ist
function getSideTime({ upcoming, showIqama, iqamaTime, nextSabahTime }) {
  if (upcoming.key === "sunrise" || (upcoming.key === "fajr" && !showIqama)) return { label: "Sabah / Farz", time: nextSabahTime };
  return showIqama ? { label: "Gamet / Iqama", time: iqamaTime } : null;
}

function DateBlock({ view }) {
  const { now, hijriText, specialDay, moonPhase, moonDesign, weather } = view;

  return (
    <div className="absolute right-[48px] top-[36px] w-[730px] text-right" style={TEXT_SHADOW}>
      <FitLine className="text-[54px] font-semibold leading-[64px]">{now.format("dddd, D. MMMM")}</FitLine>
      <FitLine className="text-[54px] font-semibold leading-[64px] text-[color:var(--gold)]">{hijriText}</FitLine>
      {specialDay ? (
        <SpecialDay specialDay={specialDay} tz={view.config.tz} />
      ) : (
        <div className="mt-[14px] flex items-center justify-end gap-10 whitespace-nowrap text-[42px] font-medium leading-none">
          <span className="flex items-center gap-4">
            <MoonPhase size={56} phase={moonPhase} variant={moonDesign} still />
            {getMoonPhaseName(moonPhase)}
          </span>
          <WeatherBadge weather={weather} iconSize="h-12 w-12" textSize="text-[42px]" />
        </div>
      )}
    </div>
  );
}

// Kandil oder Bayram an der Stelle von Mond und Wetter
function SpecialDay({ specialDay, tz }) {
  const { type, title, daysLeft, isToday, sabahDateTime, prayerDateTime } = specialDay;
  const countdown = isToday ? "heute" : `noch ${daysLeft} ${daysLeft === 1 ? "Tag" : "Tage"}`;

  return (
    <div className="mt-[10px] border-r-[6px] border-[color:var(--gold)] pr-5">
      <FitLine className="text-[44px] font-semibold leading-[50px]">
        {title.split("\n")[0]} <span className="font-medium text-[color:var(--ink-soft)]">· {countdown}</span>
      </FitLine>
      {type === "eid" && (
        <FitLine className="text-[40px] font-medium leading-[44px] tabular-nums">
          Sabah {fmt(dayjs(sabahDateTime), tz)} <span className="text-[color:var(--gold)]">· Bayram {fmt(dayjs(prayerDateTime), tz)}</span>
        </FitLine>
      )}
    </div>
  );
}

function PrayerWindows({ view }) {
  const { config, times, sabahTime, currentPrayerKey, highlightedNextKey } = view;

  return PRAYER_ORDER.map((key, i) => {
    const { left, width, top, bottom } = PANES[i];
    const active = key === currentPrayerKey;
    const color = active ? "var(--on-lit)" : key === highlightedNextKey ? "var(--gold)" : "var(--ink)";

    return (
      <div
        key={key}
        className="absolute flex flex-col items-center justify-center whitespace-nowrap text-center"
        style={{ left, width, top, height: bottom - top, color }}
      >
        <span className="text-[52px] font-semibold leading-[54px]">{LABELS[key].tr}</span>
        <span className="mt-[6px] text-[96px] font-bold leading-[94px] tracking-[-0.055em] tabular-nums">{fmt(times[key], config.tz)}</span>
        <span lang="de" className="mt-[8px] text-[34px] font-medium leading-[38px] opacity-85 tabular-nums">
          {key === "fajr" ? `Sabah ${fmt(sabahTime, config.tz)}` : LABELS[key].ar}
        </span>
      </div>
    );
  });
}
