import Link from "next/link";
import { BrandMark, HatLines } from "@/components/landing/Brand";
import { Go } from "@/components/landing/Pieces";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";

export default async function NotFound() {
  const t = landing[await getLang()];
  return (
    <main className="site flex min-h-dvh flex-col bg-ink px-5 py-6 text-cream sm:px-8 lg:px-[2.9vw]">
      <Link href="/" aria-label={t.homeLabel} className="self-start"><BrandMark light /></Link>
      <div className="my-auto grid items-center gap-10 py-16 md:grid-cols-[1fr_auto]">
        <div>
          <h1 className="site-heading max-w-[18ch]">{t.lost.title}</h1>
          <p className="site-body mt-4 max-w-[44ch] text-cream/75">{t.lost.body}</p>
          <Link href="/" className="site-link mt-10">{t.lost.home} <Go /></Link>
        </div>
        <HatLines className="h-52 w-auto justify-self-start md:h-80" />
      </div>
    </main>
  );
}
