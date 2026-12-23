import { useCallback, useState } from "react";
import { usePolling } from "./usePolling";

const POLLING = { intervalMs: 10 * 60 * 1000, retryMs: 60 * 1000 };
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

// Aktuelles Wetter { temp, code } oder null. Nach längerem Netzausfall wird
// lieber nichts angezeigt als eine veraltete Temperatur.
export function useWeather({ latitude, longitude, tz }, now) {
  const [weather, setWeather] = useState(null);

  const load = useCallback(async (signal) => {
    const params = new URLSearchParams({ latitude, longitude, current: "temperature_2m,weather_code", timezone: tz });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}: Wetter`);
    const { current } = await res.json();
    if (!current) throw new Error("Wetterdaten unvollständig");
    setWeather({ temp: Math.round(current.temperature_2m), code: current.weather_code, loadedAt: Date.now() });
  }, [latitude, longitude, tz]);

  usePolling(load, POLLING);
  return weather && now.valueOf() - weather.loadedAt < MAX_AGE_MS ? weather : null;
}
