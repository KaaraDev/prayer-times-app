import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const FIELD = "rounded border border-white/10 bg-white/5 px-2 py-1 text-xs text-white";

function TimeField({ label, value, onChange }) {
  return (
    <label className="flex items-center gap-2">
      <span className="text-xs text-slate-400 shrink-0">{label}</span>
      <input
        type="time"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        style={{ colorScheme: "dark" }}
        className={`w-full min-w-0 ${FIELD}`}
      />
    </label>
  );
}

function DayEditor({ day, isTest, onToggleTest, onChange }) {
  return (
    <div className={`rounded-2xl border p-3 ${isTest ? "border-emerald-400 bg-emerald-500/10" : "border-white/10 bg-white/5"}`}>
      <div className="mb-2 flex items-start justify-between gap-2">
        <textarea
          aria-label="Titel"
          value={day.title}
          onChange={(e) => onChange({ title: e.target.value })}
          rows={2}
          className="flex-1 resize-none bg-transparent text-sm font-medium leading-tight text-white"
        />
        <button
          type="button"
          aria-pressed={isTest}
          onClick={onToggleTest}
          className={`shrink-0 rounded-lg border px-2 py-1 text-xs ${isTest ? "border-emerald-300 bg-emerald-500 text-black" : "border-white/20 text-slate-200 hover:bg-white/10"}`}
        >
          {isTest ? "Test an" : "Test"}
        </button>
      </div>
      <input
        type="date"
        aria-label="Datum"
        value={day.date || ""}
        onChange={(e) => onChange({ date: e.target.value })}
        style={{ colorScheme: "dark" }}
        className={FIELD}
      />
      {day.type === "eid" && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <TimeField label="Sabah" value={day.sabahTime} onChange={(sabahTime) => onChange({ sabahTime })} />
          <TimeField label="Bayram" value={day.prayerTime} onChange={(prayerTime) => onChange({ prayerTime })} />
        </div>
      )}
    </div>
  );
}

export function ReligiousDaysSection({ religiousDays }) {
  const { days, auto, setAuto, updateDay, testDayId, setTestDayId } = religiousDays;

  return (
    <div className="mt-8 mb-6">
      <Label>Religiöse Tage</Label>
      <p className="mt-1 mb-3 text-xs text-slate-400">
        Datum &amp; Zeiten anpassen. Kandil-Nächte stehen auf dem Abend, an dem sie beginnen.
        „Test“ zeigt den Tag sofort aktiv an (nur zum Prüfen, bis zum nächsten Neuladen).
      </p>

      <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
        <div>
          <Label htmlFor="religious-days-auto" className="text-xs text-white">Automatisch berechnen</Label>
          <p className="text-xs text-slate-400">Aus dem Diyanet-Hijri-Kalender - eigene Änderungen unten schalten das ab.</p>
        </div>
        <Switch id="religious-days-auto" checked={auto} onCheckedChange={setAuto} />
      </div>

      {testDayId && (
        <button
          type="button"
          onClick={() => setTestDayId(null)}
          className="mb-3 w-full rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs text-amber-200 hover:bg-amber-500/25"
        >
          ⚠ Test-Modus aktiv – beenden
        </button>
      )}

      <div className="flex flex-col gap-3">
        {days.map((day) => (
          <DayEditor
            key={day.id}
            day={day}
            isTest={testDayId === day.id}
            onToggleTest={() => setTestDayId(testDayId === day.id ? null : day.id)}
            onChange={(patch) => updateDay(day.id, patch)}
          />
        ))}
      </div>
    </div>
  );
}
