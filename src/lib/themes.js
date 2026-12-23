// Auswählbare UI-Farbschemata. Helle Themes überschreiben zusätzlich NEUTRAL_DARK.
// --bg ist mehrschichtig: oberer Akzent-Schimmer + Eck-Glanz + Basis-Verlauf
export const UI_THEMES = [
  {
    id: "iznik",
    label: "İznik / Elfenbein",
    swatch: ["#183d59", "#a8323b", "#f4f1e9"],
    vars: {
      "--bg": "radial-gradient(ellipse at 95% 0%, #e5eaf0 0%, transparent 48%), linear-gradient(135deg, #f8f6f0, #eeeae1)",
      "--ink": "#183449",
      "--ink-soft": "#596875",
      "--surface": "#fffdf8",
      "--surface-border": "#d5d9d8",
      "--surface-2": "#eaeef0",
      "--accent": "#234f70",
      "--accent-strong": "#a8c6d8",
      "--accent-light": "#315f7b",
      "--accent-glow": "rgba(35,79,112,0.12)",
      "--accent2": "#846b40",
      "--accent2-soft": "rgba(132,107,64,0.10)",
      "--next": "#a8323b",
      "--next-border": "#a8323b",
      "--next-glow": "rgba(168,50,59,0.12)",
      "--next-ink": "#ffffff",
    },
  },
  {
    id: "ditib",
    label: "DITIB",
    swatch: ["#14b8a6", "#5eead4", "#063b37"],
    vars: {
      "--bg":
        "radial-gradient(120% 85% at 50% -12%, rgba(45,212,191,0.20) 0%, transparent 46%), radial-gradient(95% 60% at 88% 112%, rgba(20,184,166,0.14) 0%, transparent 52%), linear-gradient(160deg, #0b524b 0%, #063b37 48%, #02201d 100%)",
      "--accent": "#2dd4bf",
      "--accent-strong": "#0d9488",
      "--accent-light": "#ccfbf1",
      "--accent-glow": "rgba(20,184,166,0.50)",
      "--accent2": "#5eead4",
      "--accent2-soft": "rgba(94,234,212,0.14)",
      "--next": "#fbbf24",
      "--next-border": "#fde68a",
      "--next-glow": "rgba(251,191,36,0.42)",
    },
  },
  {
    id: "turkish",
    label: "Türkei",
    swatch: ["#e30a17", "#fcd34d", "#240609"],
    vars: {
      "--bg":
        "radial-gradient(120% 85% at 50% -12%, rgba(227,10,23,0.24) 0%, transparent 46%), radial-gradient(95% 60% at 88% 112%, rgba(230,193,95,0.12) 0%, transparent 52%), linear-gradient(160deg, #3a0a0e 0%, #240609 50%, #120305 100%)",
      "--accent": "#f87171",
      "--accent-strong": "#e30a17",
      "--accent-light": "#fee2e2",
      "--accent-glow": "rgba(227,10,23,0.50)",
      "--accent2": "#fcd34d",
      "--accent2-soft": "rgba(252,211,77,0.14)",
      "--next": "#fbbf24",
      "--next-border": "#fde68a",
      "--next-glow": "rgba(251,191,36,0.42)",
    },
  },
  {
    id: "sabah",
    label: "Sabah",
    swatch: ["#d97706", "#0d9488", "#fff8ec"],
    vars: {
      "--bg":
        "radial-gradient(120% 85% at 50% -12%, rgba(251,191,36,0.28) 0%, transparent 46%), radial-gradient(95% 60% at 88% 112%, rgba(45,212,191,0.20) 0%, transparent 52%), linear-gradient(160deg, #fffaf0 0%, #fdf1de 46%, #f8e4bf 100%)",
      "--ink": "#2a2013",
      "--ink-soft": "#8a7452",
      "--surface": "rgba(255,255,255,0.70)",
      "--surface-border": "rgba(217,119,6,0.20)",
      "--surface-2": "rgba(217,119,6,0.08)",
      "--accent": "#d97706",
      "--accent-strong": "#b45309",
      "--accent-light": "#92400e",
      "--accent-glow": "rgba(217,119,6,0.38)",
      "--accent2": "#0d9488",
      "--accent2-soft": "rgba(13,148,136,0.12)",
      "--next": "#0d9488",
      "--next-border": "#5eead4",
      "--next-glow": "rgba(13,148,136,0.45)",
      "--next-ink": "#ffffff",
    },
  },
  {
    id: "turquoise",
    label: "Türkis / Weiß",
    swatch: ["#0d9488", "#ffffff", "#b8ece4"],
    vars: {
      "--bg":
        "radial-gradient(120% 85% at 50% -12%, rgba(255,255,255,0.92) 0%, transparent 50%), radial-gradient(90% 70% at 85% 115%, rgba(45,212,191,0.30) 0%, transparent 55%), linear-gradient(160deg, #d8f6f1 0%, #b8ece4 50%, #9fe3d8 100%)",
      "--ink": "#0b3b38",
      "--ink-soft": "#5c8784",
      "--surface": "rgba(255,255,255,0.72)",
      "--surface-border": "rgba(13,148,136,0.18)",
      "--surface-2": "rgba(13,148,136,0.07)",
      "--accent": "#0d9488",
      "--accent-strong": "#14b8a6",
      "--accent-light": "#0f766e",
      "--accent-glow": "rgba(20,184,166,0.45)",
      "--accent2": "#0e7490",
      "--accent2-soft": "rgba(14,116,144,0.12)",
      "--next": "#f43f5e",
      "--next-border": "#fda4af",
      "--next-glow": "rgba(244,63,94,0.40)",
    },
  },
  {
    id: "pearlTurquoise",
    label: "Perle / Türkis",
    swatch: ["#ffffff", "#14b8a6", "#ef4444"],
    vars: {
      "--bg":
        "radial-gradient(120% 85% at 50% -12%, rgba(20,184,166,0.16) 0%, transparent 48%), radial-gradient(90% 60% at 88% 112%, rgba(239,68,68,0.08) 0%, transparent 52%), linear-gradient(160deg, #ffffff 0%, #f4fdfb 50%, #e6f9f5 100%)",
      "--ink": "#0e2e2c",
      "--ink-soft": "#5f8481",
      "--surface": "rgba(255,255,255,0.78)",
      "--surface-border": "rgba(20,184,166,0.20)",
      "--surface-2": "rgba(20,184,166,0.07)",
      "--accent": "#14b8a6",
      "--accent-strong": "#0d9488",
      "--accent-light": "#0f766e",
      "--accent-glow": "rgba(20,184,166,0.40)",
      "--accent2": "#0e7490",
      "--accent2-soft": "rgba(14,116,144,0.10)",
      "--next": "#ef4444",
      "--next-border": "#fca5a5",
      "--next-glow": "rgba(239,68,68,0.42)",
      "--next-ink": "#ffffff",
    },
  },
  {
    id: "midnight",
    label: "Mitternacht",
    swatch: ["#34d399", "#60a5fa", "#01040f"],
    vars: {
      "--bg":
        "radial-gradient(120% 80% at 50% -10%, rgba(52,211,153,0.12) 0%, transparent 45%), radial-gradient(100% 70% at 85% 110%, rgba(96,165,250,0.12) 0%, transparent 50%), linear-gradient(160deg, #070c1f 0%, #01040f 60%, #01030b 100%)",
      "--accent": "#34d399",
      "--accent-strong": "#10b981",
      "--accent-light": "#d1fae5",
      "--accent-glow": "rgba(16,185,129,0.45)",
      "--accent2": "#60a5fa",
      "--accent2-soft": "rgba(96,165,250,0.12)",
      "--next": "#f97316",
      "--next-border": "#fdba74",
      "--next-glow": "rgba(249,115,22,0.35)",
    },
  },
  {
    id: "gold",
    label: "Gold",
    swatch: ["#f3cf72", "#fcd34d", "#0c0a06"],
    vars: {
      "--bg":
        "radial-gradient(120% 80% at 50% -10%, rgba(245,200,90,0.16) 0%, transparent 45%), radial-gradient(90% 60% at 90% 110%, rgba(214,169,58,0.12) 0%, transparent 50%), linear-gradient(160deg, #1c1608 0%, #0c0a06 60%, #070501 100%)",
      "--accent": "#f3cf72",
      "--accent-strong": "#d6a93a",
      "--accent-light": "#fff4cf",
      "--accent-glow": "rgba(214,169,58,0.45)",
      "--accent2": "#fcd34d",
      "--accent2-soft": "rgba(252,211,77,0.12)",
      "--next": "#f8fafc",
      "--next-border": "#ffffff",
      "--next-glow": "rgba(248,250,252,0.52)",
      "--next-ink": "#1c1608",
    },
  },
  {
    id: "silver",
    label: "Silber",
    swatch: ["#f8fafc", "#cbd5e1", "#0b0f17"],
    vars: {
      "--bg":
        "radial-gradient(120% 80% at 50% -10%, rgba(248,250,252,0.20) 0%, transparent 45%), radial-gradient(90% 60% at 90% 110%, rgba(203,213,225,0.16) 0%, transparent 50%), linear-gradient(160deg, #171d26 0%, #0b0f17 60%, #05070b 100%)",
      "--accent": "#f8fafc",
      "--accent-strong": "#cbd5e1",
      "--accent-light": "#ffffff",
      "--accent-glow": "rgba(226,232,240,0.62)",
      "--accent2": "#e2e8f0",
      "--accent2-soft": "rgba(226,232,240,0.16)",
      "--next": "#f8fafc",
      "--next-border": "#ffffff",
      "--next-glow": "rgba(248,250,252,0.52)",
      "--next-ink": "#171d26",
    },
  },
  {
    id: "whiteGold",
    label: "Weiß / Gold",
    swatch: ["#ffffff", "#d6a93a", "#f7ead0"],
    vars: {
      "--bg":
        "radial-gradient(120% 85% at 50% -12%, rgba(255,255,255,0.96) 0%, transparent 50%), radial-gradient(95% 65% at 88% 112%, rgba(214,169,58,0.22) 0%, transparent 54%), linear-gradient(160deg, #ffffff 0%, #f8f1e2 52%, #ead9b8 100%)",
      "--ink": "#1f2937",
      "--ink-soft": "#6b5b35",
      "--surface": "rgba(255,255,255,0.72)",
      "--surface-border": "rgba(214,169,58,0.22)",
      "--surface-2": "rgba(214,169,58,0.10)",
      "--accent": "#d6a93a",
      "--accent-strong": "#b8860b",
      "--accent-light": "#7c5d13",
      "--accent-glow": "rgba(214,169,58,0.42)",
      "--accent2": "#f3cf72",
      "--accent2-soft": "rgba(214,169,58,0.16)",
      "--next": "#b8860b",
      "--next-border": "#d6a93a",
      "--next-glow": "rgba(214,169,58,0.40)",
    },
  },
  {
    id: "emerald",
    label: "Smaragd",
    swatch: ["#34d399", "#2dd4bf", "#04130d"],
    vars: {
      "--bg":
        "radial-gradient(120% 80% at 50% -10%, rgba(52,211,153,0.18) 0%, transparent 45%), radial-gradient(90% 60% at 12% 112%, rgba(45,212,191,0.12) 0%, transparent 52%), linear-gradient(160deg, #06281d 0%, #04130d 60%, #020b07 100%)",
      "--accent": "#34d399",
      "--accent-strong": "#059669",
      "--accent-light": "#d1fae5",
      "--accent-glow": "rgba(16,185,129,0.50)",
      "--accent2": "#2dd4bf",
      "--accent2-soft": "rgba(45,212,191,0.12)",
      "--next": "#fbbf24",
      "--next-border": "#fde68a",
      "--next-glow": "rgba(251,191,36,0.40)",
    },
  },
  {
    id: "indigo",
    label: "Indigo",
    swatch: ["#a78bfa", "#22d3ee", "#0a0a1f"],
    vars: {
      "--bg":
        "radial-gradient(120% 80% at 50% -10%, rgba(167,139,250,0.20) 0%, transparent 45%), radial-gradient(90% 60% at 85% 110%, rgba(34,211,238,0.12) 0%, transparent 50%), linear-gradient(160deg, #161636 0%, #0a0a1f 60%, #06061a 100%)",
      "--accent": "#a78bfa",
      "--accent-strong": "#7c3aed",
      "--accent-light": "#ede9fe",
      "--accent-glow": "rgba(124,58,237,0.50)",
      "--accent2": "#22d3ee",
      "--accent2-soft": "rgba(34,211,238,0.12)",
      "--next": "#f472b6",
      "--next-border": "#fbcfe8",
      "--next-glow": "rgba(244,114,182,0.40)",
    },
  },
  {
    id: "slate",
    label: "Schiefer",
    swatch: ["#e2e8f0", "#38bdf8", "#0b0f17"],
    vars: {
      "--bg":
        "radial-gradient(120% 80% at 50% -10%, rgba(56,189,248,0.12) 0%, transparent 45%), linear-gradient(160deg, #131923 0%, #0b0f17 60%, #080b12 100%)",
      "--accent": "#e2e8f0",
      "--accent-strong": "#cbd5e1",
      "--accent-light": "#f8fafc",
      "--accent-glow": "rgba(226,232,240,0.35)",
      "--accent2": "#38bdf8",
      "--accent2-soft": "rgba(56,189,248,0.12)",
      "--next": "#38bdf8",
      "--next-border": "#bae6fd",
      "--next-glow": "rgba(56,189,248,0.40)",
    },
  },
];

