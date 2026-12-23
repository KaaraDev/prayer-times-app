import { useCallback, useState } from "react";
import { describeWeather, parseWeather } from "@/lib/weather";
import { usePolling } from "./usePolling";

const POLLING = { intervalMs: 10 * 60 * 1000, retryMs: 60 * 1000 };
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

// Wetter samt kurzer Vorhersage (siehe describeWeather) oder null. Nach
// längerem Netzausfall wird lieber nichts angezeigt als etwas Veraltetes.
export function useWeather({ latitude, longitude, tz }, now) {
  const [weather, setWeather] = useState(null);

  const load = useCallback(async (signal) => {
    const params = new URLSearchParams({
      latitude,
      longitude,
      current: "temperature_2m,weather_code,is_day",
      hourly: "weather_code,precipitation_probability,is_day",
      daily: "temperature_2m_max,temperature_2m_min",
      forecast_days: 2, // auch spätabends die nächsten Stunden
      timezone: tz,
    });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}: Wetter`);
    setWeather({ ...parseWeather(await res.json()), loadedAt: Date.now() });
  }, [latitude, longitude, tz]);

  usePolling(load, POLLING);
  return weather && now.valueOf() - weather.loadedAt < MAX_AGE_MS ? describeWeather(weather, now) : null;
}
