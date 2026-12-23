# Bilder für das Layout „Neue Moschee“ rendern

Erzeugt die acht Bilder in `public/neubau/`. Nur nötig, wenn sich Licht, Blickwinkel, Gebäude oder Fensterband ändern sollen. Die Anzeige selbst braucht diesen Ordner nicht, er landet nicht im Build.

## Ablauf

Auf einem PC mit guter Grafikkarte, nicht auf dem Raspberry Pi:

1. Server starten:

   ```bash
   node tools/neubau-render/server.mjs
   ```

2. http://127.0.0.1:5310 in Chrome oder Edge öffnen. Die Knöpfe mit den Tageszeiten zeigen eine schnelle Vorschau. „Alle in voller Qualität rendern“ legt acht PNGs in `out/` ab (nicht in Git).
3. Lesbarkeit prüfen, jeder Wert sollte mindestens 4 sein:

   ```bash
   python tools/neubau-render/kontrast.py
   ```

4. In die App übernehmen. Das überschreibt `public/neubau/`:

   ```bash
   node tools/neubau-render/encode.mjs
   ```

Nötig sind three.js 0.180.0, ffmpeg und für Schritt 3 Python mit numpy und Pillow. three.js sucht der Server in `node_modules` der App, dann im Nachbarordner `mescid-website`. Fehlt es, nennt er den Befehl zum Installieren. Ein anderer Ort geht über die Umgebungsvariable `THREE_DIR`.

## Was steht wo

| Ändern | Datei |
| --- | --- |
| Licht, Himmel, Wolken einer Tageszeit | `phases.js` (nach dem Speichern reicht ein neuer Klick auf die Vorschau) |
| Blickwinkel, Bäume neben der Moschee | `studio.js`, Felder `cam` und `extraTrees` |
| Lampen bei Nacht | `studio.js`, Funktion `nightList` |
| Größe und Lage der sechs Fenster | `src/layouts/neubau/facade.js`, gilt für Bild und Text zugleich |
| Stein, Glas und Rahmen des Fensterbands | `band.js` |
| Wann welches Bild erscheint | `src/lib/daylight.js` |

Bei einem neuen Blickwinkel liegt die Moschee woanders im Bild. Dann passen womöglich Uhr und Datum im Layout nicht mehr daneben.

Liegt nach einer Änderung eine helle Wolke hinter der Schrift, hilft meist eine andere Zahl bei `seed`.

## Herkunft

`lib/` und `data/` sind Kopien aus dem Projekt `mescid-website` (Stand Dezember 2026). Das Gebäude ist dort nach dem Entwurfsfilm gebaut, die Maße sind geschätzt, es ist kein genehmigter Plan. Gegenüber dem Original geändert:

- `mosqueModelBuilding.js`: Die Fenster des Anbaus haben ein eigenes Glas (`annexGlass`).
- `mosqueModelViewer.js`: Drei Hilfsfunktionen sind exportiert. Autos, Menschen, Spielplatz, Brunnen und Möbel sind weggelassen, Büsche werden als Liste zurückgegeben.

Ändert sich das Modell auf der Website, die Dateien neu kopieren und diese Änderungen wieder eintragen.

Kartendaten in `data/umgebung.json`: Gelände und Gebäude LGL, www.lgl-bw.de, dl-de/by-2-0. Straßen und Bäume © OpenStreetMap-Mitwirkende, ODbL.
