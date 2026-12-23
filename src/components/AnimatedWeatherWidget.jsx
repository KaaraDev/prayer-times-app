import { memo } from "react";
import { motion } from "framer-motion";

// Animiertes Wetter-Icon mit Temperatur
export const AnimatedWeatherWidget = memo(function AnimatedWeatherWidget({ weather, iconBox = "w-[88px] h-[88px]", textSize = "text-5xl" }) {
  if (!weather) return null;
  const { temp, code } = weather;

  const isRainy    = (code >= 51 && code <= 67) || (code >= 80 && code <= 82);
  const isSnowy    = (code >= 71 && code <= 77) || (code >= 85 && code <= 86);
  const isThundery = code >= 95;
  const isClear    = code === 0;
  const isPartly   = code >= 1 && code <= 3;
  const isCloudy   = !isClear && !isPartly && !isRainy && !isSnowy && !isThundery;

  const drops = [
    { x: 30, delay: 0 }, { x: 44, delay: 0.22 }, { x: 58, delay: 0.44 },
    { x: 36, delay: 0.11 }, { x: 51, delay: 0.33 }, { x: 65, delay: 0.55 },
  ];

  const renderIcon = () => {
    if (isClear) return (
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <defs>
          <radialGradient id="wSunG" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
        </defs>
        <motion.circle cx="50" cy="50" r="26" fill="#f59e0b" opacity="0.15"
          initial={{ r: 26, opacity: 0.15 }}
          animate={{ r: [26, 33, 26], opacity: [0.15, 0.05, 0.15] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }} />
        <circle cx="50" cy="50" r="18" fill="url(#wSunG)"
          style={{ filter: "drop-shadow(0 0 10px rgba(245,158,11,0.7))" }} />
        <motion.g animate={{ rotate: 360 }}
          transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "50px 50px" }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <line key={i} x1="50" y1="27" x2="50" y2="19"
              stroke="#fde68a" strokeWidth="3" strokeLinecap="round"
              transform={`rotate(${i * 45} 50 50)`} opacity="0.9" />
          ))}
        </motion.g>
      </svg>
    );

    if (isPartly) return (
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <motion.circle cx="66" cy="36" r="14" fill="#fbbf24"
          animate={{ opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          style={{ filter: "drop-shadow(0 0 6px rgba(251,191,36,0.65))" }} />
        <motion.g animate={{ x: [0, 4, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
          <circle cx="36" cy="56" r="14" fill="#94a3b8" />
          <circle cx="52" cy="50" r="18" fill="#94a3b8" />
          <circle cx="67" cy="56" r="12" fill="#94a3b8" />
          <rect x="22" y="54" width="57" height="20" rx="6" fill="#94a3b8" />
        </motion.g>
      </svg>
    );

    if (isCloudy) return (
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <motion.g animate={{ x: [0, 5, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
          <circle cx="36" cy="46" r="16" fill="#94a3b8" />
          <circle cx="54" cy="40" r="20" fill="#94a3b8" />
          <circle cx="70" cy="46" r="14" fill="#94a3b8" />
          <rect x="20" y="44" width="64" height="24" rx="6" fill="#94a3b8" />
        </motion.g>
        {[66, 74, 82].map((y, i) => (
          <motion.line key={i} x1="28" y1={y} x2="72" y2={y}
            stroke="#94a3b8" strokeWidth="3" strokeLinecap="round"
            animate={{ x1: [28, 22, 28], x2: [72, 78, 72], opacity: [0.45, 0.75, 0.45] }}
            transition={{ duration: 4, repeat: Infinity, delay: i * 0.6, ease: "easeInOut" }} />
        ))}
      </svg>
    );

    if (isRainy) return (
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <circle cx="34" cy="40" r="14" fill="#64748b" />
        <circle cx="51" cy="34" r="18" fill="#64748b" />
        <circle cx="67" cy="40" r="12" fill="#64748b" />
        <rect x="20" y="38" width="59" height="18" rx="5" fill="#64748b" />
        {drops.map(({ x, delay }, i) => (
          <motion.line key={i} x1={x} y1="60" x2={x - 5} y2="76"
            stroke="#60a5fa" strokeWidth="2.5" strokeLinecap="round"
            animate={{ opacity: [0, 0.9, 0.9, 0], y: [0, 0, 16, 16] }}
            transition={{ duration: 0.85, repeat: Infinity, delay, ease: "easeIn" }} />
        ))}
      </svg>
    );

    if (isSnowy) return (
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <circle cx="34" cy="38" r="14" fill="#64748b" />
        <circle cx="51" cy="32" r="18" fill="#64748b" />
        <circle cx="67" cy="38" r="12" fill="#64748b" />
        <rect x="20" y="36" width="59" height="18" rx="5" fill="#64748b" />
        {drops.map(({ x, delay }, i) => (
          <motion.g key={i}
            animate={{ opacity: [0, 0.9, 0.9, 0], y: [0, 0, 22, 22] }}
            transition={{ duration: 1.8, repeat: Infinity, delay, ease: "easeIn" }}>
            <circle cx={x} cy="62" r="3" fill="#bfdbfe" />
            <line x1={x - 5} y1="62" x2={x + 5} y2="62" stroke="#bfdbfe" strokeWidth="1.5" />
            <line x1={x} y1="57" x2={x} y2="67" stroke="#bfdbfe" strokeWidth="1.5" />
          </motion.g>
        ))}
      </svg>
    );

    // Thunderstorm
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <circle cx="34" cy="34" r="15" fill="#475569" />
        <circle cx="52" cy="28" r="19" fill="#475569" />
        <circle cx="68" cy="34" r="13" fill="#475569" />
        <rect x="19" y="32" width="62" height="20" rx="5" fill="#475569" />
        {drops.slice(0, 4).map(({ x, delay }, i) => (
          <motion.line key={i} x1={x} y1="56" x2={x - 4} y2="69"
            stroke="#60a5fa" strokeWidth="2" strokeLinecap="round"
            animate={{ opacity: [0, 0.7, 0.7, 0], y: [0, 0, 12, 12] }}
            transition={{ duration: 0.8, repeat: Infinity, delay, ease: "easeIn" }} />
        ))}
        <motion.path d="M56 55 L45 72 L54 72 L43 89 L67 67 L56 67 Z"
          fill="#fbbf24"
          animate={{ opacity: [1, 1, 0.1, 0.1, 1, 1, 0.1, 1] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut",
            times: [0, 0.28, 0.33, 0.38, 0.43, 0.68, 0.73, 1] }}
          style={{ filter: "drop-shadow(0 0 9px rgba(251,191,36,0.85))" }} />
      </svg>
    );
  };

  return (
    <div className="flex items-center gap-4">
      <motion.div className={`${iconBox} shrink-0`}
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
        {renderIcon()}
      </motion.div>
      <motion.span
        className={`${textSize} font-bold tabular-nums leading-none`}
        style={{
          background: "linear-gradient(135deg, var(--accent-light), var(--accent))",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}
        animate={{ filter: [
          "drop-shadow(0 0 6px var(--accent-glow))",
          "drop-shadow(0 0 18px var(--accent-glow))",
          "drop-shadow(0 0 6px var(--accent-glow))",
        ]}}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}>
        {temp}°C
      </motion.span>
    </div>
  );
});
