import { RevealWords } from "@/components/RevealWords";

/**
 * Editorial section intro: a large quiet headline, a full-width hairline, then
 * a small square-dot label on the start side and the lead in the end columns.
 */
export function SectionIntro({ label, title, lead }: { label: string; title: string; lead?: string }) {
  return (
    <div>
      <h2 className="display-lg max-w-[30ch]">
        <RevealWords text={title} />
      </h2>
      <div className="rule mt-7 sm:mt-9" data-reveal="rule" aria-hidden />
      <div className="mt-6 grid gap-5 sm:mt-8 lg:grid-cols-12 lg:gap-8" data-reveal>
        <p className="dot-heading lg:col-span-5">{label}</p>
        {lead ? <p className="lead lg:col-span-6 lg:col-start-6">{lead}</p> : null}
      </div>
    </div>
  );
}
