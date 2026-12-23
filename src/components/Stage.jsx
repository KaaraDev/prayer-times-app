import { useEffect, useState } from "react";

// Die Layouts sind für einen Full-HD-Fernseher in Pixeln entworfen.
const WIDTH = 1920;
const HEIGHT = 1080;

const measure = () => {
  const scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT) || 1;
  return { scale, width: window.innerWidth / scale, height: window.innerHeight / scale };
};

// Bühne mit mindestens 1920x1080 Pixeln, die als Ganzes auf den Bildschirm
// skaliert wird. So sehen 4K-Fernseher, kleine Monitore und Windows-Skalierung
// (125 %, 150 %) alle gleich aus und nichts bricht wegen Platzmangel um.
// Innerhalb der Bühne keine vw/vh-Einheiten verwenden.
export function Stage({ children }) {
  const [{ scale, width, height }, setSize] = useState(measure);

  useEffect(() => {
    const update = () => setSize(measure());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <div
      className="absolute left-0 top-0"
      style={{ width, height, transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: "top left" }}
    >
      {children}
    </div>
  );
}
