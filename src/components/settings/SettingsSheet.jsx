import { Settings } from "lucide-react";
import { MoonPhase } from "@/components/MoonPhase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { LAYOUTS } from "@/layouts";
import { SCENE_MODES } from "@/layouts/neubau/scenes";
import { MOON_DESIGNS } from "@/lib/moon";
import { MIHRAB_BACKGROUNDS } from "@/lib/themes";
import { ImagesSection } from "./ImagesSection";
import { OptionButton } from "./OptionButton";
import { ReligiousDaysSection } from "./ReligiousDaysSection";
import { ThemeSection } from "./ThemeSection";

export function SettingsSheet({ settings, religiousDays, sidePanelImages, themePhase, moonPhase }) {
  const {
    config, setConfig, layout, setLayout, moonDesign, setMoonDesign,
    mihrabBg, setMihrabBg, neubauScene, setNeubauScene, showCreatorBadge, setShowCreatorBadge,
  } = settings;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Konfiguration öffnen"
          className="hover:bg-[var(--surface-2)] hover:text-[color:var(--ink)]"
        >
          <Settings className="h-4 w-4" />
        </Button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined} className="bg-slate-950 text-white border-white/10 overflow-y-auto">
        <SheetHeader><SheetTitle>Konfiguration</SheetTitle></SheetHeader>

        <div className="mt-4 flex items-center justify-between">
          <Label htmlFor="creator-badge">Creator-Badge anzeigen</Label>
          <Switch id="creator-badge" checked={showCreatorBadge} onCheckedChange={setShowCreatorBadge} />
        </div>

        <div className="mt-4">
          <Label htmlFor="mosque-name">Moschee Name</Label>
          <Input
            id="mosque-name"
            value={config.name}
            onChange={(e) => setConfig((prev) => ({ ...prev, name: e.target.value }))}
            className="bg-white/5 mt-2"
          />
        </div>

        <ImagesSection settings={settings} sidePanelImages={sidePanelImages} />

        <div className="mt-8">
          <Label>Layout</Label>
          <div className="grid grid-cols-2 gap-3 mt-3">
            {LAYOUTS.map((l) => (
              <OptionButton key={l.id} selected={layout === l.id} onClick={() => setLayout(l.id)}>{l.label}</OptionButton>
            ))}
          </div>
        </div>

        {layout === "neubau" && (
          <div className="mt-8">
            <Label>Szene</Label>
            <p className="mt-1 text-xs text-slate-400">
              Im Betrieb „Wechselnd“. Eine feste Szene ist zum Testen gedacht und bleibt auch vor dem Gebet stehen.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-3">
              {SCENE_MODES.map((s) => (
                <OptionButton key={s.id} selected={neubauScene === s.id} onClick={() => setNeubauScene(s.id)}>{s.label}</OptionButton>
              ))}
            </div>
          </div>
        )}

        {layout === "mihrab" && (
          <div className="mt-8">
            <Label>Mihrab Hintergrund</Label>
            <div className="grid grid-cols-2 gap-3 mt-3">
              {MIHRAB_BACKGROUNDS.map((b) => (
                <OptionButton key={b.id} selected={mihrabBg === b.id} onClick={() => setMihrabBg(b.id)} className="text-left">
                  <div className="font-medium">{b.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{b.sub}</div>
                </OptionButton>
              ))}
            </div>
          </div>
        )}

        {LAYOUTS.find((l) => l.id === layout)?.ownColors ? (
          <div className="mt-8">
            <Label>Farbschema</Label>
            <p className="mt-2 text-sm text-slate-400">
              Dieses Layout hat eigene Farben: Das Bild der Moschee wechselt mit den Gebetszeiten von der Morgendämmerung bis zur Nacht.
            </p>
          </div>
        ) : (
          <ThemeSection settings={settings} themePhase={themePhase} />
        )}

        <div className="mt-8">
          <Label>Mond-Design</Label>
          <div className="grid grid-cols-3 gap-3 mt-3">
            {MOON_DESIGNS.map((d) => (
              <OptionButton
                key={d.id}
                selected={moonDesign === d.id}
                onClick={() => setMoonDesign(d.id)}
                className="flex flex-col items-center gap-2"
              >
                <MoonPhase size={64} phase={moonPhase} variant={d.id} />
                <span className="text-xs text-slate-300">{d.label}</span>
              </OptionButton>
            ))}
          </div>
        </div>

        <ReligiousDaysSection religiousDays={religiousDays} />
      </SheetContent>
    </Sheet>
  );
}
