import { clinicNow } from "@/lib/clinic";
import { getActiveDoctors, getActivePackages } from "@/lib/data";
import { localizeDoctor } from "@/lib/demoTeam";
import { getLang } from "@/lib/lang";

/** What every public page needs for its header, footer and booking form. */
export async function loadPublicPage() {
  const lang = await getLang();
  const [{ packages, fallback }, team] = await Promise.all([getActivePackages(), getActiveDoctors()]);
  const now = clinicNow();
  return { lang, packages, fallback, doctors: team.map((doctor) => localizeDoctor(doctor, lang)), now };
}
