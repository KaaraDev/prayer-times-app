import { describe, expect, it } from "vitest";
import { getScene, showsImages, showsVerse } from "@/layouts/neubau/scenes";
import { atTime } from "../time";

const at = (hhmm, next = "14:15") => ({ now: atTime("2026-12-23", hhmm), upcoming: { t: atTime("2026-12-23", next) } });

describe("getScene", () => {
  it("goes through all views within 15 minutes", () => {
    const views = Array.from({ length: 15 }, (_, i) => getScene(at(`13:${String(i).padStart(2, "0")}`)).view);
    expect(views.join(" ")).toBe("platz platz platz platz platz front front innen innen innen innen innen kultur kultur kultur");
  });

  it("stays longer where the own pictures are shown", () => {
    expect(getScene({ ...at("13:10"), hasImages: true })).toMatchObject({ view: "kultur", elapsed: 0, left: 300 });
  });

  it("keeps the main picture during the ten minutes before a prayer", () => {
    expect(getScene(at("14:04"))).toMatchObject({ view: "platz", elapsed: 240, left: 60 });
    expect(getScene(at("14:05"))).toMatchObject({ view: "platz", elapsed: 0 });
    expect(getScene(at("14:14"))).toMatchObject({ view: "platz", left: 60 });
  });

  it("keeps a fixed view, even before a prayer", () => {
    for (const time of ["13:00", "13:06", "13:13", "14:10"]) {
      expect(getScene({ ...at(time), mode: "innen" }).view).toBe("innen");
    }
    expect(getScene({ ...at("14:14"), mode: "innen" })).toMatchObject({ elapsed: 240, left: 60 });
    expect(getScene({ ...at("13:06"), mode: "auto" }).view).toBe("front");
  });

  it("shows the verse and the pictures only while the scene is settled", () => {
    const scene = (view, elapsed, left) => ({ view, elapsed, left });
    expect(showsVerse(scene("innen", 10, 290))).toBe(false);
    expect(showsVerse(scene("innen", 15, 285))).toBe(true);
    expect(showsVerse(scene("innen", 295, 5))).toBe(false);
    expect(showsVerse(scene("front", 60, 240))).toBe(false);
    expect(showsImages(scene("kultur", 60, 100))).toBe(true);
    expect(showsImages(scene("kultur", 2, 170))).toBe(false);
  });
});
