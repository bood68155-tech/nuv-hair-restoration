import { SectionIntro } from "@/components/SectionIntro";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import type { Doctor } from "@/types/clinic";

/** Active doctors, straight from the admin workspace. Hidden while there are none. */
export function TeamSection({ lang, doctors }: { lang: Lang; doctors: Doctor[] }) {
  const t = landing[lang];
  if (doctors.length === 0) return null;

  return (
    <section id="team" className="section">
      <div className="shell">
        <SectionIntro label={t.peopleLabel} title={t.peopleTitle} lead={t.peopleLead} />
        <ul className="mt-14 lg:mt-20">
          {doctors.map((doctor) => (
            <li key={doctor.id} className="grid gap-x-8 gap-y-3 border-t border-line py-7 lg:grid-cols-12 lg:py-8" data-reveal>
              <div className="lg:col-span-5">
                <h3 className="text-[22px] leading-snug"><bdi>{doctor.full_name}</bdi></h3>
                <p className="mt-1 text-sm text-muted"><bdi>{doctor.specialty}</bdi></p>
              </div>
              <ul className="space-y-1 text-[15px] leading-[1.75] text-muted lg:col-span-5 lg:col-start-6">
                {doctor.certifications.map((item) => (
                  <li key={item}><bdi>{item}</bdi></li>
                ))}
              </ul>
              <p className="text-[15px] lg:col-span-2 lg:text-end">
                <span className="font-en">{doctor.years_experience}</span> {t.years}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