export const DEFAULT_AUTO_THEME = {
  enabled: false,
  dayTheme: "whiteGold",
  nightTheme: "midnight",
};

// Neutralfarben (Text/Flächen). Standard = dunkles Design; helle Themes überschreiben sie.
export const NEUTRAL_DARK = {
  "--ink": "#ffffff",
  "--ink-soft": "#94a3b8",
  "--surface": "rgba(15,23,42,0.6)",
  "--surface-border": "rgba(255,255,255,0.10)",
  "--surface-2": "rgba(255,255,255,0.05)",
  "--next-ink": "#ffffff",
};

export const isThemeId = (id) => UI_THEMES.some((t) => t.id === id);

export const GLASS = "bg-[var(--surface)] border-[color:var(--surface-border)] backdrop-blur-3xl shadow-2xl";

// Welches Theme gilt gerade? Im Automatikmodus Nacht = ab 30 Min. vor Akşam bis Sonnenaufgang.
export function resolveTheme({ now, times, uiTheme, autoTheme }) {
  const byId = (id) => UI_THEMES.find((t) => t.id === id) ?? UI_THEMES[0];
  if (!autoTheme.enabled) return { theme: byId(uiTheme), phase: "manual" };

  const isNight = now.isBefore(times.sunrise) || !now.isBefore(times.maghrib.subtract(30, "minute"));
  return {
    theme: byId(isNight ? autoTheme.nightTheme : autoTheme.dayTheme),
    phase: isNight ? "night" : "day",
  };
}

export const MIHRAB_BACKGROUNDS = [
  { id: "selcuklu", label: "Selçuklu", sub: "Rotierendes Medaillon" },
  { id: "ottoman", label: "Osmanlı", sub: "Wappen / Arma" },
];
