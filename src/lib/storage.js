// Zugriff auf localStorage, der nie wirft: gesperrter oder voller Speicher und
// kaputte Werte dürfen die Anzeige nicht zum Absturz bringen.

export function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Gibt false zurück, wenn nicht gespeichert werden konnte (z.B. Speicher voll).
export function writeStorage(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

// Codecs: parse() bekommt nie null und darf werfen - dann gilt der Standardwert.
export const oneOf = (ids) => ({
  parse: (raw) => {
    if (!ids.includes(raw)) throw new Error(`Unbekannter Wert: ${raw}`);
    return raw;
  },
  serialize: (v) => v,
});

export const bool = { parse: (raw) => raw === "true", serialize: String };

export const json = (normalize = (v) => v) => ({
  parse: (raw) => normalize(JSON.parse(raw)),
  serialize: JSON.stringify,
});

export function load(key, codec, fallback) {
  const raw = readStorage(key);
  if (raw === null) return fallback;
  try {
    return codec.parse(raw);
  } catch {
    return fallback;
  }
}
