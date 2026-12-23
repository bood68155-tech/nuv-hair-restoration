import { cookies } from "next/headers";
import type { Lang } from "@/lib/i18n";

export const LANG_COOKIE = "nuv_lang";

/** Read the current language in a Server Component. Defaults to Arabic. */
export async function getLang(): Promise<Lang> {
  const store = await cookies();
  return store.get(LANG_COOKIE)?.value === "en" ? "en" : "ar";
}
