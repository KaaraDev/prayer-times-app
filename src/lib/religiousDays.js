import { addDays, atTime, daysBetween, weekday } from "./time";
import { SABAH_MINUTES_BEFORE_SUNRISE } from "./prayerTimes";

// Religiöse Tage (Bayrame mit Gebetszeiten + Kandil-/Sondertage als Ankündigung).
// Diese Werte sind nur der Startwert, bevor der Diyanet-Kalender geladen ist -
// siehe deriveReligiousDays() für die automatische Berechnung.
// type "eid" zeigt Sabah-/Bayram-Gebetszeit, type "day" zeigt nur einen Countdown.
// window = ab wie vielen Tagen vorher angekündigt wird.
export const DEFAULT_RELIGIOUS_DAYS = [
  { id: "regaib",   type: "day", date: "2025-12-25", title: "Regaib Kandili", window: 6 },
  { id: "mirac",    type: "day", date: "2026-01-15", title: "Miraç Kandili", window: 6 },
  { id: "berat",    type: "day", date: "2026-02-02", title: "Berat Kandili", window: 6 },
  { id: "ramazan",  type: "day", date: "2026-02-19", title: "Ramazan‑ı Şerif\nRamadan‑Beginn", window: 8 },
  { id: "kadir",    type: "day", date: "2026-03-16", title: "Kadir Gecesi\nLailat al‑Qadr", window: 6 },
  { id: "eid-fitr", type: "eid", date: "2026-03-20", title: "Ramazan Bayramı\nEid al‑Fitr", sabahTime: "05:35", prayerTime: "07:00", window: 8 },
  { id: "eid-adha", type: "eid", date: "2026-05-27", title: "Kurban Bayramı\nEid al‑Adha", sabahTime: "04:30", prayerTime: "06:30", window: 8 },
  { id: "hicri",    type: "day", date: "2026-06-16", title: "Hicri Yılbaşı\nIslam. Neujahr 1448", window: 6 },
  { id: "asure",    type: "day", date: "2026-06-25", title: "Aşure Günü", window: 6 },
  { id: "mevlid",   type: "day", date: "2026-08-24", title: "Mevlid Kandili", window: 6 },
];

// Hijri-Tag/Monat-Paare für die automatische Berechnung. Regaib hat keinen
// festen Tag (Nacht zum ersten Freitag im Recep) und wird separat berechnet.
//
// eve: Kandil-Nächte beginnen am Abend VOR dem Hijri-Tag, den der Kalender
// trägt. Diyanet datiert sie auf diesen Vorabend (Miraç = 27 Recep 1448 =
// 05.01.2027, begangen am 04.01.2027), also zeigt die Anzeige ihn auch so an.
const RELIGIOUS_DAY_RULES = [
  { id: "mirac",    type: "day", title: "Miraç Kandili", window: 6, hDay: 27, hMonth: "Recep", eve: true },
  { id: "berat",    type: "day", title: "Berat Kandili", window: 6, hDay: 15, hMonth: "Şaban", eve: true },
  { id: "ramazan",  type: "day", title: "Ramazan‑ı Şerif\nRamadan‑Beginn", window: 8, hDay: 1, hMonth: "Ramazan" },
  { id: "kadir",    type: "day", title: "Kadir Gecesi\nLailat al‑Qadr", window: 6, hDay: 27, hMonth: "Ramazan", eve: true },
  { id: "eid-fitr", type: "eid", title: "Ramazan Bayramı\nEid al‑Fitr", window: 8, hDay: 1, hMonth: "Şevval" },
  { id: "eid-adha", type: "eid", title: "Kurban Bayramı\nEid al‑Adha", window: 8, hDay: 10, hMonth: "Zilhicce" },
  { id: "hicri",    type: "day", title: "Hicri Yılbaşı\nIslam. Neujahr", window: 6, hDay: 1, hMonth: "Muharrem" },
  { id: "asure",    type: "day", title: "Aşure Günü", window: 6, hDay: 10, hMonth: "Muharrem" },
  { id: "mevlid",   type: "day", title: "Mevlid Kandili", window: 6, hDay: 12, hMonth: "Rebiulevvel", eve: true },
];

const HIJRI_DATE_RE = /^(\d+)\s+(.+?)\s+(\d+)$/;

