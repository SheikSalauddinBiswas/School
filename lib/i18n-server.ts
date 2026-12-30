import { cache } from "react";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, parseLocale, type Locale } from "./i18n";

/** Current UI locale from the cm_locale cookie (Bangla when unset). */
export const getLocale = cache(async (): Promise<Locale> => {
  const store = await cookies();
  return parseLocale(store.get(LOCALE_COOKIE)?.value);
});

/** Locale from a raw Cookie header (API routes). */
export function localeFromRequest(request: Request): Locale {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === LOCALE_COOKIE) return parseLocale(rest.join("="));
  }
  return "bn";
}
