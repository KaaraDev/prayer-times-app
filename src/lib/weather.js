// Wetter von open-meteo.com: aus der Antwort wird das, was die Anzeige braucht.

// WMO-Wettercodes bis einschließlich [Code]: Symbol und Wort. Immer nur ein
// kurzes Wort, damit es groß in eine Zeile passt.
const CONDITIONS = [
  [0, "clear", "Sonnig"],
  [1, "fair", "Heiter"],
  [2, "cloudy", "Wolkig"],
  [3, "overcast", "Bedeckt"],
  [48, "fog", "Nebel"],
  [55, "drizzle", "Niesel"],
  [57, "sleet", "Eisregen"],
  [65, "rain", "Regen"],
  [67, "sleet", "Eisregen"],
  [77, "snow", "Schnee"],
  [82, "shower", "Schauer"],
  [86, "snow", "Schnee"],
  [99, "thunder", "Gewitter"],
];
const OVERCAST_CODE = 3;
const FIRST_WET_CODE = 51;

// Vorhersage: so weit voraus, und erst ab dieser Regenwahrscheinlichkeit
const FORECAST_HOURS = 6;
const MIN_CHANCE = 50;

export function getCondition(code, isDay = true) {
  const [, kind, label] = CONDITIONS.find(([last]) => code <= last) ?? CONDITIONS.at(-1);
  // Nachts scheint keine Sonne: "Sonnig" und "Heiter" heißen dann "Klar"
  if (!isDay && code <= 1) return { kind: "clear", label: "Klar" };
  return { kind, label };
}

export function parseWeather({ current, hourly, daily }) {
  if (!Number.isFinite(current?.temperature_2m) || !Number.isFinite(current.weather_code)) {
    throw new Error("Wetterdaten unvollständig");
  }
  return {
    temp: current.temperature_2m,
    code: current.weather_code,
    isDay: current.is_day !== 0,
    // Vorhersage und Tageswerte sind Zugabe, ohne sie steht nur das Wetter jetzt da
    hours: (hourly?.time ?? []).map((time, i) => ({
      time,
      code: hourly.weather_code?.[i] ?? 0,
      chance: hourly.precipitation_probability?.[i] ?? 100,
      isDay: hourly.is_day?.[i] !== 0,
    })),
    days: (daily?.time ?? []).map((date, i) => ({
      date,
      max: daily.temperature_2m_max?.[i],
      min: daily.temperature_2m_min?.[i],
    })),
  };
}

const formatTemp = (value) => `${Math.round(value)}°`.replace("-", "−");
const isWet = ({ code, chance }) => code >= FIRST_WET_CODE && chance >= MIN_CHANCE;

// Das Einzige, was für den Weg zur Moschee zählt: wann Regen, Schnee oder
// Gewitter kommt oder aufhört. Als Satz (`text`) und als Symbol mit Uhrzeit
// (`kind`, `night`, `from`), sonst null.
function getChange({ code, hours }, now) {
  const thisHour = now.format("YYYY-MM-DDTHH");
  const next = hours.filter(({ time }) => time.slice(0, 13) > thisHour).slice(0, FORECAST_HOURS);

  const dry = code < FIRST_WET_CODE;
  const change = dry
    ? next.find(isWet)
    : // Eine einzelne trockene Stunde ist nur eine Pause
      next.find((hour, i) => i + 1 < next.length && !isWet(hour) && !isWet(next[i + 1]));
  if (!change) return null;

  // Unwahrscheinlicher Regen gilt als trocken, dann ist es eben bedeckt
  const then = getCondition(dry ? change.code : Math.min(change.code, OVERCAST_CODE), change.isDay);
  const hour = `${Number(change.time.slice(11, 13))} Uhr`;
  return {
    kind: then.kind,
    night: !change.isDay,
    from: `ab ${hour}`,
    text: dry ? `${then.label} ab ${hour}` : `${getCondition(code).label} bis ${hour}`,
  };
}

// Fertig zum Anzeigen; `text` ist das Wort zum Wetter oder zur nächsten Änderung
export function describeWeather(weather, now) {
  const { kind, label } = getCondition(weather.code, weather.isDay);
  const today = weather.days.find(({ date }) => date === now.format("YYYY-MM-DD"));
  const change = getChange(weather, now);
  const hasRange = Number.isFinite(today?.max) && Number.isFinite(today?.min);

  return {
    kind,
    night: !weather.isDay,
    temp: formatTemp(weather.temp),
    text: change?.text ?? label,
    change,
    range: hasRange ? { max: formatTemp(today.max), min: formatTemp(today.min) } : null,
  };
}
