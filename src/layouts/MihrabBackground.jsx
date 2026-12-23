import { memo } from "react";
import { motion } from "framer-motion";

// ── Selçuklu rotating geometric medallion ──────────────────────────────────
function SelcukluBackground() {
  const hexPts = (R, offsetDeg = 0) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = ((i * 60 + offsetDeg) * Math.PI) / 180;
      return `${(100 + R * Math.sin(a)).toFixed(1)},${(100 - R * Math.cos(a)).toFixed(1)}`;
    }).join(" ");

  const pt = (R, deg) => ({
    x: +(100 + R * Math.sin((deg * Math.PI) / 180)).toFixed(1),
    y: +(100 - R * Math.cos((deg * Math.PI) / 180)).toFixed(1),
  });

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center"
      animate={{ rotate: 360 }}
      transition={{ duration: 150, repeat: Infinity, ease: "linear" }}
    >
      <svg viewBox="0 0 200 200" fill="none" stroke="currentColor"
        className="text-[color:var(--accent2)]"
        style={{ width: 886, height: 886, opacity: 0.08 }}
        aria-hidden="true">
        <g strokeLinejoin="round">
          <circle cx="100" cy="100" r="96" strokeWidth="1.4" />
          {Array.from({ length: 24 }, (_, i) => {
            const p1 = pt(90, i * 15), p2 = pt(96, i * 15);
            return <line key={`t${i}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} strokeWidth="1.3" />;
          })}
          <polygon points={hexPts(82, 0)}  strokeWidth="0.95" />
          <polygon points={hexPts(82, 30)} strokeWidth="0.95" />
          {Array.from({ length: 12 }, (_, i) => {
            const o = pt(82, i * 30), i1 = pt(55, i * 30 + 15), i2 = pt(55, i * 30 - 15);
            return (
              <g key={`f1${i}`} strokeWidth="0.65">
                <line x1={o.x} y1={o.y} x2={i1.x} y2={i1.y} />
                <line x1={o.x} y1={o.y} x2={i2.x} y2={i2.y} />
              </g>
            );
          })}
          <circle cx="100" cy="100" r="55" strokeWidth="0.8" />
          <polygon points={hexPts(55, 0)}  strokeWidth="0.85" />
          <polygon points={hexPts(55, 30)} strokeWidth="0.85" />
          {Array.from({ length: 12 }, (_, i) => {
            const o = pt(55, i * 30), i1 = pt(28, i * 30 + 15), i2 = pt(28, i * 30 - 15);
            return (
              <g key={`f2${i}`} strokeWidth="0.6">
                <line x1={o.x} y1={o.y} x2={i1.x} y2={i1.y} />
                <line x1={o.x} y1={o.y} x2={i2.x} y2={i2.y} />
              </g>
            );
          })}
          <circle cx="100" cy="100" r="28" strokeWidth="0.75" />
          <polygon points={hexPts(28, 0)}  strokeWidth="0.8" />
          <polygon points={hexPts(28, 30)} strokeWidth="0.8" />
          <circle cx="100" cy="100" r="12" strokeWidth="0.7" />
          <circle cx="100" cy="100" r="6"  strokeWidth="0.65" />
          {Array.from({ length: 12 }, (_, i) => {
            const p1 = pt(6, i * 30), p2 = pt(12, i * 30);
            return <line key={`p${i}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} strokeWidth="0.6" />;
          })}
          <circle cx="100" cy="100" r="3" strokeWidth="0.75" />
        </g>
      </svg>
    </motion.div>
  );
}

