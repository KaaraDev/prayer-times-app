import { useCallback, useRef, useState } from "react";
import { usePolling } from "./usePolling";

const CALENDAR_URL = "/diyanet-geislingen.json";
const POLLING = { intervalMs: 60 * 60 * 1000, retryMs: 60 * 1000 };

// Diyanet-Kalender { [isoDate]: { hijri, fajr, ... } }, null bis er geladen ist.
// Die Anzeige läuft monatelang ohne Reload, der Server aktualisiert die Datei
// aber im Hintergrund - daher regelmäßig neu laden.
export function useCalendar() {
  const [calendar, setCalendar] = useState(null);
  const lastText = useRef(null);

  const load = useCallback(async (signal) => {
    const res = await fetch(CALENDAR_URL, { signal, cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${CALENDAR_URL}`);
    const text = await res.text();
    if (text === lastText.current) return;
    const data = JSON.parse(text);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Unerwartetes Kalenderformat");
    lastText.current = text;
    setCalendar(data);
  }, []);

  usePolling(load, POLLING);
  return calendar;
}
