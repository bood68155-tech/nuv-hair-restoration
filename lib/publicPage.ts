import { cache } from "react";
import { clinicNow } from "@/lib/clinic";
import { getActiveDoctors, getActivePackages } from "@/lib/data";
import { localizeDoctor } from "@/lib/demoTeam";
import { getLang } from "@/lib/lang";

/** What the public pages need for their header, footer and booking form. Read once per request. */
export const loadPublicPage = cache(async () => {
  const lang = await getLang();
  const [{ packages, fallback }, team] = await Promise.all([getActivePackages(), getActiveDoctors()]);
  const now = clinicNow();
  return { lang, packages, fallback, doctors: team.map((doctor) => localizeDoctor(doctor, lang)), now };
});