// Baut aus dem geladenen Diyanet-Kalender (jeder Tag trägt sein Hijri-Datum,
// z.B. "12 Recep 1447") eine sortierte Liste { date, hDay, hMonth, hYear }.
function buildHijriIndex(calendar) {
  const rows = [];
  for (const [date, entry] of Object.entries(calendar || {})) {
    const m = entry?.hijri && HIJRI_DATE_RE.exec(entry.hijri.trim());
    if (!m) continue;
    rows.push({ date, hDay: parseInt(m[1], 10), hMonth: m[2], hYear: parseInt(m[3], 10) });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return rows;
}

// Von mehreren Vorkommen (der Kalender kann mehrere Jahre enthalten) das
// nächste bevorstehende wählen, sonst das letzte vergangene als Fallback.
function pickOccurrence(rows, todayIso) {
  return rows.find((r) => r.date >= todayIso) ?? rows.at(-1) ?? null;
}

// Regaib Kandili: Donnerstagabend vor dem ersten Freitag im Monat Recep.
function findRegaibDate(rows, todayIso) {
  const eves = rows
    .filter((r) => r.hDay === 1 && r.hMonth === "Recep")
    .map((r) => {
      const daysToFriday = (5 - weekday(r.date) + 7) % 7;
      return { date: addDays(r.date, daysToFriday - 1) };
    });
  return pickOccurrence(eves, todayIso)?.date ?? null;
}

// Sabah/Iqama-Zeit am Bayram: wie überall in der App 45 Min. vor Sonnenaufgang.
// Bayram-Gebetszeit: sinnvoller Startwert 30 Min. nach Sonnenaufgang - beides
// über die Einstellungen anpassbar, falls die Moschee eine andere Zeit ansetzt.
function eidTimesFromSunrise(sunrise) {
  if (!sunrise) return { sabahTime: null, prayerTime: null };
  const base = atTime("2000-01-01", sunrise);
  return {
    sabahTime: base.subtract(SABAH_MINUTES_BEFORE_SUNRISE, "minute").format("HH:mm"),
    prayerTime: base.add(30, "minute").format("HH:mm"),
  };
}

// Berechnet alle religiösen Tage frisch aus dem Diyanet-Kalender. Gibt null
// zurück, solange der Kalender noch nicht geladen ist.
export function deriveReligiousDays(calendar, todayIso) {
  const rows = buildHijriIndex(calendar);
  if (!rows.length) return null;

  const regaib = { id: "regaib", type: "day", title: "Regaib Kandili", window: 6, date: findRegaibDate(rows, todayIso) };

  const rest = RELIGIOUS_DAY_RULES.map(({ hDay, hMonth, eve, ...rule }) => {
    const occurrences = rows
      .filter((r) => r.hDay === hDay && r.hMonth === hMonth)
      .map((r) => (eve ? { ...r, date: addDays(r.date, -1) } : r));
    const picked = pickOccurrence(occurrences, todayIso);
    const date = picked?.date ?? null;
    const day = { ...rule, date };
    if (rule.id === "hicri" && picked) day.title = `${rule.title} ${picked.hYear}`;
    if (rule.type === "eid") Object.assign(day, eidTimesFromSunrise(calendar[date]?.sunrise));
    return day;
  });

  return [regaib, ...rest];
}

// Der Tag, der gerade angekündigt werden soll (oder null). Mit testDayId wird
// der gewählte Tag unabhängig vom Datum so angezeigt, als wäre er heute.
export function getSpecialDay({ days, todayIso, testDayId, tz }) {
  const build = (day, daysLeft, iso) => ({
    ...day,
    daysLeft,
    isToday: daysLeft === 0,
    sabahDateTime: day.sabahTime ? atTime(iso, day.sabahTime, tz) : null,
    prayerDateTime: day.prayerTime ? atTime(iso, day.prayerTime, tz) : null,
  });

  const testDay = testDayId && days.find((d) => d.id === testDayId);
  if (testDay) return build(testDay, 0, todayIso);

  let best = null;
  for (const day of days) {
    if (!day.date) continue;
    const daysLeft = daysBetween(todayIso, day.date);
    if (daysLeft < 0 || daysLeft > (day.window ?? 8)) continue; // außerhalb des Ankündigungsfensters
    if (!best || daysLeft < best.daysLeft) best = { day, daysLeft }; // näheren Tag bevorzugen
  }
  return best && build(best.day, best.daysLeft, best.day.date);
}
