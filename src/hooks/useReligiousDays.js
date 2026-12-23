import { useMemo, useState } from "react";
import { bool, json } from "@/lib/storage";
import { DEFAULT_RELIGIOUS_DAYS, deriveReligiousDays, getSpecialDay } from "@/lib/religiousDays";
import { usePersistentState } from "./usePersistentState";

const DAYS_CODEC = json((days) => {
  if (!Array.isArray(days) || !days.length) throw new Error("Ungültige Liste religiöser Tage");
  return days;
});

export function useReligiousDays({ calendar, todayIso, tz }) {
  // Solange auto aktiv ist, wird die Liste aus dem Diyanet-Hijri-Kalender
  // berechnet; manualDays gilt nur, wenn auto aus ist.
  const [auto, setAutoState] = usePersistentState("prayer_religious_days_auto", bool, true);
  const [manualDays, setManualDays] = usePersistentState("prayer_religious_days", DAYS_CODEC, DEFAULT_RELIGIOUS_DAYS);
  // Bewusst nicht gespeichert: ein vergessener Test soll keinen Neustart überleben.
  const [testDayId, setTestDayId] = useState(null);

  const derived = useMemo(() => deriveReligiousDays(calendar, todayIso), [calendar, todayIso]);
  const days = auto ? derived ?? DEFAULT_RELIGIOUS_DAYS : manualDays;

  // Beim Abschalten mit den zuletzt berechneten Werten weiterarbeiten
  const setAuto = (on) => {
    if (!on) setManualDays(days);
    setAutoState(on);
  };

  // Eine manuelle Änderung schaltet auto ab, damit sie nicht überschrieben wird
  const updateDay = (id, patch) => {
    setManualDays(days.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    setAutoState(false);
  };

  const specialDay = useMemo(
    () => getSpecialDay({ days, todayIso, testDayId, tz }),
    [days, todayIso, testDayId, tz]
  );

  return { days, auto, setAuto, updateDay, testDayId, setTestDayId, specialDay };
}
