import { memo, useId } from "react";
import { motion } from "framer-motion";
import { moonGeometry } from "@/lib/moon";

const MOON_GLOW = {
  classic: "rgba(226,232,240,0.45)",
  gold:    "rgba(245,200,90,0.55)",
  neon:    "rgba(16,185,129,0.55)",
  cosmic:  "rgba(150,130,255,0.50)",
  minimal: "rgba(226,232,240,0.30)",
};

// Mond-Darstellung für eine Phase (0..1, siehe getMoonPhase) im gewählten Design,
// mit `still` ohne Schweben und Leuchten
export const MoonPhase = memo(function MoonPhase({ size = 140, phase, variant = "classic", still = false }) {
  const uid = useId().replace(/:/g, "");
  const cx = 50, cy = 50;
  const R = variant === "cosmic" ? 32 : variant === "gold" ? 46 : 48;
  const geo = moonGeometry(phase, R, cx, cy);

  const renderMoon = () => {
    switch (variant) {
      case "gold":
        return (
          <>
            <defs>
              <radialGradient id={`${uid}-lit`} cx="36%" cy="30%" r="85%">
                <stop offset="0%" stopColor="#fff7da" />
                <stop offset="50%" stopColor="#f2cf72" />
                <stop offset="100%" stopColor="#b9821e" />
              </radialGradient>
              <clipPath id={`${uid}-clip`}><circle cx={cx} cy={cy} r={R} /></clipPath>
              <filter id={`${uid}-blur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.1" /></filter>
            </defs>
            <circle cx={cx} cy={cy} r={R + 2.5} fill="none" stroke="#f5d77e" strokeWidth="0.5" opacity="0.5" />
            <g clipPath={`url(#${uid}-clip)`}>
              <circle cx={cx} cy={cy} r={R} fill={`url(#${uid}-lit)`} />
              <g fill="#c79428" opacity="0.45">
                <circle cx="40" cy="36" r="5" />
                <circle cx="60" cy="46" r="4" />
                <circle cx="47" cy="60" r="5.5" />
                <circle cx="64" cy="64" r="3" />
                <circle cx="34" cy="52" r="2.6" />
              </g>
              <path d={geo.shadow} fill="#160f04" opacity="0.94" filter={`url(#${uid}-blur)`} />
            </g>
            <circle cx={cx} cy={cy} r={R} fill="none" stroke="rgba(255,230,160,0.35)" strokeWidth="0.7" />
          </>
        );
      case "neon":
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-lit`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#5eead4" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
              <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="2" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <circle cx={cx} cy={cy} r={R} fill="rgba(255,255,255,0.04)" stroke="rgba(94,234,212,0.25)" strokeWidth="0.8" />
            <path d={geo.lit} fill={`url(#${uid}-lit)`} opacity="0.9" filter={`url(#${uid}-glow)`} />
            <path d={geo.lit} fill="none" stroke="#ccfbf1" strokeWidth="0.8" opacity="0.8" />
          </>
        );
      case "cosmic":
        return (
          <>
            <defs>
              <radialGradient id={`${uid}-neb`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(150,130,255,0)" />
                <stop offset="70%" stopColor="rgba(120,100,230,0.12)" />
                <stop offset="100%" stopColor="rgba(80,60,160,0)" />
              </radialGradient>
              <radialGradient id={`${uid}-lit`} cx="40%" cy="34%" r="80%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="70%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#94a3b8" />
              </radialGradient>
              <clipPath id={`${uid}-clip`}><circle cx={cx} cy={cy} r={R} /></clipPath>
              <filter id={`${uid}-blur`}><feGaussianBlur stdDeviation="0.8" /></filter>
            </defs>
            <circle cx={cx} cy={cy} r="48" fill={`url(#${uid}-neb)`} />
            {[[18, 20, 1.1, 0], [82, 26, 0.9, 0.6], [24, 78, 1.0, 1.2], [80, 74, 1.2, 0.3], [50, 11, 0.8, 0.9], [13, 50, 0.7, 1.5], [88, 52, 0.9, 0.4]].map(([x, y, r, d], i) => (
              <motion.circle
                key={i}
                cx={x}
                cy={y}
                r={r}
                fill="#ffffff"
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 2.4, repeat: Infinity, delay: d, ease: "easeInOut" }}
              />
            ))}
            <g clipPath={`url(#${uid}-clip)`}>
              <circle cx={cx} cy={cy} r={R} fill={`url(#${uid}-lit)`} />
              <g fill="#94a3b8" opacity="0.5">
                <circle cx="44" cy="44" r="3.5" />
                <circle cx="58" cy="52" r="2.6" />
                <circle cx="48" cy="58" r="4" />
                <circle cx="40" cy="52" r="1.8" />
              </g>
              <path d={geo.shadow} fill="#0a0a18" opacity="0.96" filter={`url(#${uid}-blur)`} />
            </g>
            <circle cx={cx} cy={cy} r={R} fill="none" stroke="rgba(203,213,225,0.2)" strokeWidth="0.6" />
          </>
        );
      case "minimal":
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-lit`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
            </defs>
            <circle cx={cx} cy={cy} r={R} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
            <path d={geo.lit} fill={`url(#${uid}-lit)`} opacity="0.95" />
          </>
        );
      default: // classic
        return (
          <>
            <defs>
              <radialGradient id={`${uid}-lit`} cx="38%" cy="32%" r="80%">
                <stop offset="0%" stopColor="#fdfcf3" />
                <stop offset="65%" stopColor="#e7e4d5" />
                <stop offset="100%" stopColor="#b6b3a4" />
              </radialGradient>
              <clipPath id={`${uid}-clip`}><circle cx={cx} cy={cy} r={R} /></clipPath>
              <filter id={`${uid}-blur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.9" /></filter>
            </defs>
            <g clipPath={`url(#${uid}-clip)`}>
              <circle cx={cx} cy={cy} r={R} fill={`url(#${uid}-lit)`} />
              <g fill="#a6a392" opacity="0.55">
                <circle cx="38" cy="34" r="6" />
                <circle cx="60" cy="44" r="4.6" />
                <circle cx="46" cy="61" r="7" />
                <circle cx="65" cy="66" r="3.4" />
                <circle cx="32" cy="52" r="3" />
                <circle cx="55" cy="27" r="2.4" />
                <circle cx="70" cy="54" r="2.2" />
              </g>
              <g fill="#cfccbb" opacity="0.45">
                <circle cx="40" cy="36" r="2.6" />
                <circle cx="48" cy="63" r="3.2" />
                <circle cx="62" cy="46" r="2" />
              </g>
              <path d={geo.shadow} fill="#070b18" opacity="0.97" filter={`url(#${uid}-blur)`} />
            </g>
            <circle cx={cx} cy={cy} r={R} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="0.7" />
          </>
        );
    }
  };

  const svg = (
    <svg viewBox="0 0 100 100" width={size} height={size} className="relative shrink-0">
      {renderMoon()}
    </svg>
  );
  if (still) return svg;

  return (
    <motion.div
      animate={{ y: [0, -6, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      style={{ width: size, height: size }}
      className="relative shrink-0"
    >
      <motion.div
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{ background: `radial-gradient(circle, ${MOON_GLOW[variant] || MOON_GLOW.classic} 0%, transparent 70%)` }}
        animate={{ opacity: [0.4, 0.7, 0.4], scale: [0.92, 1.06, 0.92] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />
      {svg}
    </motion.div>
  );
});
