import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG, normalizeConfig } from "../config";
import { bool, json, load, oneOf, writeStorage } from "../storage";

const stub = (entries = {}) =>
  vi.stubGlobal("localStorage", {
    getItem: (k) => entries[k] ?? null,
    setItem: () => { throw new Error("QuotaExceededError"); },
  });

afterEach(() => vi.unstubAllGlobals());

describe("load", () => {
  it("falls back for missing, corrupt and unknown values", () => {
    stub({ broken: "{kaputt", theme: "gibtsnicht" });
    expect(load("missing", bool, true)).toBe(true);
    expect(load("broken", json(), "default")).toBe("default");
    expect(load("theme", oneOf(["iznik"]), "iznik")).toBe("iznik");
  });

  it("reads values in the format older versions wrote", () => {
    stub({ theme: "gold", badge: "false" });
    expect(load("theme", oneOf(["gold"]), "iznik")).toBe("gold");
    expect(load("badge", bool, true)).toBe(false);
  });
});

it("writeStorage reports a full storage instead of throwing", () => {
  stub();
  expect(writeStorage("k", "v")).toBe(false);
});

describe("normalizeConfig", () => {
  it("fills gaps, drops invalid values and keeps valid ones", () => {
    const c = normalizeConfig({ name: "Test", tz: "Mars/Olympus", iqama: { asr: 15, fajr: "x" }, eidAlFitr: {} });
    expect(c).toEqual({ ...DEFAULT_CONFIG, name: "Test", iqama: { ...DEFAULT_CONFIG.iqama, asr: 15 } });
  });

  it("survives null", () => {
    expect(normalizeConfig(null)).toEqual(DEFAULT_CONFIG);
  });
});
