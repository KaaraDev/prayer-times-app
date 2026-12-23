import dayjs, { DEFAULT_TZ } from "@/lib/time";

// Analoge Uhr, deren Zeiger permanent auf die Fajr-Fard-Zeit (Sonnenaufgang - 45 Min) zeigen
export function FajrAnalogClock({ size = 110, time, tz = DEFAULT_TZ }) {
  const t = dayjs(time).tz(tz);
  const hours = t.hour() % 12;
  const minutes = t.minute();
  const cx = 50, cy = 50;
  const toXY = (angleDeg, len) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + len * Math.cos(rad), y: cy + len * Math.sin(rad) };
  };
  const hourPt = toXY(hours * 30 + minutes * 0.5, 24);
  const minutePt = toXY(minutes * 6, 34);
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const angle = i * 30;
    const major = i % 3 === 0;
    const outer = toXY(angle, 44);
    const inner = toXY(angle, major ? 36 : 39);
    return { ...outer, x2: inner.x, y2: inner.y, major };
  });

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="shrink-0">
      <circle cx={cx} cy={cy} r="46" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2" />
      {ticks.map((tk, i) => (
        <line
          key={i}
          x1={tk.x2} y1={tk.y2} x2={tk.x} y2={tk.y}
          stroke={tk.major ? "var(--accent)" : "var(--ink-soft)"}
          strokeWidth={tk.major ? 2 : 1}
          strokeLinecap="round"
        />
      ))}
      <line x1={cx} y1={cy} x2={hourPt.x} y2={hourPt.y} stroke="var(--ink)" strokeWidth="3.4" strokeLinecap="round" />
      <line x1={cx} y1={cy} x2={minutePt.x} y2={minutePt.y} stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="2.6" fill="var(--accent)" />
    </svg>
  );
}
