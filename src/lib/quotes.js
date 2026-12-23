// Kuratierte Auswahl bekannter, für die Anzeige geeigneter Koranverse (Surah:Ayah).
// Ersetzt die vollständig zufällige Auswahl (1-6236) durch eine handverlesene Liste.
// Nur kurze Verse (max. ~50 Wörter), damit sie gut lesbar auf dem Display Platz finden.
const CURATED_AYAHS = [
  "2:152", "2:153", "2:186", "13:28", "20:8", "20:14", "29:45", "31:17",
  "33:41", "39:53", "51:56", "65:3", "87:14", "87:15", "94:5",
  "103:1", "103:2", "103:3",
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
  const text = data.title.replace(/^[„"‚'‘]+/, "").replace(/[""''"“”]+$/, "").trim();
  return { text, ref: shortHadithSource(data.attribution) };
}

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
  const { status, data } = await fetchJson(`https://api.alquran.cloud/v1/ayah/${pickRandom(CURATED_AYAHS)}/de.bubenheim`, signal);
  if (status !== "OK") throw new Error("Vers nicht verfügbar");
  return { text: data.text, ref: `${data.surah.englishName} (${data.surah.number}:${data.numberInSurah})` };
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
