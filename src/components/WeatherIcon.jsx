import { memo, useId } from "react";

const CLOUD = "M29 76A16 16 0 0 1 27.2 44.1A22 22 0 0 1 70.5 42.2A17 17 0 0 1 73 76Z";
const SPARKLE = "M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10Z";
const DROP = "M0 -9C4 -3 5.5 0 5.5 3.2A5.5 5.5 0 0 1 -5.5 3.2C-5.5 0 -4 -3 0 -9Z";
const BOLT = "M55 56L39 80H50L45 98L66 72H54L60 56Z";
const FLAKE = "M0 -7V7M-6 -3.5L6 3.5M-6 3.5L6 -3.5";

// Woraus sich jedes Symbol zusammensetzt: Himmel hinter der Wolke, helle oder
// dunkle Wolke und was aus ihr fällt [Form, x, y, Größe]
const PARTS = {
  clear: { sky: "alone" },
  fair: { sky: "large", cloud: "light", cloudAt: "translate(38 38) scale(0.66)" },
  cloudy: { sky: "small", cloud: "light" },
  overcast: { cloud: "light", behind: true },
  fog: { cloud: "light", fog: true },
  drizzle: { cloud: "light", falling: [["drop", 38, 88, 0.95], ["drop", 62, 88, 0.95]] },
  rain: { cloud: "dark", falling: [["drop", 30, 88, 1.3], ["drop", 51, 94, 1.3], ["drop", 72, 88, 1.3]] },
  shower: { sky: "small", cloud: "light", falling: [["drop", 30, 88, 1.3], ["drop", 51, 94, 1.3], ["drop", 72, 88, 1.3]] },
  sleet: { cloud: "dark", falling: [["drop", 28, 88, 1.3], ["flake", 51, 92, 1.25], ["drop", 74, 88, 1.3]] },
  snow: { cloud: "light", falling: [["flake", 28, 88, 1.25], ["flake", 51, 94, 1.25], ["flake", 74, 88, 1.25]] },
  thunder: { cloud: "dark", bolt: true, falling: [["drop", 24, 88, 1.3], ["drop", 81, 88, 1.3]] },
};

// Lage der Sonne (oder der Sterne): allein, halb oder fast ganz verdeckt
const SKY_AT = {
  alone: "translate(50 50) scale(1.3)",
  large: "translate(44 43) scale(1.15)",
  small: "translate(71 36) scale(0.8)",
};

// Farbiges Wettersymbol, lesbar auf hellem wie auf dunklem Grund. Bewegt sich
// nur mit CSS, mit `still` gar nicht. Bei klarer Nacht stehen Sterne da statt
// eines Mondes, denn die echte Mondphase steht daneben.
export const WeatherIcon = memo(function WeatherIcon({ kind, night = false, still = false, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const { sky, cloud, cloudAt, behind, fog, bolt, falling = [] } = PARTS[kind];
  const move = (name) => (still ? undefined : `weather-${name}`);
  const url = (name) => `url(#${uid}-${name})`;
  const lift = falling.length || fog ? -14 : 0; // Platz für das, was unter der Wolke steht

  return (
    <svg viewBox="0 0 100 100" className={`shrink-0 overflow-visible ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id={`${uid}-sun`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#fff0a6" />
          <stop offset="0.5" stopColor="#ffc935" />
          <stop offset="1" stopColor="#f79a0c" />
        </radialGradient>
        <linearGradient id={`${uid}-light`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#e6eef6" />
          <stop offset="1" stopColor="#a9bccf" />
        </linearGradient>
        <linearGradient id={`${uid}-dark`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#c6d3df" />
          <stop offset="1" stopColor="#6f859b" />
        </linearGradient>
        <linearGradient id={`${uid}-drop`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#7cc8ff" />
          <stop offset="1" stopColor="#2b8cec" />
        </linearGradient>
      </defs>

      {sky && (
        <g transform={`translate(0 ${lift})`}>
          <g transform={SKY_AT[sky]}>{night ? <Stars alone={sky === "alone"} twinkle={move("twinkle")} /> : <Sun fill={url("sun")} spin={move("spin")} />}</g>
        </g>
      )}
      {behind && <path d={CLOUD} transform="translate(33 -6) scale(0.72)" fill={url("dark")} />}
      {cloud && (
        <g transform={cloudAt ?? `translate(0 ${lift})`}>
          <path className={move("drift")} d={CLOUD} fill={url(cloud)} stroke="#4d6782" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>
      )}
      {fog && [74, 85, 96].map((y, i) => (
        <path key={y} className={move("drift")} style={{ animationDelay: `${-i * 2}s` }} d={i === 1 ? `M26 ${y}H84` : `M16 ${y}H74`} stroke="#9fb3c6" strokeWidth="5" strokeLinecap="round" />
      ))}
      {bolt && <path className={move("flash")} d={BOLT} fill="#ffc52e" stroke="#e08a00" strokeWidth="1.5" strokeLinejoin="round" />}
      {falling.map(([shape, x, y, size], i) => (
        <g key={x} transform={`translate(${x} ${y - 8}) scale(${size})`}>
          <g className={move("fall")} style={{ animationDelay: `${-i * 0.55}s`, animationDuration: shape === "flake" ? "3s" : undefined }}>
            {shape === "drop" ? (
              <path d={DROP} transform="rotate(14)" fill={url("drop")} />
            ) : (
              <path d={FLAKE} stroke="#6fbdf5" strokeWidth="3.2" strokeLinecap="round" />
            )}
          </g>
        </g>
      ))}
    </svg>
  );
});

function Sun({ fill, spin }) {
  return (
    <>
      <g className={spin} stroke="#ffb71f" strokeWidth="5" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => <path key={i} d="M0 -27V-33" transform={`rotate(${i * 45})`} />)}
      </g>
      <circle r="20" fill={fill} />
    </>
  );
}

function Stars({ alone, twinkle }) {
  const stars = alone ? [[-4, 4, 2.3], [20, -18, 1.3], [18, 22, 0.95]] : [[-2, -8, 1.5], [18, 4, 0.9]];
  return stars.map(([x, y, size], i) => (
    <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
      <path className={twinkle} style={{ animationDelay: `${-i * 1.3}s` }} d={SPARKLE} fill="#ffd45e" />
    </g>
  ));
}
