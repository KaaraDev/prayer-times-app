# Bilder für das Layout „Neue Moschee“ rendern

Erzeugt die Bilder in `public/neubau/`: vier Ansichten (`platz` Vorplatz, `front` Qibla-Front, `kultur` Kulturgebäude, `innen` Gebetsraum) zu je acht Tageszeiten. Nur nötig, wenn sich Licht, Blickwinkel, Gebäude oder Fensterband ändern sollen. Die Anzeige selbst braucht diesen Ordner nicht, er landet nicht im Build.

## Ablauf

Auf einem PC mit guter Grafikkarte, nicht auf dem Raspberry Pi:

1. Server starten:

   ```bash
   node tools/neubau-render/server.mjs
   ```

2. http://127.0.0.1:5310 in Chrome oder Edge öffnen. Ansicht wählen, dann zeigen die Knöpfe mit den Tageszeiten eine schnelle Vorschau. „Alle in voller Qualität rendern“ legt 32 PNGs in `out/` ab (nicht in Git), das dauert etwa zehn Minuten. Den Tab dabei sichtbar lassen. Einzelne Bilder gehen über die Konsole: `renderAll(["kultur"], ["morning", "noon"])`.
3. Abdunklung hinter der Schrift festlegen. Das Skript wählt sie je Bild so schwach, wie es die Lesbarkeit erlaubt, und schreibt sie nach `src/layouts/neubau/shade.json`. Hinter Uhr und Countdown ist sie draußen stärker als im Gebetsraum (`ZIEL_UHR_DRAUSSEN`), damit Bäume und Zäune nicht stören. Jeder angezeigte Wert sollte mindestens 4 sein (nur nachsehen: `--pruefen`):

   ```bash
   python tools/neubau-render/kontrast.py
   ```

4. In die App übernehmen. Das überschreibt `public/neubau/`:

   ```bash
   node tools/neubau-render/encode.mjs
   ```

   Nur bestimmte Bilder: `node tools/neubau-render/encode.mjs kultur_morning kultur_noon`

Nötig sind three.js 0.180.0, ffmpeg und für Schritt 3 Python mit numpy und Pillow. three.js sucht der Server in `node_modules` der App, dann im Nachbarordner `mescid-website`. Fehlt es, nennt er den Befehl zum Installieren. Ein anderer Ort geht über die Umgebungsvariable `THREE_DIR`.

## Was steht wo

| Ändern | Datei |
| --- | --- |
| Licht, Himmel, Wolken einer Tageszeit | `phases.js` (nach dem Speichern reicht ein neuer Klick auf die Vorschau) |
| Blickwinkel, Licht oder Wolken nur für eine Ansicht | `views.js` |
| Kulturgebäude: flacher Bau mit Glasfront, innen und außen | `culture.js` |
| Kulturgebäude: dreigeschossiger Kopfbau an der Einfahrt | `headhouse.js` |
| Vorplatz: Bäume, Hecken, Brunnen, welche Autos wo stehen | `forecourt.js` |
| Form der Autos | `cars.js` |
| Brücke hinter der Moschee | `bridge.js` |
| Gebetsraum: Bauteile und Lampen | `hall/room.js` |
| Gebetsraum: Fliesen, Teppich, Schrift | `hall/tiles.js` |
| Gebetsraum: Helligkeit je Tageszeit, Blickwinkel | `hall/hall.js` |
| Lampen bei Nacht (außen) | `studio.js`, Funktion `nightList` |
| Größe und Lage der sechs Fenster | `src/layouts/neubau/facade.js`, gilt für Bild und Text zugleich |
| Stein, Glas und Rahmen des Fensterbands | `band.js` |
| Wann welche Tageszeit erscheint | `src/lib/daylight.js` |
| Wann welche Ansicht erscheint | `src/layouts/neubau/scenes.js` |

Bei einem neuen Blickwinkel liegt die Moschee woanders im Bild. Dann passen womöglich Uhr und Datum im Layout nicht mehr daneben. Im Gebetsraum legt die App über den Bildschirm am Mihrab ihre Tafel mit Vers oder Hadith: Wer dort Kamera oder Bildschirm (`SCREEN` in `hall/room.js`) verschiebt, muss `HALL_SCREEN` in `facade.js` mit ändern.

Das Fensterband wird einmal je Tageszeit gerendert und in alle vier Ansichten eingesetzt. So bleibt es beim Wechsel exakt stehen.

Liegt nach einer Änderung eine helle Wolke hinter der Schrift, hilft meist eine andere Zahl bei `seed` in `views.js`.

## Herkunft

`lib/` und `data/` sind Kopien aus dem Projekt `mescid-website` (Stand Dezember 2026). Das Gebäude ist dort nach dem Entwurfsfilm gebaut, die Maße sind geschätzt, es ist kein genehmigter Plan. Gegenüber dem Original geändert:

- `mosqueModelBuilding.js`: Die Fenster des Anbaus haben ein eigenes Glas (`annexGlass`). Neben dem Minarett sitzen zwei Fenster statt des schmalen Schlitzes. Schaft, Balkon, Gitter und Spitze des Minaretts sind neu gezeichnet, der Halbmond hat ein eigenes Material (`crescent`, in `studio.js`).
- `mosqueModelPlan.js`: Das Minarett (`MINARET`, `minaretPosition`) steht schlanker und auf dem Boden vor dem Treppenhaus. Weniger Parkreihen (`PARKING`), damit die Front des Kulturgebäudes frei bleibt, und ein kleinerer Platz für den Brunnen.
- `mosqueModelViewer.js`: Drei Hilfsfunktionen sind exportiert. Menschen, Autos, Fahrradständer, Brunnen und drei Laternen sind weggelassen, Büsche werden als Liste zurückgegeben. Die Brücke der Heidenheimer Straße kommt aus `bridge.js` (`way.deck` gibt nur noch die Höhe der Fahrbahn vor), und die Ufermauern folgen der Böschung schräg statt in Stufen (`river`).
- Das Kulturgebäude des Originals (`mosqueModelCulture.js`) wird nicht gezeigt. `headhouse.js` baut dessen Kopfbau an derselben Stelle mit denselben Maßen feiner nach, die Halle und der niedrige Flügel dahinter sind durch den Bau aus `culture.js` ersetzt.

Der flache Teil des Kulturgebäudes, der Vorplatz, das Minarett und die zwei Fenster daneben folgen einer Entwurfsansicht der Gemeinde. Was darin nicht zu sehen ist, etwa die Einrichtung, ist frei ergänzt. Auch die Sandsteinbrücke ist frei gestaltet, nur Ort, Länge und Breite stimmen. Wo der flache Bau genau an den Kopfbau anschließt, ist geschätzt. Die Bäume rahmen das Bild und verdecken Nachbarhäuser, sie stehen nicht alle wirklich dort.

Der Gebetsraum (`hall/`) richtet sich nach den kurzen Einblicken im Entwurfsfilm, die Fenster sind die der Fassade. Fliesen, Leuchter, Minbar und Teppich sind darüber hinaus frei gestaltet: ein Vorschlag, nicht der Bauentwurf. Berechnet wird er mit einem eigenen Pathtracer (`hall/tracer.js`). Die arabische Schrift am Mihrab ist Amiri Bold (SIL Open Font License, `data/amiri-OFL.txt`).

Ändert sich das Modell auf der Website, die Dateien neu kopieren und diese Änderungen wieder eintragen.

Kartendaten in `data/umgebung.json`: Gelände und Gebäude LGL, www.lgl-bw.de, dl-de/by-2-0. Straßen und Bäume © OpenStreetMap-Mitwirkende, ODbL.
