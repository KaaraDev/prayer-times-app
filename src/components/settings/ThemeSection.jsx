import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { UI_THEMES } from "@/lib/themes";
import { OptionButton } from "./OptionButton";

const PHASE_LABELS = { night: "Nacht", day: "Tag", manual: "Manuell" };

function ThemePicker({ selectedId, onSelect }) {
  return (
    <div className="grid grid-cols-2 gap-3 mt-3">
      {UI_THEMES.map((t) => (
        <OptionButton key={t.id} selected={selectedId === t.id} onClick={() => onSelect(t.id)} className="flex items-center gap-3">
          <span className="flex shrink-0 -space-x-1.5">
            {t.swatch.map((c) => (
              <span key={c} className="h-5 w-5 rounded-full border border-black/40" style={{ background: c }} />
            ))}
          </span>
          <span className="text-left">{t.label}</span>
        </OptionButton>
      ))}
    </div>
  );
}

export function ThemeSection({ settings, themePhase }) {
  const { uiTheme, setUiTheme, autoTheme, setAutoTheme } = settings;
  const patch = (change) => setAutoTheme((prev) => ({ ...prev, ...change }));

  return (
    <div className="mt-8">
      <Label>Farbschema</Label>
      <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-3">
        <div>
          <Label htmlFor="auto-theme" className="text-slate-100">Automatischer Tag/Nacht-Modus</Label>
          <div className="mt-1 text-xs text-slate-400">Aktiv: {PHASE_LABELS[themePhase]}</div>
        </div>
        <Switch id="auto-theme" checked={autoTheme.enabled} onCheckedChange={(enabled) => patch({ enabled })} />
      </div>

      {autoTheme.enabled ? (
        <div className="mt-5 flex flex-col gap-5">
          <div>
            <Label>Tag-Modus</Label>
            <ThemePicker selectedId={autoTheme.dayTheme} onSelect={(dayTheme) => patch({ dayTheme })} />
          </div>
          <div>
            <Label>Nacht-Modus</Label>
            <ThemePicker selectedId={autoTheme.nightTheme} onSelect={(nightTheme) => patch({ nightTheme })} />
          </div>
        </div>
      ) : (
        <ThemePicker selectedId={uiTheme} onSelect={setUiTheme} />
      )}
    </div>
  );
}
