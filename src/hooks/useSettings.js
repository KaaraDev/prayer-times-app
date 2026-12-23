import { DEFAULT_CONFIG, normalizeConfig } from "@/lib/config";
import { MOON_DESIGNS } from "@/lib/moon";
import { DEFAULT_AUTO_THEME, MIHRAB_BACKGROUNDS, UI_THEMES, isThemeId } from "@/lib/themes";
import { bool, json, oneOf } from "@/lib/storage";
import { LAYOUTS } from "@/layouts";
import { SCENE_MODES } from "@/layouts/neubau/scenes";
import { usePersistentState } from "./usePersistentState";

const ids = (options) => oneOf(options.map((o) => o.id));

const CODECS = {
  config: json(normalizeConfig),
  layout: ids(LAYOUTS),
  uiTheme: ids(UI_THEMES),
  autoTheme: json((saved) => ({
    enabled: Boolean(saved?.enabled),
    dayTheme: isThemeId(saved?.dayTheme) ? saved.dayTheme : DEFAULT_AUTO_THEME.dayTheme,
    nightTheme: isThemeId(saved?.nightTheme) ? saved.nightTheme : DEFAULT_AUTO_THEME.nightTheme,
  })),
  moonDesign: ids(MOON_DESIGNS),
  mihrabBg: ids(MIHRAB_BACKGROUNDS),
  neubauScene: ids(SCENE_MODES),
  sidePanelMode: oneOf(["content", "images"]),
};

// Alle Einstellungen der Anzeige, jeweils im localStorage gespeichert.
export function useSettings() {
  const [config, setConfig] = usePersistentState("prayer_tv_config", CODECS.config, DEFAULT_CONFIG);
  const [layout, setLayout] = usePersistentState("prayer_layout", CODECS.layout, LAYOUTS[0].id);
  const [uiTheme, setUiTheme] = usePersistentState("prayer_ui_theme", CODECS.uiTheme, "iznik");
  const [autoTheme, setAutoTheme] = usePersistentState("prayer_auto_theme", CODECS.autoTheme, DEFAULT_AUTO_THEME);
  const [moonDesign, setMoonDesign] = usePersistentState("prayer_moon_design", CODECS.moonDesign, "classic");
  const [mihrabBg, setMihrabBg] = usePersistentState("prayer_mihrab_bg", CODECS.mihrabBg, "selcuklu");
  const [neubauScene, setNeubauScene] = usePersistentState("prayer_neubau_scene", CODECS.neubauScene, "auto");
  const [showCreatorBadge, setShowCreatorBadge] = usePersistentState("prayer_creator_badge", bool, true);
  const [sidePanelMode, setSidePanelMode] = usePersistentState("prayer_side_panel_mode", CODECS.sidePanelMode, "content");

  return {
    config, setConfig,
    layout, setLayout,
    uiTheme, setUiTheme,
    autoTheme, setAutoTheme,
    moonDesign, setMoonDesign,
    mihrabBg, setMihrabBg,
    neubauScene, setNeubauScene,
    showCreatorBadge, setShowCreatorBadge,
    sidePanelMode, setSidePanelMode,
  };
}
