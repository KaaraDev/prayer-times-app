import { afterEach, describe, expect, it, vi } from "vitest";
import { CURATED_AYAHS, fetchRandomQuote, getQuoteFontSize, shortHadithSource } from "../quotes";

const HADITH = { title: "„Die Religion ist Aufrichtigkeit.“", attribution: "رواه مسلم" };
const AYAH = { status: "OK", data: { number: 94, englishName: "Ash-Sharh", ayahs: [{ text: "Vers 5," }, { text: "Vers 6." }] } };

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

  it("tidies up the quotation marks of the source", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    mockApis({ hadith: { ...HADITH, title: "Das beste Bittgebet ist >Alhamdulillah<\n(Alles Lob gebührt Allah).‘" } });
    expect((await fetchRandomQuote()).text).toBe("Das beste Bittgebet ist „Alhamdulillah“ (Alles Lob gebührt Allah).");
  });

  it("falls back to a verse when the hadith API fails", async () => {
    const index = CURATED_AYAHS.indexOf("94:5-6");
    vi.spyOn(Math, "random").mockReturnValueOnce(0.1).mockReturnValue((index + 0.5) / CURATED_AYAHS.length);
    mockApis({ hadith: null, ayah: AYAH });
    expect(await fetchRandomQuote()).toEqual({ text: "Vers 5, Vers 6.", ref: "Ash-Sharh (94:5–6)" });
    expect(fetch).toHaveBeenLastCalledWith("https://api.alquran.cloud/v1/surah/94/de.bubenheim?offset=4&limit=2", { signal: undefined });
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
