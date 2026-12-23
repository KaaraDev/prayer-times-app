# Gebetszeiten-Anzeige

Vollbild-Anzeige der Gebetszeiten für die DITIB Yavuz Sultan Selim Moschee (Geislingen an der Steige), gedacht für einen Fernseher, der dauerhaft läuft. React 19, Vite 7, Tailwind 4.

## Starten

```bash
npm install
npm run dev        # Entwicklung
npm run build      # Produktions-Build nach dist/
npm run preview    # dist/ ausliefern (für den Dauerbetrieb geeignet)
npm test           # Tests
npm run lint
```

## Woher die Zeiten kommen

Die Zeiten stehen in `public/diyanet-geislingen.json` (ein Eintrag pro Tag, mit Hijri-Datum). Der „Warmer“ holt sie von der Diyanet-Seite und führt neue Tage in die Datei ein, ohne alte zu löschen. Kopien pro Jahr liegen in `public/diyanet-archive/`.

| Ausgeliefert mit | Aktualisierung |
| --- | --- |
| `npm run dev` oder `npm run preview` | automatisch beim Start und alle 6 Stunden |
| anderem Webserver (nginx, IIS, `serve dist`) | `npm run diyanet-warmer-daemon` dauerhaft daneben laufen lassen |
| einmalig von Hand | `npm run fetch-diyanet` (schreibt nur nach `public/`) |

Die Anzeige lädt den Kalender stündlich neu. Fehlt ein Tag, werden die Zeiten mit `adhan` berechnet. Ist die JSON-Datei beschädigt, legt der Warmer eine Kopie mit der Endung `.corrupt` an, bevor er sie neu schreibt.

Weitere Dienste: Wetter samt Vorhersage für die nächsten sechs Stunden von open-meteo.com (`src/lib/weather.js`), Verse und Hadithe von alquran.cloud und hadeethenc.com. Fällt einer aus, läuft die Anzeige ohne ihn weiter.

## Einstellungen

Das Zahnrad unten rechts öffnet Name, Layout, Farben, Bilder und religiöse Tage. Alles wird im Browser des Fernsehers gespeichert (`localStorage`), gilt also nur für dieses Gerät. Standort, Zeitzone, Korrekturminuten und Iqama-Abstände stehen in `src/lib/config.js`.

Religiöse Tage werden aus dem Hijri-Kalender abgeleitet. Kandil-Nächte erscheinen wie im Diyanet-Kalender am Vorabend. Wer ein Datum von Hand ändert, schaltet die Automatik ab.

## Aufbau

```
src/
  App.jsx        verbindet Hooks und Layout, baut das `view`-Objekt
  layouts/       ein Layout pro Datei, Liste in index.js
  components/    Bausteine, settings/ = Einstellungsmenü
  hooks/         Uhr, Kalender, Wetter, Zitate, Einstellungen
  lib/           reine Logik ohne React (Zeiten, religiöse Tage, Farben, Speicher)
scripts/         Diyanet-Warmer und Import-Skripte
tools/           Render-Werkzeuge für die Bilder der neuen Moschee
```

**Layouts:** Klassisch (Standard), Neue Moschee, Aurora und Mihrab. Alle sind für 1920×1080 entworfen und werden von `components/Stage.jsx` als Ganzes auf den Bildschirm skaliert. In Layouts deshalb keine `vw`/`vh` verwenden.

**Keine Umbrüche:** Die Anzeige wird aus der Entfernung gelesen. Außer Vers und Hadith bleibt jeder Text einzeilig und groß. Texte mit wechselnder Länge (Name, Hijri-Datum, religiöse Tage) kommen in `components/FitLine.jsx`: Es verkleinert nur, wenn der Platz wirklich nicht reicht.

**Layout „Neue Moschee“:** zeigt den geplanten Neubau, die sechs Zeiten stehen in den Fenstern eines Fassadenbands. Alle paar Minuten wechselt der Blickwinkel (`src/layouts/neubau/scenes.js`): Vorplatz (Hauptbild), Qibla-Front, Gebetsraum, Kulturgebäude. Uhr, Countdown und Zeiten bleiben dabei stehen, und ab zehn Minuten vor einem Gebet wechselt nichts mehr. Zum Testen lässt sich in den Einstellungen unter „Szene“ eine Ansicht fest auswählen. Im Gebetsraum zeigt der Bildschirm über dem Mihrab Vers oder Hadith (`Verse.jsx`), nach 15 Sekunden kommt er groß nach vorn. Vor dem Kulturgebäude erscheinen die eigenen Bilder aus den Einstellungen. Die goldene Linie im Dachbogen zeigt den Fortschritt bis zum nächsten Gebet. Das Wetter kommt ohne Worte aus: Symbol und Temperatur, dazu nur dann ein zweites Symbol mit Uhrzeit, wenn Regen, Schnee oder Gewitter kommt oder aufhört.

Das Licht folgt den echten Gebetszeiten (`src/lib/daylight.js`), zu jeder Ansicht und jeder der acht Tageszeiten gibt es in `public/neubau/` ein vorab gerendertes Bild in 1280×720 und 1920×1080. Wie stark es hinter der Schrift abgedunkelt wird, steht in `shade.json` (erzeugt von `kontrast.py`). Die Lage der Fenster steht in `src/layouts/neubau/facade.js`: Bilder und Zahlen nur zusammen ändern. Neu rendern: siehe `tools/neubau-render/README.md`. Das Farbschema aus den Einstellungen wirkt hier nicht.

Das Gebäude stammt aus dem 3D-Modell der Website `mescid-website`, das nach dem Entwurfsfilm gebaut ist (Maße geschätzt, kein genehmigter Plan). Der Gebetsraum ist innen frei gestaltet und ein Vorschlag, nicht der Bauentwurf. Gelände: LGL, www.lgl-bw.de, dl-de/by-2-0. Straßen und Bäume: © OpenStreetMap-Mitwirkende (ODbL).

**Raspberry Pi 4:** „Neue Moschee“ ist dafür ausgelegt. Kein WebGL, keine Dauer-Animation, außer während der vier Sekunden Überblendung nur ein Bild im Speicher. Am besten den Bildschirm auf 1280×720 mit Skalierung 100 % stellen, dann lädt die Anzeige die kleinen Bilder. Die Schrift (Geist, SIL Open Font License, `src/assets/fonts/`) ist mitgeliefert, weil Segoe UI auf dem Pi fehlt.

**Neues Layout:** Komponente in `src/layouts/` anlegen, die nur `view` bekommt, und in `src/layouts/index.js` eintragen. Sie erscheint dann automatisch im Menü.

**Neues Farbschema:** Eintrag in `UI_THEMES` in `src/lib/themes.js`.
