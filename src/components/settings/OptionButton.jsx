// Auswahl-Kachel in den Einstellungen
export function OptionButton({ selected, onClick, className = "", children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-2xl border p-3 text-sm transition ${
        selected
          ? "border-emerald-400 bg-emerald-500/10 text-white"
          : "border-white/10 bg-white/5 hover:bg-white/10 text-slate-200"
      } ${className}`}
    >
      {children}
    </button>
  );
}
