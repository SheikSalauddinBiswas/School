import type { Locale } from "./i18n";
import { localizeDigits } from "./settings-i18n";

/**
 * Bilingual rendering for seeded / CMS-managed content.
 *
 * Every content entity carries `*En` fields (editable in Admin CMS).
 * In English mode we render the English field when present; when it is
 * empty we fall back to the seeded-content dictionary below (so rows
 * seeded before the English fields existed still switch language), and
 * finally to the entered text itself — future user-entered Bangla-only
 * content stays as entered until an English version is provided.
 * The logo / brand mark is never translated.
 */

export const SEEDED_EN: Record<string, string> = {
  // People (seeded demo names, English transliteration)
  "আরিফুল ইসলাম": "Ariful Islam",
  "নুসরাত জাহান": "Nusrat Jahan",
  "তানভীর হাসান": "Tanvir Hasan",
  "সুমাইয়া আক্তার": "Sumaiya Akter",
  "রাহাত চৌধুরী": "Rahat Chowdhury",
  "মেহজাবিন রহমান": "Mehzabin Rahman",
  "শাকিল আহমেদ": "Shakil Ahmed",
  "ফারিয়া ইসলাম": "Faria Islam",
  "ইমরান হোসেন": "Imran Hossain",
  "আনিকা তাবাসসুম": "Anika Tabassum",
  "সাকিব আল হাসান": "Sakib Al Hasan",
  "রুমানা পারভীন": "Rumana Parvin",
  "নাঈম উদ্দিন": "Nayeem Uddin",
  "শারমিন সুলতানা": "Sharmin Sultana",
  "হাসিবুল ইসলাম": "Hasibul Islam",
  "তাসনিয়া ফেরদৌস": "Tasnia Ferdous",
  "রফিকুল ইসলাম": "Rafiqul Islam",
  "শাহানা পারভীন": "Shahana Parvin",
  "মোস্তফা কামাল": "Mostafa Kamal",
  "নাজমা আক্তার": "Nazma Akter",
  "আব্দুল করিম": "Abdul Karim",
  "ফাতেমা বেগম": "Fatema Begum",
  "জাহিদ হাসান": "Zahid Hasan",
  "রুমা দাশ": "Ruma Dash",
  "সাবরিনা ইয়াসমিন": "Sabrina Yasmin",
  "রিয়াদ হাসান": "Riyad Hasan",
  "মো. সেলিম উদ্দিন": "Md. Selim Uddin",
  "শিরিন আক্তার": "Shirin Akter",
  "কামরুল হাসান": "Kamrul Hasan",
  "অধ্যাপক ড. মাহমুদুল হাসান": "Professor Dr. Mahmudul Hasan",
  "বাবা": "Father",
  "মা": "Mother",
  // Classes
  "ষষ্ঠ শ্রেণি": "Class Six",
  "সপ্তম শ্রেণি": "Class Seven",
  "অষ্টম শ্রেণি": "Class Eight",
  "নবম শ্রেণি": "Class Nine",
  "দশম শ্রেণি": "Class Ten",
  "একাদশ শ্রেণি": "Class Eleven",
  "দ্বাদশ শ্রেণি": "Class Twelve",
  // Subjects / departments
  "বাংলা": "Bangla",
  "ইংরেজি": "English",
  "গণিত": "Mathematics",
  "বিজ্ঞান": "Science",
  "তথ্য ও যোগাযোগ প্রযুক্তি": "Information & Communication Technology",
  "সমাজবিজ্ঞান": "Social Science",
  "ইসলাম ও নৈতিক শিক্ষা": "Islam & Moral Education",
  "শারীরিক শিক্ষা": "Physical Education",
  // Designations
  "সহকারী প্রধান শিক্ষক": "Assistant Head Teacher",
  "সিনিয়র শিক্ষক": "Senior Teacher",
  "শিক্ষক": "Teacher",
  // Exams
  "অর্ধবার্ষিক পরীক্ষা": "Half-Yearly Examination",
  "বার্ষিক পরীক্ষা": "Annual Examination",
  // Places / misc seeded strings
  "চট্টগ্রাম": "Chattogram",
  "মূল ভবন": "Main Building",
  "অডিটোরিয়াম": "Auditorium",
  "খেলার মাঠ": "Playground",
  "চট্টগ্রাম সরকারি উচ্চ বিদ্যালয়": "Chattogram Government High School",
  "প্রাথমিক বিদ্যালয়": "Primary School",
  "পারিবারিক অনুষ্ঠান": "Family event",
  "পথের পাঁচালী — বিভূতিভূষণ বন্দ্যোপাধ্যায়": "Pather Panchali — Bibhutibhushan Bandyopadhyay",
  "আমার বন্ধু রাশেদ — মুহম্মদ জাফর ইকবাল": "Amar Bondhu Rashed — Muhammed Zafar Iqbal",
  "অনুশীলনীর সব অঙ্ক সম্পন্ন করেছি।": "I have completed all the exercises.",
  "খুব ভালো হয়েছে, ৯ নম্বর অঙ্কটা আবার দেখো।": "Very well done — take another look at problem 9.",
  "ফি বকেয়া স্মরণিকা": "Fee due reminder",
  "চলতি মাসের ফি এখনো বকেয়া আছে। অনলাইনে পরিশোধ করা যাবে।":
    "This month's fee is still outstanding. It can be paid online.",
  "ভর্তি সংক্রান্ত জিজ্ঞাসা": "Admission enquiry",
  "একাদশ শ্রেণিতে বিজ্ঞান বিভাগে আসন খালি আছে কিনা জানতে চাই।":
    "I would like to know whether seats are available in Class Eleven, Science group.",
};

