// Welches Licht gerade auf die Moschee fällt. Die Tageszeit richtet sich nach
// den echten Gebetszeiten, nicht nach der Uhr: so passt sie im Sommer wie im
// Winter. Zu jeder gibt es ein fertiges Bild in public/neubau.
export const DAYLIGHT_PHASES = ["night", "dawn", "sunrise", "morning", "noon", "afternoon", "sunset", "dusk"];

export function getDaylightPhase(now, times) {
  const from = (key, minutes = 0) => times[key].add(minutes, "minute");
  // Vom Abend zum Morgen: der erste Beginn, der schon vorbei ist, zählt.
  const starts = [
    ["night", from("isha")],
    ["dusk", from("maghrib", 10)],
    ["sunset", from("maghrib", -45)],
    ["afternoon", from("asr")],
    ["noon", from("dhuhr", -45)],
    ["morning", from("sunrise", 60)],
    ["sunrise", from("sunrise", -15)],
    ["dawn", from("fajr")],
  ];
  return starts.find(([, start]) => !now.isBefore(start))?.[0] ?? "night";
}
