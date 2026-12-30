import type { Locale } from "./i18n";
import { DEFAULT_SETTINGS } from "./seed-data";
import type { SiteSettings } from "./types";

/**
 * English counterparts of the seeded/CMS site-settings text.
 * The Bangla fields are the source of truth; each `*En` field is its
 * English version, editable in Admin CMS. Empty English = Bangla fallback.
 */
export const SETTINGS_EN_FIELDS = [
  "taglineEn",
  "addressEn",
  "principalNameEn",
  "principalMessageEn",
  "heroTitleEn",
  "heroSubtitleEn",
  "tickerTextEn",
] as const;

export type SettingsEnField = (typeof SETTINGS_EN_FIELDS)[number];

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Convert Bangla digits to Latin (01800…) or Latin to Bangla (০১৮০০…). */
export function localizeDigits(text: string, locale: Locale): string {
  if (locale === "en") {
    return text.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
  }
  return text.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/**
 * Settings as they should render in `locale`: English mode swaps in the
 * `*En` fields (Bangla fallback when an English field is empty) and shows
 * the phone in Latin digits; Bangla mode shows the Bangla fields and
 * Bangla phone digits. User-entered content elsewhere is untouched.
 */
export function localizedSettings(
  settings: SiteSettings,
  locale: Locale,
): SiteSettings {
  const phone = localizeDigits(settings.phone, locale);
  if (locale !== "en") return { ...settings, phone };
  const pick = (en: string, bn: string) => (en.trim() ? en : bn);
  return {
    ...settings,
    phone,
    tagline: pick(settings.taglineEn, settings.tagline),
    address: pick(settings.addressEn, settings.address),
    principalName: pick(settings.principalNameEn, settings.principalName),
    principalMessage: pick(
      settings.principalMessageEn,
      settings.principalMessage,
    ),
    heroTitle: pick(settings.heroTitleEn, settings.heroTitle),
    heroSubtitle: pick(settings.heroSubtitleEn, settings.heroSubtitle),
    tickerText: pick(settings.tickerTextEn, settings.tickerText),
  };
}

/**
 * Fill only missing/empty English fields from the seeded defaults.
 * Existing live data (seeded before the English fields existed) gains
 * sensible English text, while any English text an admin has entered
 * is never overwritten. Returns the merged settings plus the patch of
 * fields that were filled (empty when nothing was missing).
 */
export function fillMissingEnglishSettings(settings: SiteSettings): {
  settings: SiteSettings;
  patch: Partial<Record<SettingsEnField, string>>;
} {
  const patch: Partial<Record<SettingsEnField, string>> = {};
  for (const field of SETTINGS_EN_FIELDS) {
    if (!settings[field]?.trim()) patch[field] = DEFAULT_SETTINGS[field];
  }
  return { settings: { ...settings, ...patch }, patch };
}
