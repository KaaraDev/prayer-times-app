import { describe, expect, it } from "vitest";
import { atTime } from "../time";
import { describeWeather, getCondition, parseWeather } from "../weather";

const TODAY = "2026-12-23";

// Stündliche Werte ab `from` Uhr, danach bleibt der letzte Code
const response = ({ temp = 4.4, code = 3, isDay = 1, hours = {}, chance = 80 } = {}) => {
  const time = Array.from({ length: 48 }, (_, i) => `2026-12-${23 + Math.floor(i / 24)}T${String(i % 24).padStart(2, "0")}:00`);
  return {
    current: { temperature_2m: temp, weather_code: code, is_day: isDay },
    hourly: { time, weather_code: time.map((_, i) => hours[i] ?? 3), precipitation_probability: time.map(() => chance), is_day: time.map((_, i) => (i % 24 >= 8 && i % 24 < 17 ? 1 : 0)) },
    daily: { time: [TODAY, "2026-12-24"], temperature_2m_max: [5.5, 9.1], temperature_2m_min: [-0.6, 5.5] },
  };
};
const at = (hhmm, options) => describeWeather(parseWeather(response(options)), atTime(TODAY, hhmm));

describe("getCondition", () => {
  it.each([
    [0, "clear", "Sonnig"], [2, "cloudy", "Wolkig"], [45, "fog", "Nebel"], [56, "sleet", "Eisregen"], [61, "rain", "Regen"],
    [67, "sleet", "Eisregen"], [75, "snow", "Schnee"], [81, "shower", "Schauer"], [86, "snow", "Schnee"], [96, "thunder", "Gewitter"],
  ])("code %i is %s", (code, kind, label) => expect(getCondition(code)).toEqual({ kind, label }));

  it("knows no sun at night", () => {
    expect(getCondition(0, false)).toEqual({ kind: "clear", label: "Klar" });
    expect(getCondition(1, false)).toEqual({ kind: "clear", label: "Klar" });
  });
});

describe("describeWeather", () => {
  it("shows temperature, condition and today's range", () => {
    expect(at("10:00")).toEqual({ kind: "overcast", night: false, temp: "4°", text: "Bedeckt", change: null, range: { max: "6°", min: "−1°" } });
  });

  it("never shows a minus zero", () => {
    expect(at("10:00", { temp: -0.4 }).temp).toBe("0°");
  });

  it("announces rain within the next six hours", () => {
    const hours = { 15: 61, 16: 61 };
    expect(at("10:30", { hours }).text).toBe("Regen ab 15 Uhr");
    expect(at("08:30", { hours }).text).toBe("Bedeckt");
    expect(at("10:30", { hours, chance: 30 }).text).toBe("Bedeckt");
  });

  it("looks past midnight", () => {
    expect(at("22:10", { hours: { 25: 73 } }).text).toBe("Schnee ab 1 Uhr");
  });

  it("tells when rain ends, ignoring a single dry hour", () => {
    expect(at("10:30", { code: 61, hours: { 11: 61, 13: 61 } }).text).toBe("Regen bis 14 Uhr");
    const allDay = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, 61]));
    expect(at("10:30", { code: 61, hours: allDay }).text).toBe("Regen");
  });

  it("names what comes next and when, for the display without words", () => {
    expect(at("10:30", { hours: { 15: 81, 16: 81 } }).change).toMatchObject({ kind: "shower", night: false, from: "ab 15 Uhr" });
    expect(at("16:30", { hours: { 18: 81, 19: 81 } }).change).toMatchObject({ kind: "shower", night: true, from: "ab 18 Uhr" });
    expect(at("10:30", { code: 61, hours: { 11: 61, 12: 2, 13: 2 } }).change).toMatchObject({ kind: "cloudy", from: "ab 12 Uhr" });
  });

  it("does not show rain as the end of rain when it is just unlikely", () => {
    expect(at("10:30", { code: 61, hours: { 12: 61, 13: 61 }, chance: 20 }).change).toMatchObject({ kind: "overcast", from: "ab 11 Uhr" });
  });

  it("works without forecast and daily values", () => {
    const { current } = response();
    expect(describeWeather(parseWeather({ current }), atTime(TODAY, "10:00"))).toMatchObject({ temp: "4°", text: "Bedeckt", range: null });
  });

  it("rejects incomplete data", () => {
    expect(() => parseWeather({})).toThrow();
  });
});
