import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { deriveReligiousDays, getSpecialDay } from "../religiousDays";

const read = (year) => JSON.parse(fs.readFileSync(`public/diyanet-archive/diyanet-geislingen-${year}.json`, "utf8"));
const calendar = { ...read(2026), ...read(2027) };
const datesOn = (today) => Object.fromEntries(deriveReligiousDays(calendar, today).map((d) => [d.id, d.date]));
const special = (today, extra = {}) =>
  getSpecialDay({ days: deriveReligiousDays(calendar, today), todayIso: today, testDayId: null, tz: "Europe/Berlin", ...extra });

describe("deriveReligiousDays", () => {
  // Offizielle Diyanet-Termine; Kandil-Nächte stehen auf dem Vorabend.
  it("matches the published Diyanet dates for 2026", () => {
    expect(datesOn("2026-01-01")).toEqual({
      regaib: "2026-12-10", mirac: "2026-01-15", berat: "2026-02-02", ramazan: "2026-02-19",
      kadir: "2026-03-16", "eid-fitr": "2026-03-20", "eid-adha": "2026-05-27",
      hicri: "2026-06-16", asure: "2026-06-25", mevlid: "2026-08-24",
    });
  });

  it("matches the published Diyanet dates for early 2027", () => {
    expect(datesOn("2026-12-23")).toMatchObject({
      mirac: "2027-01-04", berat: "2027-01-22", ramazan: "2027-02-08", kadir: "2027-03-05", mevlid: "2027-08-13",
    });
  });

  it("rolls over to the next occurrence once a day has passed", () => {
    expect(datesOn("2027-01-04").mirac).toBe("2027-01-04");
    expect(datesOn("2027-01-05").mirac).toBe("2027-12-24");
  });

  it("derives eid times from sunrise and the hijri year for the title", () => {
    const days = deriveReligiousDays(calendar, "2026-01-01");
    expect(calendar["2026-03-20"].sunrise).toBe("06:17");
    expect(days.find((d) => d.id === "eid-fitr")).toMatchObject({ sabahTime: "05:32", prayerTime: "06:47" });
    expect(days.find((d) => d.id === "hicri").title).toContain("1448");
  });

  it("returns null without a calendar", () => {
    expect(deriveReligiousDays(null, "2026-01-01")).toBeNull();
  });
});

describe("getSpecialDay", () => {
  it("announces within the window, counts down and ends after the day", () => {
    expect(special("2026-12-28")).toBeNull();
    expect(special("2026-12-29")).toMatchObject({ id: "mirac", daysLeft: 6, isToday: false });
    expect(special("2027-01-04")).toMatchObject({ id: "mirac", isToday: true });
    expect(special("2027-01-05")).toBeNull();
  });

  it("prefers the nearest of several days", () => {
    expect(special("2027-03-04").id).toBe("kadir");
    expect(special("2027-03-06").id).toBe("eid-fitr");
  });

  it("shows the test day as today", () => {
    expect(special("2026-12-23", { testDayId: "eid-adha" })).toMatchObject({ id: "eid-adha", isToday: true });
  });
});