/** Guardian display names are seeded as "<surname> পরিবার". */
const FAMILY_EN: Record<string, string> = {
  "ইসলাম পরিবার": "Islam Family",
  "জাহান পরিবার": "Jahan Family",
  "হাসান পরিবার": "Hasan Family",
  "আক্তার পরিবার": "Akter Family",
  "চৌধুরী পরিবার": "Chowdhury Family",
  "রহমান পরিবার": "Rahman Family",
  "আহমেদ পরিবার": "Ahmed Family",
  "হোসেন পরিবার": "Hossain Family",
  "তাবাসসুম পরিবার": "Tabassum Family",
  "পারভীন পরিবার": "Parvin Family",
  "উদ্দিন পরিবার": "Uddin Family",
  "সুলতানা পরিবার": "Sultana Family",
  "ফেরদৌস পরিবার": "Ferdous Family",
};

/** English rendering of a seeded string, if we know it. */
export function seededEn(bn: string): string | undefined {
  const guardian = /^অভিভাবক\s+([০-৯0-9]+)$/.exec(bn.trim());
  if (guardian) return `Guardian ${localizeDigits(guardian[1], "en")}`;
  return SEEDED_EN[bn] ?? FAMILY_EN[bn];
}

/**
 * Pick the text to render for a bilingual field pair.
 * `en` is the entity's *En field (may be empty); seeded dictionary is
 * the next fallback; entered text is the last resort.
 */
export function loc(
  locale: Locale,
  bn: string | null | undefined,
  en?: string | null,
): string {
  const base = bn ?? "";
  if (locale !== "en") return base;
  if (en && en.trim()) return localizeDigits(en, "en");
  const seeded = seededEn(base.trim());
  return localizeDigits(seeded ?? base, "en");
}

/** Convenience: loc() reading `<field>En` off an entity object. */
export function locField<T extends object>(
  locale: Locale,
  obj: T | null | undefined,
  field: string,
): string {
  if (!obj) return "";
  const rec = obj as Record<string, unknown>;
  const bn = typeof rec[field] === "string" ? (rec[field] as string) : "";
  const en = typeof rec[`${field}En`] === "string" ? (rec[`${field}En`] as string) : "";
  return loc(locale, bn, en);
}

/** Localised display name for a user-like object ({name, nameEn}). */
export function locName(
  locale: Locale,
  user: { name: string; nameEn?: string } | null | undefined,
  fallback = "",
): string {
  if (!user) return fallback;
  return loc(locale, user.name, user.nameEn);
}

/** Localised class label, e.g. "নবম শ্রেণি (A)" / "Class Nine (A)". */
export function locClassLabel(
  locale: Locale,
  classRoom: { name: string; nameEn?: string; section: string } | null | undefined,
): string {
  if (!classRoom) return "—";
  return `${loc(locale, classRoom.name, classRoom.nameEn)} (${classRoom.section})`;
}
