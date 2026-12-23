import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import { getPrayerState, getTimesForDate, startText } from "../prayerTimes";
import dayjs, { addDays, daysBetween, fmt, formatCountdown } from "../time";

const calendar = JSON.parse(fs.readFileSync("public/diyanet-archive/diyanet-geislingen-2026.json", "utf8"));
const at = (local, overrides = {}) =>
  getPrayerState({ now: dayjs.tz(local, "Europe/Berlin"), calendar, config: DEFAULT_CONFIG, ...overrides });

describe("getPrayerState", () => {
  it("finds current and next prayer during the day", () => {
    const s = at("2026-12-23 13:00");
    expect(s.current.key).toBe("dhuhr");
    expect(s.upcoming).toMatchObject({ key: "asr", isTomorrow: false });
    expect(s.highlightedNextKey).toBe("asr");
  });

  it("switches exactly at the start of a prayer", () => {
    const { times } = at("2026-12-23 13:00");
    const s = getPrayerState({ now: times.asr, calendar, config: DEFAULT_CONFIG });
    expect(s.current.key).toBe("asr");
    expect(s.upcoming.key).toBe("maghrib");
  });

  it("points to tomorrow's fajr after isha without highlighting today's", () => {
    const s = at("2026-12-23 22:00");
    expect(s.upcoming).toMatchObject({ key: "fajr", isTomorrow: true });
    expect(s.upcoming.t.format("YYYY-MM-DD HH:mm")).toBe(`2026-12-24 ${calendar["2026-12-24"].fajr}`);
    expect(s.highlightedNextKey).toBeNull();
  });

  it("takes the next Sabah time from tomorrow once Yatsı has begun", () => {
    const sabahBefore = (iso) => dayjs.tz(`${iso} ${calendar[iso].sunrise}`, "Europe/Berlin").subtract(45, "minute").toISOString();
    expect(at("2026-10-01 13:00").nextSabahTime.toISOString()).toBe(sabahBefore("2026-10-01"));
    expect(at("2026-10-01 23:00").nextSabahTime.toISOString()).toBe(sabahBefore("2026-10-02"));
    expect(at("2026-10-01 23:00").sabahTime.toISOString()).toBe(sabahBefore("2026-10-01"));
  });

  it("keeps yesterday's isha as current prayer between midnight and fajr", () => {
    const s = at("2026-12-23 02:00");
    expect(s.current.key).toBe("isha");
    expect(s.current.start.format("YYYY-MM-DD HH:mm")).toBe(`2026-12-22 ${calendar["2026-12-22"].isha}`);
    expect(s.highlightedNextKey).toBe("fajr");
  });

  it("does not reset the progress bar at midnight", () => {
    const before = at("2026-12-22 23:59").progressPct;
    const after = at("2026-12-23 00:01").progressPct;
    expect(after).toBeGreaterThan(before);
    expect(after - before).toBeLessThan(1);
  });

  it("counts down in real time across the clock change", () => {
    // 28.03. 23:00 (+01) -> İmsak am 29.03. (+02): eine Stunde weniger als die Uhr vermuten lässt
    const s = at("2026-03-28 23:00");
    const [h, m] = calendar["2026-03-29"].fajr.split(":").map(Number);
    expect(s.remaining).toBe(formatCountdown((h * 60 + m) * 60000));
  });

  it("uses the iqama offset for tomorrow's fajr, not today's", () => {
    const config = { ...DEFAULT_CONFIG, iqama: { ...DEFAULT_CONFIG.iqama, fajr: 20 } };
    const s = at("2026-12-23 22:00", { config });
    expect(s.showIqama).toBe(true);
    expect(s.iqamaTime.diff(s.upcoming.t, "minute")).toBe(20);
  });
});

describe("getTimesForDate", () => {
  it("falls back to a calculation close to the calendar when a day is missing", () => {
    const official = getTimesForDate("2026-12-23", { calendar, config: DEFAULT_CONFIG });
    const computed = getTimesForDate("2026-12-23", { calendar: null, config: DEFAULT_CONFIG });
    for (const k of ["sunrise", "dhuhr", "asr", "maghrib"]) {
      expect(Math.abs(official[k].diff(computed[k], "minute")), k).toBeLessThanOrEqual(15);
    }
  });

  it("ignores incomplete calendar rows and applies offsets", () => {
    const config = { ...DEFAULT_CONFIG, offsets: { ...DEFAULT_CONFIG.offsets, asr: 5 } };
    const times = getTimesForDate("2026-12-23", { calendar: { "2026-12-23": { fajr: "06:16" } }, config });
    expect(times.isha.isValid()).toBe(true);
    const shifted = getTimesForDate("2026-12-23", { calendar, config });
    const plain = getTimesForDate("2026-12-23", { calendar, config: DEFAULT_CONFIG });
    expect(shifted.asr.diff(plain.asr, "minute")).toBe(5);
  });
});

describe("time helpers", () => {
  it("does calendar arithmetic across clock changes and year ends", () => {
    expect(addDays("2026-10-25", 1)).toBe("2026-10-26");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });

  it("formats missing times and countdowns", () => {
    expect(fmt(null)).toBe("--:--");
    expect(formatCountdown(3 * 3600e3 + 4 * 60e3 + 5e3)).toBe("3:04:05");
    expect(formatCountdown(-5)).toBe("0:00:00");
  });
});

it("startText names the day only when the prayer is tomorrow", () => {
  const t = dayjs.tz("2026-12-24 06:16", "Europe/Berlin");
  expect(startText({ t, isTomorrow: true }, "Europe/Berlin")).toBe("Morgen um 06:16 Uhr");
  expect(startText({ t, isTomorrow: false }, "Europe/Berlin")).toBe("Beginn um 06:16 Uhr");
});
