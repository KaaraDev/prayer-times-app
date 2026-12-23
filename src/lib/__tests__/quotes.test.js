import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRandomQuote, getQuoteFontSize, shortHadithSource } from "../quotes";

const HADITH = { title: "„Die Religion ist Aufrichtigkeit.“", attribution: "رواه مسلم" };
const AYAH = { status: "OK", data: { text: "Vers", numberInSurah: 5, surah: { number: 94, englishName: "Ash-Sharh" } } };

const mockApis = ({ hadith, ayah }) => {
  const reply = (body) => (body ? { ok: true, json: async () => body } : { ok: false, status: 429 });
  vi.stubGlobal("fetch", vi.fn(async (url) => reply(url.includes("hadeethenc") ? hadith : ayah)));
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fetchRandomQuote", () => {
  it("strips quotation marks and replaces arabic attributions", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    mockApis({ hadith: HADITH });
    expect(await fetchRandomQuote()).toEqual({ text: "Die Religion ist Aufrichtigkeit.", ref: "Hadith" });
  });

  it("falls back to a verse when the hadith API fails", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    mockApis({ hadith: null, ayah: AYAH });
    expect(await fetchRandomQuote()).toEqual({ text: "Vers", ref: "Ash-Sharh (94:5)" });
  });

  it("rejects when nothing can be loaded, so the caller can back off", async () => {
    mockApis({});
    await expect(fetchRandomQuote()).rejects.toThrow("429");
  });
});

it("getQuoteFontSize shrinks with length", () => {
  expect(getQuoteFontSize("x".repeat(49))).toBe("2.6rem");
  expect(getQuoteFontSize("x".repeat(50))).toBe("2.1rem");
  expect(getQuoteFontSize("x".repeat(2000))).toBe("0.68rem");
});

it.each([
  ["Überliefert von at-Tirmidhi, an-Nasai in seinem Werk al-Kubra und ibn Majah", "Hadith · at-Tirmidhi u. a."],
  ["Muttafaqun alayh (Übereinstimmend bei al-Bukhari und Muslim verzeichnet)", "Hadith · al-Bukhari & Muslim"],
  ["Überliefert von Muslim", "Hadith · Muslim"],
  ["رواه أحمد", "Hadith"],
  [undefined, "Hadith"],
])("shortHadithSource(%s)", (attribution, expected) => {
  expect(shortHadithSource(attribution)).toBe(expected);
});
