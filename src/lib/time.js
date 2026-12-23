// Zentrale dayjs-Einrichtung. Überall in der App dayjs von hier importieren,
// damit Plugins und deutsche Locale garantiert geladen sind.
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import duration from "dayjs/plugin/duration";
import "dayjs/locale/de";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(duration);
dayjs.locale("de");

export default dayjs;

export const DEFAULT_TZ = "Europe/Berlin";
const ISO_DATE = "YYYY-MM-DD";

// Kalendertage werden als "YYYY-MM-DD" herumgereicht, nicht als Zeitpunkte:
// so spielen Browser-Zeitzone und Sommerzeitwechsel bei Tagesrechnung keine Rolle.
export const toIsoDate = (d) => d.format(ISO_DATE);
export const addDays = (iso, days) => dayjs.utc(iso).add(days, "day").format(ISO_DATE);
export const daysBetween = (fromIso, toIso) => dayjs.utc(toIso).diff(dayjs.utc(fromIso), "day");
export const weekday = (iso) => dayjs.utc(iso).day(); // 0 = Sonntag

export const atTime = (iso, hhmm, tz = DEFAULT_TZ) => dayjs.tz(`${iso} ${hhmm}`, tz);

export const fmt = (d, tz = DEFAULT_TZ) => (d ? dayjs(d).tz(tz).format("HH:mm") : "--:--");

export const formatCountdown = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n) => String(n).padStart(2, "0");
  return `${Math.floor(total / 3600)}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
};
