import { memo } from "react";
import { motion } from "framer-motion";

// Leise treibende Lichtpartikel für atmosphärischen Hintergrund
const AMBIENT_PARTICLES = [
  { x: 6, y: 14, size: 3, dur: 16, delay: 0 },
  { x: 18, y: 62, size: 2, dur: 13, delay: 1.2 },
  { x: 27, y: 30, size: 4, dur: 19, delay: 2.4 },
  { x: 38, y: 78, size: 2, dur: 14, delay: 0.6 },
  { x: 47, y: 12, size: 3, dur: 17, delay: 3.1 },
  { x: 58, y: 46, size: 2, dur: 12, delay: 1.8 },
  { x: 66, y: 84, size: 3, dur: 18, delay: 0.3 },
  { x: 74, y: 22, size: 2, dur: 15, delay: 2.7 },
  { x: 83, y: 58, size: 4, dur: 20, delay: 1.1 },
  { x: 91, y: 8, size: 2, dur: 13, delay: 3.6 },
  { x: 12, y: 90, size: 3, dur: 16, delay: 2.1 },
  { x: 95, y: 70, size: 2, dur: 14, delay: 0.9 },
];

export const AmbientParticles = memo(function AmbientParticles() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
      {AMBIENT_PARTICLES.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-[color:var(--accent-light,#ffffff)]"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
          }}
          animate={{
            y: [0, -18, 0],
            opacity: [0, 0.5, 0],
          }}
          transition={{
            duration: p.dur,
            delay: p.delay,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
});
