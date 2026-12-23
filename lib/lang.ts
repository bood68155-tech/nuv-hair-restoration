import { cookies } from "next/headers";
import { LANG_COOKIE } from "@/lib/langCookie";
import type { Lang } from "@/lib/i18n";

export { LANG_COOKIE, LANG_COOKIE_VALUE_MAX_AGE } from "@/lib/langCookie";

/** Read the current language in a Server Component. Defaults to English. */
export async function getLang(): Promise<Lang> {
  const store = await cookies();
  return store.get(LANG_COOKIE)?.value === "ar" ? "ar" : "en";
}
