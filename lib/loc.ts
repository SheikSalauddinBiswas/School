import type { Locale } from "./i18n";

/**
 * Tiny client-safe localisation helpers (no seeded dictionary, so the
 * browser bundle stays lean). Server code uses lib/content-i18n.ts,
 * which adds the seeded-content dictionary fallback on top of these.
 */
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function latinDigits(text: string): string {
  return text.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function loc(locale: Locale, bn: string, en?: string | null): string {
  if (locale !== "en") return bn;
  if (en && en.trim()) return latinDigits(en);
  return latinDigits(bn);
}

export function locField<T extends object>(
  locale: Locale,
  obj: T,
  field: string,
): string {
  const record = obj as Record<string, unknown>;
  const bn = typeof record[field] === "string" ? (record[field] as string) : "";
  const en = record[`${field}En`];
  return loc(locale, bn, typeof en === "string" ? en : undefined);
}