// ── Ottoman coat of arms watermark ─────────────────────────────────────────
function OttomanBackground() {
  // 5-pointed star polygon points around (cx, cy)
  const starPts = (ro, ri, cx = 0, cy = 0) =>
    Array.from({ length: 10 }, (_, i) => {
      const a = ((i * 36 - 90) * Math.PI) / 180;
      const r = i % 2 === 0 ? ro : ri;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");

  // Spokes of a wheel/rosette from inner radius r1 to outer r2, n spokes
  const spokes = (r1, r2, n, cx, cy) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i * (360 / n)) * Math.PI) / 180;
      return {
        x1: (cx + r1 * Math.cos(a)).toFixed(1), y1: (cy + r1 * Math.sin(a)).toFixed(1),
        x2: (cx + r2 * Math.cos(a)).toFixed(1), y2: (cy + r2 * Math.sin(a)).toFixed(1),
      };
    });

  // Weapon angles (degrees from 12 o'clock, clockwise). 9 per side, mirrored.
  const weaponAngles = [14, 27, 41, 56, 71, 87, 104, 120, 135];
  const weaponLens   = [112, 122, 128, 130, 126, 118, 108,  96,  86];

  return (
    <motion.div
        className="absolute inset-0 flex items-center justify-center"
        animate={{ scale: [0.988, 1.012, 0.988], opacity: [0.75, 1, 0.75] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg
          viewBox="0 0 300 375"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-[color:var(--accent2)]"
          style={{ height: 842, width: "auto", opacity: 0.09 }}
          aria-hidden="true"
        >
          {/* ══════════════════════════════════════
              RADIATING WEAPONS  (spears / swords / cannons)
              Radiate from (150, 155) – right side + mirror left
          ══════════════════════════════════════ */}
          {weaponAngles.map((deg, i) => {
            const len = weaponLens[i];
            // Right side
            const ar = (deg * Math.PI) / 180;
            const xr = (150 + len * Math.sin(ar)).toFixed(1);
            const yr = (155 - len * Math.cos(ar)).toFixed(1);
            // Left side (mirror)
            const al = ((-deg) * Math.PI) / 180;
            const xl = (150 + len * Math.sin(al)).toFixed(1);
            const yl = (155 - len * Math.cos(al)).toFixed(1);
            return (
              <g key={`wp${i}`} strokeWidth="1.05">
                <line x1="150" y1="155" x2={xr} y2={yr} />
                <circle cx={xr} cy={yr} r="2" strokeWidth="0.8" />
                <line x1="150" y1="155" x2={xl} y2={yl} />
                <circle cx={xl} cy={yl} r="2" strokeWidth="0.8" />
              </g>
            );
          })}

          {/* ══════════════════════════════════════
              SUNBURST MEDALLION  (top circle with tugra)
          ══════════════════════════════════════ */}
          {Array.from({ length: 24 }, (_, i) => {
            const a  = ((i * 15) * Math.PI) / 180;
            const r2 = i % 2 === 0 ? 35 : 30;
            return (
              <line key={`ray${i}`}
                x1={(150 + 22 * Math.sin(a)).toFixed(1)} y1={(56 - 22 * Math.cos(a)).toFixed(1)}
                x2={(150 + r2 * Math.sin(a)).toFixed(1)} y2={(56 - r2 * Math.cos(a)).toFixed(1)}
                strokeWidth={i % 2 === 0 ? "1.3" : "0.8"}
              />
            );
          })}
          <circle cx="150" cy="56" r="22" strokeWidth="1.25" />
          <circle cx="150" cy="56" r="15" strokeWidth="0.8" />
          {/* Tugra suggestion inside */}
          <ellipse cx="150" cy="56" rx="7" ry="4.5" strokeWidth="0.75" />
          <path d="M 143 54 L 157 54 M 145 57 L 155 57 M 147 60 L 153 60" strokeWidth="0.6" />

          {/* ══════════════════════════════════════
              CRESCENT  (below sunburst, opening upward)
              Outer circle: cx=150 cy=115 r=30
              Inner offset: cx=150 cy=105 r=24
              Intersection pts: (128.8, 93.8) & (171.2, 93.8)
          ══════════════════════════════════════ */}
          <path
            d="M 128.8 93.8 A 30 30 0 1 1 171.2 93.8 A 24 24 0 1 0 128.8 93.8 Z"
            strokeWidth="1.2"
          />
          {/* Small star beside crescent */}
          <polygon points={starPts(6, 2.6, 176, 94)} strokeWidth="0.75" />

          {/* ══════════════════════════════════════
              LEFT FLAG  (green / simplified triangle)
          ══════════════════════════════════════ */}
          <path d="M 108 108 L 72 140 L 98 198 L 145 148 Z" strokeWidth="1.1" />
          <path d="M 92 150 A 12 12 0 0 1 114 150 A 9 9 0 0 0 92 150 Z" strokeWidth="0.8" />
          <polygon points={starPts(4, 1.7, 117, 153)} strokeWidth="0.65" />

          {/* ══════════════════════════════════════
              RIGHT FLAG  (red / mirror)
          ══════════════════════════════════════ */}
          <path d="M 192 108 L 228 140 L 202 198 L 155 148 Z" strokeWidth="1.1" />
          <path d="M 186 150 A 12 12 0 0 1 208 150 A 9 9 0 0 0 186 150 Z" strokeWidth="0.8" />
          <polygon points={starPts(4, 1.7, 183, 153)} strokeWidth="0.65" />

          {/* ══════════════════════════════════════
              CENTRAL OVAL SHIELD
          ══════════════════════════════════════ */}
          <ellipse cx="150" cy="163" rx="37" ry="47" strokeWidth="1.4" />
          <ellipse cx="150" cy="163" rx="28" ry="36" strokeWidth="0.7" />
          {Array.from({ length: 16 }, (_, i) => {
            const a = ((i * 22.5) * Math.PI) / 180;
            return (
              <line key={`ov${i}`}
                x1={(150 + 10 * Math.sin(a)).toFixed(1)} y1={(163 - 10 * Math.cos(a)).toFixed(1)}
                x2={(150 + 24 * Math.sin(a)).toFixed(1)} y2={(163 - 24 * Math.cos(a)).toFixed(1)}
                strokeWidth="0.65"
              />
            );
          })}
          <circle cx="150" cy="163" r="9" strokeWidth="0.85" />

          {/* ══════════════════════════════════════
              SCROLLWORK BASE  (baroque ornamental curves)
          ══════════════════════════════════════ */}
          {/* Connecting arch */}
          <path d="M 86 222 C 106 212, 128 208, 150 208 C 172 208, 194 212, 214 222" strokeWidth="1.2" />
          {/* Left scroll */}
          <path d="M 86 222 C 60 230, 46 247, 57 257 C 68 267, 83 256, 87 268 C 91 279, 75 287, 65 282" strokeWidth="1.1" />
          {/* Right scroll (mirror) */}
          <path d="M 214 222 C 240 230, 254 247, 243 257 C 232 267, 217 256, 213 268 C 209 279, 225 287, 235 282" strokeWidth="1.1" />
          {/* Center fleur stem */}
          <line x1="150" y1="208" x2="150" y2="238" strokeWidth="1.1" />
          <path d="M 136 224 C 134 213, 150 208, 150 208 C 150 208, 166 213, 164 224" strokeWidth="1.0" />
          {/* Bottom drop ornament */}
          <path d="M 150 238 C 143 250, 135 255, 132 266 C 129 277, 138 283, 150 283 C 162 283, 171 277, 168 266 C 165 255, 157 250, 150 238 Z" strokeWidth="1.0" />
          <ellipse cx="150" cy="266" rx="8.5" ry="11" strokeWidth="0.7" />

          {/* ══════════════════════════════════════
              HANGING CONNECTIONS
          ══════════════════════════════════════ */}
          <line x1="67"  y1="282" x2="67"  y2="310" strokeWidth="0.9" />
          <line x1="103" y1="285" x2="108" y2="312" strokeWidth="0.9" />
          <line x1="150" y1="283" x2="150" y2="317" strokeWidth="0.9" />
          <line x1="197" y1="285" x2="192" y2="312" strokeWidth="0.9" />
          <line x1="233" y1="282" x2="233" y2="310" strokeWidth="0.9" />

          {/* ══════════════════════════════════════
              BOTTOM MEDALLIONS  (5 pieces)
          ══════════════════════════════════════ */}
          {/* Outer left – 6-pointed star */}
          <polygon points={starPts(13, 6, 67, 324)} strokeWidth="0.9" />
          <circle cx="67" cy="324" r="13" strokeWidth="0.75" />
          <circle cx="67" cy="324" r="4.5" strokeWidth="0.65" />

          {/* Inner left – wheel rosette */}
          <circle cx="108" cy="325" r="13" strokeWidth="0.9" />
          <circle cx="108" cy="325" r="7"  strokeWidth="0.7" />
          {spokes(7, 13, 8, 108, 325).map((s, i) => (
            <line key={`lw${i}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} strokeWidth="0.75" />
          ))}
          <circle cx="108" cy="325" r="3" strokeWidth="0.65" />

          {/* Center – vertical drop rosette */}
          <ellipse cx="150" cy="342" rx="13" ry="17" strokeWidth="0.9" />
          <ellipse cx="150" cy="342" rx="7.5" ry="10" strokeWidth="0.7" />
          {spokes(5, 8, 8, 150, 342).map((s, i) => (
            <line key={`cw${i}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} strokeWidth="0.65" />
          ))}

          {/* Inner right – wheel rosette */}
          <circle cx="192" cy="325" r="13" strokeWidth="0.9" />
          <circle cx="192" cy="325" r="7"  strokeWidth="0.7" />
          {spokes(7, 13, 8, 192, 325).map((s, i) => (
            <line key={`rw${i}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} strokeWidth="0.75" />
          ))}
          <circle cx="192" cy="325" r="3" strokeWidth="0.65" />

          {/* Outer right – 6-pointed star */}
          <polygon points={starPts(13, 6, 233, 324)} strokeWidth="0.9" />
          <circle cx="233" cy="324" r="13" strokeWidth="0.75" />
          <circle cx="233" cy="324" r="4.5" strokeWidth="0.65" />

        </svg>
      </motion.div>
  );
}

// ── Shared wrapper: tile grid + chosen motif + floor glow ──────────────────
export const MihrabBackground = memo(function MihrabBackground({ bgStyle = "selcuklu" }) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Zellige tile grid */}
      <svg className="absolute inset-0 h-full w-full text-[color:var(--accent)]" style={{ opacity: 0.05 }} aria-hidden="true">
        <defs>
          <pattern id="mihrabTile" width="56" height="96" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="currentColor" strokeWidth="1">
              <path d="M28 2 L54 26 L54 70 L28 94 L2 70 L2 26 Z" />
              <circle cx="28" cy="48" r="6" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#mihrabTile)" />
      </svg>

      {bgStyle === "ottoman" ? <OttomanBackground /> : <SelcukluBackground />}

      {/* Bodenschein */}
      <div
        className="absolute left-1/2 -translate-x-1/2"
        style={{ bottom: "-22%", width: 1152, height: 594, background: "radial-gradient(ellipse at center, var(--accent-glow) 0%, transparent 70%)", filter: "blur(40px)" }}
      />
    </div>
  );
});
