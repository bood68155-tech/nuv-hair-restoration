/**
 * Haven-style section intro.
 *
 * Big quiet headline, a full-width hairline, then the small square-dot label
 * on the left and the lead paragraph pushed into the right-hand columns.
 */
export function SectionIntro({
  index,
  label,
  accent,
  title,
  lead,
  tone = "ink",
}: {
  index?: string;
  label: string;
  accent?: string;
  title: string;
  lead?: string;
  tone?: "ink" | "canvas";
}) {
  const muted = tone === "canvas" ? "text-canvas/60" : "text-muted";
  return (
    <div data-reveal>
      <h2 className={`display-lg max-w-[19ch] ${tone === "canvas" ? "text-canvas" : ""}`}>{title}</h2>

      <div
        className={`mt-8 h-px w-full sm:mt-10 ${tone === "canvas" ? "bg-canvas/25" : "bg-line"}`}
        aria-hidden
      />

      <div className="mt-6 grid gap-5 sm:mt-7 lg:grid-cols-12 lg:gap-8">
        <p className={`dot-heading lg:col-span-3 ${tone === "canvas" ? "text-canvas" : ""}`}>
          {index ? (
            <span className={`font-en me-2 ${muted}`}>({index})</span>
          ) : null}
          <span>{label}</span>
        </p>

        {lead ? (
          <p
            className={`max-w-[54ch] text-[15px] leading-[1.7] lg:col-span-6 lg:col-start-5 ${muted}`}
          >
            {lead}
          </p>
        ) : null}

        {accent ? (
          <p className={`label-en hidden lg:col-span-2 lg:col-start-11 lg:block lg:text-end ${muted}`}>
            {accent}
          </p>
        ) : null}
      </div>
    </div>
  );
}
