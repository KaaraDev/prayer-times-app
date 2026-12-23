import { Fragment } from "react";
import { FitLine } from "./FitLine";
import dayjs, { fmt } from "@/lib/time";

// Titel sind "Türkisch\nDeutsch". Die Sprache muss je Zeile stimmen, weil
// text-transform: uppercase im Türkischen aus "i" ein "İ" macht (RAMADAN-BEGİNN).
const titleLines = (title) => title.split("\n").map((text, i) => ({ text, lang: i === 0 ? "tr" : "de" }));

// Gemeinsame Darstellung eines religiösen Tages (Bayram mit Zeiten oder Ankündigung)
export function SpecialDayPanel({ specialDay, tz, variant = "panel" }) {
  const { type, title, daysLeft, isToday, sabahDateTime, prayerDateTime, date } = specialDay;
  const countdown = isToday ? "Heute" : `Noch ${daysLeft} ${daysLeft === 1 ? "Tag" : "Tage"}`;
  const dateText = date ? dayjs(date).format("DD.MM.YYYY") : "";

  if (variant === "band") {
    return (
      <>
        <span className="text-3xl font-medium text-[color:var(--accent)] uppercase tracking-[0.15em]" style={{ hyphens: "none" }}>{titleLines(title).map(({ text, lang }, i) => <Fragment key={i}>{i > 0 && " · "}<span lang={lang}>{text}</span></Fragment>)}</span>
        {type === "eid" ? (
          <>
            <span className="text-3xl">Sabah <b className="tabular-nums">{fmt(sabahDateTime, tz)}</b></span>
            <span className="text-3xl text-[color:var(--accent)]">Bayram <b className="tabular-nums">{fmt(prayerDateTime, tz)}</b></span>
          </>
        ) : (
          <span className="text-3xl text-[color:var(--accent)]">{countdown}</span>
        )}
        <span className="text-3xl text-[color:var(--ink-soft)] tabular-nums">{dateText}</span>
      </>
    );
  }

  const lg = variant === "panelLg";
  return (
    <>
      <div className={`w-full font-medium text-[color:var(--accent)] uppercase ${lg ? "text-4xl mb-7 tracking-[0.08em]" : "text-3xl mb-5 tracking-[0.08em]"}`}>
        {titleLines(title).map(({ text, lang }, i) => <FitLine key={i} lang={lang}>{text}</FitLine>)}
      </div>
      <FitLine as="h4" className={`font-medium leading-tight text-[color:var(--ink)] ${lg ? "text-4xl mb-7" : "text-3xl mb-5"}`}>
        {type === "eid" ? (isToday ? "Heute ist Bayram" : `${countdown} bis Bayram / Eid`) : countdown}
      </FitLine>
      {type === "eid" && (
        <>
          <p className={`font-medium text-[color:var(--ink-soft)] uppercase tracking-[0.2em] ${lg ? "text-2xl mb-4" : "text-xl mb-3"}`}>Namazlar</p>
          <div className="w-full grid grid-cols-2 gap-6">
            <div className={`bg-[var(--surface-2)] rounded-[32px] border border-[color:var(--surface-border)] flex flex-col items-center ${lg ? "p-10" : "p-6"}`}>
              <p className={`font-semibold text-[color:var(--ink-soft)] uppercase tracking-widest ${lg ? "text-3xl mb-3" : "text-2xl mb-2"}`}>Sabah</p>
              <p className={`font-medium leading-none tabular-nums text-[color:var(--ink)] ${lg ? "text-7xl" : "text-6xl"}`}>{fmt(sabahDateTime, tz)}</p>
            </div>
            <div className={`bg-[var(--accent2-soft)] rounded-[32px] border border-[color:var(--accent2-soft)] flex flex-col items-center ${lg ? "p-10" : "p-6"}`}>
              <p className={`font-semibold text-[color:var(--accent2)] uppercase tracking-widest ${lg ? "text-3xl mb-3" : "text-2xl mb-2"}`}>Bayram</p>
              <p className={`font-medium leading-none tabular-nums text-[color:var(--accent-light)] ${lg ? "text-7xl" : "text-6xl"}`}>{fmt(prayerDateTime, tz)}</p>
            </div>
          </div>
        </>
      )}
      <p className={`text-[color:var(--ink-soft)] ${lg ? "mt-6 text-3xl" : "mt-4 text-2xl"}`}>{dateText}</p>
    </>
  );
}
