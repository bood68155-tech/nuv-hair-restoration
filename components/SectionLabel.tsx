/** Editorial section marker: (02) — Arabic label ......... English accent label. */
export function SectionLabel({
  index,
  label,
  accent,
  tone = "ink",
}: {
  index: string;
  label: string;
  accent?: string;
  tone?: "ink" | "canvas";
}) {
  const muted = tone === "canvas" ? "text-canvas/60" : "text-muted";
  return (
    <div className="flex items-center gap-4 sm:gap-6" data-reveal>
      <span className={`label-en shrink-0 ${muted}`}>({index})</span>
      <span className="label-en shrink-0">{label}</span>
      <span className={`h-px min-w-6 flex-1 ${tone === "canvas" ? "bg-canvas/25" : "bg-line"}`} aria-hidden />
      {accent ? <span className={`label-en hidden shrink-0 sm:inline ${muted}`}>{accent}</span> : null}
    </div>
  );
}
