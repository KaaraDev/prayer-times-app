import { useMemo } from "react";
import { CreatorBadge } from "@/components/CreatorBadge";
import { Stage } from "@/components/Stage";
import { SettingsSheet } from "@/components/settings/SettingsSheet";
import { useCalendar } from "@/hooks/useCalendar";
import { useNow } from "@/hooks/useNow";
import { useQuote } from "@/hooks/useQuote";
import { useReligiousDays } from "@/hooks/useReligiousDays";
import { useSettings } from "@/hooks/useSettings";
import { useSidePanelImages } from "@/hooks/useSidePanelImages";
import { useWeather } from "@/hooks/useWeather";
import { LAYOUTS } from "@/layouts";
import { getMoonPhase } from "@/lib/moon";
import { getPrayerState } from "@/lib/prayerTimes";
import { getQuoteFontSize } from "@/lib/quotes";
import { NEUTRAL_DARK, resolveTheme } from "@/lib/themes";
import { toIsoDate } from "@/lib/time";

export default function App() {
  const settings = useSettings();
  const { config, layout, uiTheme, autoTheme, sidePanelMode } = settings;

  const now = useNow(config.tz);
  const todayIso = toIsoDate(now);
  const calendar = useCalendar();
  const weather = useWeather(config, now);
  const quote = useQuote();
  const religiousDays = useReligiousDays({ calendar, todayIso, tz: config.tz });
  const sidePanelImages = useSidePanelImages();

  const prayer = useMemo(() => getPrayerState({ now, calendar, config }), [now, calendar, config]);
  const { theme, phase: themePhase } = resolveTheme({ now, times: prayer.times, uiTheme, autoTheme });
  // Gerundet (Schritte von ~4 Min.), damit der Mond nicht jede Sekunde neu gezeichnet wird
  const moonPhase = Number(getMoonPhase(now.toDate()).toFixed(4));

  // Alles, was ein Layout zum Anzeigen braucht
  const view = {
    config,
    now,
    theme,
    weather,
    times: prayer.times,
    upcoming: prayer.upcoming,
    currentPrayerKey: prayer.current.key,
    currentStart: prayer.current.start,
    currentLabel: prayer.currentLabel,
    highlightedNextKey: prayer.highlightedNextKey,
    remaining: prayer.remaining,
    progressPct: prayer.progressPct,
    sabahTime: prayer.sabahTime,
    nextSabahTime: prayer.nextSabahTime,
    iqamaTime: prayer.iqamaTime,
    showIqama: prayer.showIqama,
    hijriText: calendar?.[todayIso]?.hijri || "--",
    specialDay: religiousDays.specialDay,
    quote,
    quoteFontSize: getQuoteFontSize(quote.text),
    moonPhase,
    moonDesign: settings.moonDesign,
    mihrabBg: settings.mihrabBg,
    neubauScene: settings.neubauScene,
    sidePanelImages: sidePanelMode === "images" ? sidePanelImages.images : [],
  };

  const { Component: Layout } = LAYOUTS.find((l) => l.id === layout) ?? LAYOUTS[0];

  return (
    <div
      lang="tr"
      style={{ ...NEUTRAL_DARK, ...theme.vars, background: theme.vars["--bg"] }}
      className="relative h-screen w-full text-[color:var(--ink)] font-sans overflow-hidden transition-colors duration-700"
    >
      <Stage>
        <Layout view={view} />
        {settings.showCreatorBadge && (
          <div className="absolute bottom-1 right-1 z-50">
            <CreatorBadge />
          </div>
        )}
      </Stage>

      <div className="absolute bottom-4 right-4 z-50 opacity-30 hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <SettingsSheet
          settings={settings}
          religiousDays={religiousDays}
          sidePanelImages={sidePanelImages}
          themePhase={themePhase}
          moonPhase={moonPhase}
        />
      </div>
    </div>
  );
}
