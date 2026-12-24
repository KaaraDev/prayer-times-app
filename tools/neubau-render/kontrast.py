"""Wählt zu jedem Bild in out/ die Abdunklung hinter der Schrift.

So wenig wie möglich, aber so viel, dass jeder Text mindestens den Kontrast
aus ziel() hat. Schreibt die Stärken nach src/layouts/neubau/shade.json und nennt je
Text den schlechtesten Wert. Braucht Python mit numpy und Pillow.
Aufruf: python tools/neubau-render/kontrast.py [--pruefen]
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
SHADE = (HERE / "../../src/layouts/neubau/shade.json").resolve()
SKY_HEIGHT = 719  # Höhe von SKY_PATH, darauf bezieht sich der senkrechte Verlauf
ZIEL = 4.2
# Draußen liegen hinter Uhr und Countdown Bäume, Zäune und Fenster. Dieses Muster
# stört beim Lesen auch bei ausreichendem Kontrast, darum tritt es dort weiter zurück.
ZIEL_UHR_DRAUSSEN = 7
MINDESTENS_UHR_DRAUSSEN = 1.55  # auch in dunklen Bildern, sonst schimmern beleuchtete Fenster durch
STRENGTHS = np.arange(0.4, 2.21, 0.05)  # nie ganz ohne: auch über ruhigem Himmel hebt sie die Schrift

# Bereich (links, oben, rechts, unten) und Farbe jedes Textes auf der
# 1920x1080-Bühne, danach, welcher Verlauf für ihn zuständig ist
TEXTS = {
    "Datum": ((1142, 40, 1872, 100), "#ffffff", "top"),
    "Hijri-Datum": ((1142, 105, 1872, 160), "#ffd27a", "top"),
    "Wetter, Feiertag": ((1142, 175, 1872, 266), "#ffd27a", "top"),
    "Name": ((60, 30, 930, 100), "#ffffff", "left"),
    "Uhr": ((60, 130, 830, 355), "#ffffff", "left"),
    "Sekunden": ((850, 280, 955, 355), "#8ef3ee", "left"),
    "Noch bis": ((60, 410, 400, 455), "#ffd27a", "left"),
    "Countdown": ((60, 475, 690, 590), "#ffffff", "left"),
    "Sabah oder Iqama": ((700, 455, 978, 590), "#ffffff", "left"),
}

shade = json.loads(SHADE.read_text(encoding="utf-8"))


def rgb(code):
    return np.array([int(code[i : i + 2], 16) for i in (1, 3, 5)]) / 255


def luminance(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4) @ np.array([0.2126, 0.7152, 0.0722])


def contrast(picture, text, left, top):
    (x0, y0, x1, y1), ink, _ = TEXTS[text]
    part = picture[y0:y1:2, x0:x1:2]
    y, x = np.mgrid[y0:y1:2, x0:x1:2]
    for line, strength, at in ((shade["left"], left, x / 1920), (shade["top"], top, y / SKY_HEIGHT)):
        a = np.minimum(1, np.interp(at, *zip(*line)) * strength)[..., None]
        part = part * (1 - a) + rgb(shade["color"]) * a
    # 98 %: einzelne helle Pixel wie Sterne zählen nicht
    return (luminance(rgb(ink)) + 0.05) / (np.percentile(luminance(part), 98) + 0.05)


def ziel(view, side):
    return ZIEL_UHR_DRAUSSEN if side == "left" and view != "innen" else ZIEL


def weakest(picture, side, left, top):
    return min(contrast(picture, t, left, top) for t, (_, _, s) in TEXTS.items() if s == side)


worst = {}
for view, phases in shade["pictures"].items():
    for phase, strength in phases.items():
        file = HERE / "out" / f"{view}_{phase}.png"
        if not file.exists():
            print(f"fehlt: {file.name}")
            continue
        picture = np.asarray(Image.open(file).convert("RGB")) / 255
        if "--pruefen" not in sys.argv:
            enough = lambda side, values: next((s for s in STRENGTHS if values(s) >= ziel(view, side)), STRENGTHS[-1])
            # Erst oben allein, dann links: dort wirken beide zusammen
            strength["top"] = round(float(enough("top", lambda s: weakest(picture, "top", 0, s))), 2)
            left = float(enough("left", lambda s: weakest(picture, "left", s, strength["top"])))
            strength["left"] = round(left if view == "innen" else max(left, MINDESTENS_UHR_DRAUSSEN), 2)
        for text in TEXTS:
            value = contrast(picture, text, strength["left"], strength["top"])
            if value < worst.get(text, (99,))[0]:
                worst[text] = (value, f"{view} {phase}")

if "--pruefen" not in sys.argv:
    text = json.dumps(shade, indent=2)
    # Zahlenpaare und Stärken je Bild in eine Zeile
    text = re.sub(r"\[\s+([\d.]+),\s+([\d.]+)\s+\]", r"[\1, \2]", text)
    text = re.sub(r"\{\s+(\"left\": [\d.]+),\s+(\"top\": [\d.]+)\s+\}", r"{ \1, \2 }", text)
    text = re.sub(r"(\"(?:left|top)\": )\[\s+((?:\[[^\]]+\],?\s*)+)\]", lambda m: m[1] + "[" + re.sub(r"\s*\n\s*", " ", m[2]).strip() + "]", text)
    SHADE.write_text(text + "\n", encoding="utf-8", newline="\n")
    for view, phases in shade["pictures"].items():
        print(f"{view:8}", "  ".join(f"{p} {s['left']}/{s['top']}" for p, s in phases.items()))

for text, (value, picture) in worst.items():
    print(f"{text:18} {value:5.1f}  ({picture})" + ("" if value >= 4 else "  zu wenig"))
