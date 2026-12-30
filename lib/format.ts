import type { Locale } from "./i18n";

const intlLocale = (locale: Locale) => (locale === "en" ? "en-GB" : "bn-BD");

/** Locale digits: ১,২৩৪ in Bangla, 1,234 in English. */
export const num = (n: number, locale: Locale = "bn") =>
  n.toLocaleString(intlLocale(locale));

/** Year digits with NO thousands separator: ২০২৬ / 2026, never 2,026. */
export const yearNum = (y: number, locale: Locale = "bn") =>
  y.toLocaleString(intlLocale(locale), { useGrouping: false });

export const taka = (n: number, locale: Locale = "bn") =>
  "৳" + n.toLocaleString(intlLocale(locale));

export const bnDate = (iso: string, locale: Locale = "bn") =>
  new Date(iso).toLocaleDateString(intlLocale(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export const fmtDate = bnDate;

const MONTHS_BN = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];
const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const monthName = (m: number, locale: Locale = "bn") =>
  (locale === "en" ? MONTHS_EN : MONTHS_BN)[m - 1] ?? "";

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
