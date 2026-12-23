import * as adhan from "adhan";
import dayjs, { addDays, atTime, fmt, formatCountdown, toIsoDate } from "./time";

export const PRAYER_ORDER = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];

export const LABELS = {
  fajr: { tr: "İmsak", ar: "Fajr" },
  sunrise: { tr: "Güneş", ar: "Shuruq" },
  dhuhr: { tr: "Öğle", ar: "Dhuhr" },
  asr: { tr: "İkindi", ar: "Asr" },
  maghrib: { tr: "Akşam", ar: "Maghrib" },
  isha: { tr: "Yatsı", ar: "Isha" },
};

// Das Fard des Morgengebets wird in der Moschee 45 Min. vor Sonnenaufgang gebetet.
export const SABAH_MINUTES_BEFORE_SUNRISE = 45;

const HHMM_RE = /^\d{2}:\d{2}$/;
const isCompleteRow = (row) => Boolean(row) && PRAYER_ORDER.every((k) => HHMM_RE.test(row[k]));

// Zeiten eines Kalendertags: aus dem Diyanet-Kalender, sonst selbst berechnet.
export function getTimesForDate(iso, { calendar, config }) {
  const row = calendar?.[iso];
  let base;
  if (isCompleteRow(row)) {
    base = (k) => atTime(iso, row[k], config.tz);
  } else {
    // adhan liest das Datum in der Browser-Zeitzone, daher lokal konstruieren
    const [y, m, d] = iso.split("-").map(Number);
    const computed = new adhan.PrayerTimes(
      new adhan.Coordinates(config.latitude, config.longitude),
      new Date(y, m - 1, d),
      adhan.CalculationMethod.Turkey()
    );
    base = (k) => dayjs(computed[k]);
  }
  return Object.fromEntries(PRAYER_ORDER.map((k) => [k, base(k).add(config.offsets[k] || 0, "minute")]));
}

// Leitet aus der aktuellen Uhrzeit alles ab, was die Layouts über Gebete wissen müssen.
export function getPrayerState({ now, calendar, config }) {
  const today = toIsoDate(now);
  const times = getTimesForDate(today, { calendar, config });

  const nextKey = PRAYER_ORDER.find((k) => times[k].isAfter(now));
  const tomorrow = nextKey ? null : getTimesForDate(addDays(today, 1), { calendar, config });
  const upcoming = nextKey
    ? { key: nextKey, t: times[nextKey], isTomorrow: false }
    : { key: "fajr", t: tomorrow.fajr, isTomorrow: true };

  // Zwischen Mitternacht und İmsak läuft noch das Yatsı des Vortags
  const currentKey = PRAYER_ORDER.findLast((k) => !times[k].isAfter(now));
  const current = currentKey
    ? { key: currentKey, start: times[currentKey] }
    : { key: "isha", start: getTimesForDate(addDays(today, -1), { calendar, config }).isha };

  const sabahOf = ({ sunrise }) => sunrise.subtract(SABAH_MINUTES_BEFORE_SUNRISE, "minute");
  const sabahTime = sabahOf(times);
  const iqamaOffset = config.iqama[upcoming.key];
  const elapsed = now.diff(current.start) / upcoming.t.diff(current.start);

  return {
    times,
    upcoming,
    current,
    // nur hervorheben, wenn das nächste Gebet in der heutigen Zeitleiste steht
    highlightedNextKey: upcoming.isTomorrow ? null : upcoming.key,
    currentLabel: upcoming.key === "sunrise" ? "Sabah" : LABELS[current.key].tr,
    remaining: formatCountdown(upcoming.t.diff(now)),
    progressPct: Math.min(100, Math.max(0, elapsed * 100)),
    sabahTime,
    nextSabahTime: tomorrow ? sabahOf(tomorrow) : sabahTime, // nach Yatsı schon das von morgen
    iqamaTime: upcoming.key === "sunrise" ? sabahTime : upcoming.t.add(iqamaOffset || 0, "minute"),
    // Ohne eigene Iqama-Zeit wird stattdessen ein Vers/Hadith gezeigt
    showIqama: upcoming.key === "sunrise" || iqamaOffset !== 0,
  };
}

// "Beginn um 14:15 Uhr" bzw. "Morgen um 06:16 Uhr" (kurz genug für eine Zeile)
export const startText = (upcoming, tz) => `${upcoming.isTomorrow ? "Morgen" : "Beginn"} um ${fmt(upcoming.t, tz)} Uhr`;
