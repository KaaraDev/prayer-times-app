"""Prüft, ob die Schrift über den gerenderten Bildern (out/) lesbar bleibt.

Rechnet die Abdunklung aus NeubauLayout.jsx ein und nennt je Text den
schlechtesten Kontrast über alle Tageszeiten. Ziel: mindestens 4.
Braucht Python mit numpy und Pillow.
"""
import re
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
LAYOUT = (HERE / "../../src/layouts/NeubauLayout.jsx").resolve().read_text(encoding="utf-8")
SKY_HEIGHT = 719  # Höhe von SKY_PATH, darauf bezieht sich der senkrechte Verlauf

# Bereich (links, oben, rechts, unten) und Farbe jedes Textes auf der 1920x1080-Bühne
TEXTS = {
    "Name": ((60, 30, 930, 100), "#ffffff"),
    "Uhr": ((60, 130, 830, 355), "#ffffff"),
    "Sekunden": ((850, 280, 955, 355), "#8ef3ee"),
    "Noch bis": ((60, 410, 400, 455), "#ffd27a"),
    "Countdown": ((60, 475, 690, 590), "#ffffff"),
    "Iqama": ((700, 460, 965, 590), "#ffffff"),
    "Datum": ((1230, 40, 1872, 100), "#ffffff"),
    "Hijri-Datum": ((1230, 105, 1872, 160), "#ffd27a"),
    "Mond und Wetter": ((1230, 175, 1872, 290), "#dcebf0"),
}


def rgb(code):
    return np.array([int(code[i : i + 2], 16) for i in (1, 3, 5)]) / 255


def luminance(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4) @ np.array([0.2126, 0.7152, 0.0722])


def gradient(name):
    block = re.search(rf'id="{name}".*?</linearGradient>', LAYOUT, re.S)[0]
    stops = re.findall(r'offset="([\d.]+)" stopColor="(#\w+)" stopOpacity="([\d.]+)"', block)
    return [float(s[0]) for s in stops], [float(s[2]) for s in stops], rgb(stops[0][1])


y, x = np.mgrid[0:1080, 0:1920]
images = {}
for file in sorted((HERE / "out").glob("*.png")):
    picture = np.asarray(Image.open(file).convert("RGB")) / 255
    for name, position in (("neubauLeft", x / 1920), ("neubauTop", y / SKY_HEIGHT)):
        offsets, opacity, colour = gradient(name)
        a = np.interp(position, offsets, opacity)[..., None]
        picture = picture * (1 - a) + colour * a
    images[file.stem] = luminance(picture)

for text, ((x0, y0, x1, y1), colour) in TEXTS.items():
    ink = luminance(rgb(colour)) + 0.05
    # 98 %: einzelne helle Pixel wie Sterne zählen nicht
    contrast = {n: ink / (np.percentile(l[y0:y1, x0:x1], 98) + 0.05) for n, l in images.items()}
    worst = min(contrast, key=contrast.get)
    print(f"{text:16} {contrast[worst]:5.1f}  ({worst})" + ("" if contrast[worst] >= 4 else "  zu wenig"))
