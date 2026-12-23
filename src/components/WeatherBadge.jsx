import { Cloud, CloudLightning, CloudRain, CloudSnow, Sun } from "lucide-react";

function WeatherIcon({ code, ...props }) {
  if (code === 0) return <Sun {...props} />;
  if (code <= 3) return <Cloud {...props} />;
  if (code <= 48) return <Cloud {...props} />;
  if (code <= 67) return <CloudRain {...props} />;
  if (code <= 77) return <CloudSnow {...props} />;
  if (code <= 82) return <CloudRain {...props} />;
  if (code <= 86) return <CloudSnow {...props} />;
  return <CloudLightning {...props} />;
}

export function WeatherBadge({ weather, iconSize = "h-9 w-9", textSize = "text-4xl" }) {
  if (!weather) return null;
  return (
    <div className="flex items-center gap-2 text-[color:var(--ink-soft)]">
      <WeatherIcon code={weather.code} className={iconSize} />
      <span className={`${textSize} font-medium tabular-nums`}>{weather.temp}°C</span>
    </div>
  );
}
