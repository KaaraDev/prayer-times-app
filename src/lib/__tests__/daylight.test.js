import { describe, expect, it } from "vitest";
import { DAYLIGHT_PHASES, getDaylightPhase } from "../daylight";
import { PRAYER_ORDER } from "../prayerTimes";
import { atTime } from "../time";

const day = (iso, row) => ({
  times: Object.fromEntries(PRAYER_ORDER.map((k, i) => [k, atTime(iso, row[i])])),
  at: (hhmm) => atTime(iso, hhmm),
});
const winter = day("2026-12-23", ["06:21", "08:10", "12:25", "14:15", "16:30", "18:10"]);
const summer = day("2026-06-21", ["03:05", "05:14", "13:27", "17:50", "21:30", "23:29"]);

describe("getDaylightPhase", () => {
  it("folgt an einem Wintertag den Gebetszeiten", () => {
    const seen = ["00:30", "06:20", "06:21", "07:55", "09:10", "11:40", "14:15", "15:45", "16:39", "16:40", "18:10", "23:59"]
      .map((t) => getDaylightPhase(winter.at(t), winter.times));
    expect(seen).toEqual(["night", "night", "dawn", "sunrise", "morning", "noon", "afternoon", "sunset", "sunset", "dusk", "night", "night"]);
  });

  it("folgt an einem Sommertag den Gebetszeiten", () => {
    const seen = ["02:00", "03:05", "05:00", "08:00", "13:00", "18:00", "21:00", "21:45", "23:30"]
      .map((t) => getDaylightPhase(summer.at(t), summer.times));
    expect(seen).toEqual(["night", "dawn", "sunrise", "morning", "noon", "afternoon", "sunset", "dusk", "night"]);
  });

  it("durchläuft jeden Tag alle Phasen genau einmal und in der richtigen Reihenfolge", () => {
    for (const { times, at } of [winter, summer]) {
      const order = [];
      for (let m = 0; m < 24 * 60; m++) {
        const phase = getDaylightPhase(at("00:00").add(m, "minute"), times);
        if (order.at(-1) !== phase) order.push(phase);
      }
      expect(order).toEqual([...DAYLIGHT_PHASES, "night"]);
    }
  });
});
