const LINKEDIN_QR_SRC =
  "https://api.qrserver.com/v1/create-qr-code/?size=96x96" +
  "&data=https%3A%2F%2Fwww.linkedin.com%2Fin%2Fmetin-g%C3%BCrler-317704278%2F" +
  "&color=000000&bgcolor=FFFFFF&margin=2";

export function CreatorBadge() {
  return (
    <div className="rounded-xl border border-[color:var(--surface-border)]/40 bg-[color:var(--surface)]/40 p-2 flex items-center gap-2 shrink-0 text-right backdrop-blur-md">
      <div className="flex items-center gap-2">
        <div className="flex flex-col items-end gap-1">
          <span className="text-[0.45rem] font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)] leading-none">Made by</span>
          <span className="text-[0.5rem] text-[color:var(--accent)] leading-none">LinkedIn ↗</span>
        </div>
        <div className="flex flex-col items-start gap-1">
          <span className="text-[0.55rem] font-medium uppercase tracking-widest text-[color:var(--ink-soft)] leading-none">Metin</span>
          <span className="text-[0.55rem] font-medium uppercase tracking-widest text-[color:var(--ink-soft)] leading-none">Gürler</span>
        </div>
      </div>
      <img src={LINKEDIN_QR_SRC} alt="LinkedIn QR" width={42} height={42} className="block rounded-md shrink-0" />
    </div>
  );
}
