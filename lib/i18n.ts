/* ------------------------------------------------------------------ */
/*  Bilingual UI layer (Bangla default, English optional)              */
/*                                                                     */
/*  Source strings in the code are Bangla. Each area dictionary maps   */
/*  the exact Bangla source string to its English translation, so a   */
/*  missing entry safely falls back to Bangla instead of breaking.    */
/*  User-entered content (notice titles, names, CMS text) is never    */
/*  passed through tr() and stays exactly as entered.                  */
/* ------------------------------------------------------------------ */

import { dict as adminDict } from "./i18n-dict/admin";
import { dict as apiDict } from "./i18n-dict/api";
import { dict as coreDict } from "./i18n-dict/core";
import { dict as formsDict } from "./i18n-dict/forms";
import { dict as portalDict } from "./i18n-dict/portal";
import { dict as publicDict } from "./i18n-dict/public";

export type Locale = "bn" | "en";

export const LOCALE_COOKIE = "cm_locale";
export const DEFAULT_LOCALE: Locale = "bn";

export function parseLocale(value: string | null | undefined): Locale {
  return value === "en" ? "en" : "bn";
}

const EN: Record<string, string> = {
  ...coreDict,
  ...publicDict,
  ...portalDict,
  ...adminDict,
  ...formsDict,
  ...apiDict,
};

/** Translate one Bangla source string. `{name}` placeholders are filled from vars. */
export function tr(
  locale: Locale,
  bn: string,
  vars?: Record<string, string | number>,
): string {
  let out = locale === "en" ? (EN[bn] ?? bn) : bn;
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      out = out.split(`{${key}}`).join(String(value));
    }
  }
  return out;
}

export type Translator = (
  bn: string,
  vars?: Record<string, string | number>,
) => string;

/** Bound translator for a locale: `const t = translator(locale); t("হোম")` */
export function translator(locale: Locale): Translator {
  return (bn, vars) => tr(locale, bn, vars);
}

/** True when an English translation exists (used by tests/coverage checks). */
export function hasTranslation(bn: string): boolean {
  return bn in EN;
}
