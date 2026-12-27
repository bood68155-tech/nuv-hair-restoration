import type { Metadata } from "next";
import { RiseText } from "@/components/landing/Pieces";
import { WRAP } from "@/lib/wrap";
import { RecoveryTracker } from "@/components/landing/RecoveryTracker";
import { SiteShell } from "@/components/landing/SiteShell";
import { TrackRequest } from "@/components/landing/TrackRequest";
import { cn } from "@/lib/cn";
import { getDictionary } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";
import { loadPublicPage } from "@/lib/publicPage";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = landing[await getLang()];
  return { title: `${t.care.short} — NUV`, description: t.care.lead };
}

/** For people who already booked or had their session: where they are, what to do, and their request. */
export default async function CarePage() {
  const { lang, packages, doctors, now } = await loadPublicPage();
  const d = getDictionary(lang);
  const t = landing[lang].care;
  const plan = d.admin.docPage.postOp;
  return (
    <SiteShell inner lang={lang} packages={packages} doctors={doctors} today={now.date}>
      <section className={cn(WRAP, "pb-24 pt-36 md:pb-32 md:pt-44")}>
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-5">
          <RiseText as="h1" className="site-heading max-w-[18ch] lg:col-span-5" text={t.title} />
          <p className="site-body max-w-[58ch] text-muted lg:col-span-6 lg:col-start-7">{t.lead}</p>
        </div>
        <RecoveryTracker lang={lang} plan={plan.items} today={now.date} />
        <div className="mt-20 grid gap-8 lg:grid-cols-12 lg:gap-5">
          <div className="lg:col-span-4">
            <h2 className="site-heading">{plan.title}</h2>
            <p className="site-body mt-3 max-w-sm text-muted">{plan.intro}</p>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <dl className="border-t border-ink/20">
              {plan.items.map((item) => (
                <div key={item.when} className="grid gap-x-6 gap-y-1.5 border-b border-ink/20 py-5 sm:grid-cols-[9rem_1fr]">
                  <dt className="site-label pt-1 text-muted">{item.when}</dt>
                  <dd className="site-body">{item.text}</dd>
                </div>
              ))}
            </dl>
            <p className="site-body mt-6 bg-ink p-5 text-cream sm:p-6">{plan.warning}</p>
          </div>
        </div>
      </section>
      <TrackRequest d={d} lang={lang} />
    </SiteShell>
  );
}
