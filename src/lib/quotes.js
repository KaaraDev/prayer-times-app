// Kuratierte Auswahl bekannter, für die Anzeige geeigneter Koranverse (Sure:Ayah
// oder Sure:von-bis). Nur Stellen, die für sich allein einen vollständigen Satz
// ergeben, und höchstens rund 250 Zeichen, damit sie groß genug lesbar bleiben.
export const CURATED_AYAHS = [
  "2:110", "2:152", "2:153", "2:186", "2:261", "2:277", "3:31", "4:103", "6:162",
  "13:28", "16:97", "16:128", "20:8", "20:14", "20:132", "22:77", "24:56", "25:63",
  "29:45", "30:21", "33:41-42", "39:53", "42:43", "46:13", "49:10", "51:56",
  "62:10", "64:11", "73:8", "87:14-15", "93:4-5", "94:5-6", "99:7", "103:1-3", "112:1-4",
];

// Kuratierte Hadith-IDs von hadeethenc.com (Kategorie "Guter Charakter und Benehmen"),
// verifiziert mit deutscher Übersetzung. Nur kurze Kernaussagen (max. ~50 Wörter).
const CURATED_HADITHS = [
  "66518", "66520", "66521", "66526", "66541", "3017", "3567", "3591",
  "3701", "3716", "4191", "4302", "4555", "4709",
];

export const LOADING_QUOTE = { text: "Lade kurzen Vers...", ref: "" };
export const FALLBACK_QUOTE = { text: "Gedenkt Meiner, so gedenke Ich eurer.", ref: "(2:152)" };

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];

async function fetchJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json();
}

async function fetchHadith(signal) {
  const data = await fetchJson(`https://hadeethenc.com/api/v1/hadeeths/one/?language=de&id=${pickRandom(CURATED_HADITHS)}`, signal);
  if (!data.title) throw new Error("Hadith ohne Text");
  return { text: cleanHadith(data.title), ref: shortHadithSource(data.attribution) };
}

// Die Quelle setzt Anführungszeichen uneinheitlich und manchmal nur am Ende
const cleanHadith = (title) =>
  title.trim().replace(/^[„"‚'‘“]+/, "").replace(/["'“”‘’]+$/, "").replace(/>\s*([^<>]+?)\s*</g, "„$1“").replace(/\s+/g, " ").trim();

// "Überliefert von at-Tirmidhi, an-Nasai in seinem Werk al-Kubra und ibn Majah"
// -> "Hadith · at-Tirmidhi u. a.", damit die Quelle in eine Zeile passt.
export function shortHadithSource(attribution) {
  if (!attribution || /[\u0600-\u06FF]/.test(attribution)) return "Hadith"; // arabische Angabe
  if (/^Muttafaq/i.test(attribution)) return "Hadith · al-Bukhari & Muslim";
  const names = attribution
    .replace(/^Überliefert von\s+/i, "")
    .split(/,\s*|\s+und\s+/)
    .map((name) => name.replace(/\s+in seinem Werk.*$/i, "").trim())
    .filter(Boolean);
  return `Hadith · ${names.length > 2 ? `${names[0]} u. a.` : names.join(" & ")}`;
}

async function fetchAyah(signal) {
  const [surah, verses] = pickRandom(CURATED_AYAHS).split(":");
  const [first, last = first] = verses.split("-");
  const range = `offset=${first - 1}&limit=${last - first + 1}`;
  const { status, data } = await fetchJson(`https://api.alquran.cloud/v1/surah/${surah}/de.bubenheim?${range}`, signal);
  if (status !== "OK" || !data.ayahs?.length) throw new Error("Vers nicht verfügbar");
  return { text: data.ayahs.map((ayah) => ayah.text.trim()).join(" "), ref: `${data.englishName} (${surah}:${verses.replace("-", "–")})` };
}

// 40 % Hadith, 60 % Koranvers. Fällt die Hadith-API aus, wird ein Vers geladen.
export async function fetchRandomQuote(signal) {
  if (Math.random() < 0.4) {
    try {
      return await fetchHadith(signal);
    } catch (e) {
      if (signal?.aborted) throw e;
    }
  }
  return fetchAyah(signal);
}

// Schriftgröße nach Textlänge, damit auch lange Texte in die Box passen: [max. Zeichen, Größe]
const FONT_SIZES = [
  [50, "2.6rem"], [100, "2.1rem"], [150, "1.8rem"], [200, "1.6rem"], [250, "1.45rem"], [300, "1.3rem"],
  [350, "1.15rem"], [400, "1.05rem"], [550, "0.95rem"], [700, "0.85rem"], [900, "0.75rem"],
];

export const getQuoteFontSize = (text) => FONT_SIZES.find(([max]) => text.length < max)?.[1] ?? "0.68rem";
