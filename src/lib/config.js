import { DEFAULT_TZ } from "./time";

export const DEFAULT_CONFIG = {
  name: "DITIB Yavuz Sultan Selim Moschee",
  latitude: 48.6215,
  longitude: 9.8294,
  tz: DEFAULT_TZ,
  offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  iqama: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
};

const isValidTz = (tz) => {
  try {
    new Intl.DateTimeFormat("de", { timeZone: tz });
    return typeof tz === "string";
  } catch {
    return false;
  }
};

const mergeMinutes = (defaults, saved) =>
  Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, Number.isFinite(saved?.[k]) ? saved[k] : v]));

// Gespeicherte Konfiguration kann unvollständig oder von einer älteren Version sein.
export function normalizeConfig(saved) {
  const d = DEFAULT_CONFIG;
  return {
    name: typeof saved?.name === "string" ? saved.name : d.name,
    latitude: Number.isFinite(saved?.latitude) ? saved.latitude : d.latitude,
    longitude: Number.isFinite(saved?.longitude) ? saved.longitude : d.longitude,
    tz: isValidTz(saved?.tz) ? saved.tz : d.tz,
    offsets: mergeMinutes(d.offsets, saved?.offsets),
    iqama: mergeMinutes(d.iqama, saved?.iqama),
  };
}
