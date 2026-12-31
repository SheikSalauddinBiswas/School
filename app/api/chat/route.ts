import { taka } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { localizedSettings } from "@/lib/settings-i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { fail, ok, rateLimit } from "@/lib/api";
import { isDemoMode } from "@/lib/store";
import { loc, locField } from "@/lib/content-i18n";
import { getCachedRawSettings, listCachedNotices } from "@/lib/public-data";
import { z } from "zod";

const schema = z.object({ message: z.string().trim().min(1).max(500) });

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`chat:${ip}`, 60, 10 * 60 * 1000)) {
    return fail(429, "rate_limited", t("কিছুক্ষণ পরে আবার চেষ্টা করুন।"));
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input", t("প্রশ্ন লিখুন।"));
  const q = parsed.data.message.toLowerCase();
  const [rawSettings, notices] = await Promise.all([getCachedRawSettings(), listCachedNotices()]);
  const settings = localizedSettings(rawSettings, locale);
  // Match both Bangla and English keywords, whatever the reply locale.
  const has = (...words: string[]) => words.some((w) => q.includes(w));

  let reply: string;
  if (has("ভর্তি", "admission", "apply")) {
    reply = settings.admissionOpen
      ? t("ভর্তি চলছে। /admission পেজ থেকে অনলাইনে আবেদন করুন, ট্র্যাকিং আইডি দিয়ে /admission/track-এ অবস্থা জানুন। আবেদন ফি {fee}{demo}।",
          { fee: taka(500, locale), demo: isDemoMode() ? t(" (demo payment)") : "" })
      : t("এই মুহূর্তে ভর্তি বন্ধ আছে। নোটিস বোর্ডে পরবর্তী বিজ্ঞপ্তি দেখুন।");
  } else if (has("ফি", "fee", "fees", "বেতন", "টাকা", "tuition", "payment")) {
    reply = t("মাসিক ফি {fee}। Student/Guardian Portal-এর Fees অংশ থেকে বিকাশ/নগদ/কার্ডে অনলাইনে পরিশোধ করে রসিদ ডাউনলোড করা যায়।",
      { fee: taka(settings.monthlyFeeDefault, locale) });
  } else if (has("রুটিন", "routine", "ক্লাস কখন", "schedule", "timetable", "class time")) {
    reply = t("ক্লাস রুটিন Academics পেজে শ্রেণি অনুযায়ী দেওয়া আছে। ক্লাস সকাল ৯টা থেকে শুরু।");
  } else if (has("পরীক্ষা", "exam", "রেজাল্ট", "result", "gpa", "marksheet")) {
    reply = t("পরীক্ষার রুটিন Academics পেজে আছে। রেজাল্ট ও GPA Student/Guardian Portal-এর Results অংশে মার্কশিটসহ দেখা যাবে।");
  } else if (has("নোটিস", "notice", "ছুটি", "holiday")) {
    reply = t("সর্বশেষ নোটিস: “{title}”। সব নোটিস /notices পেজে দেখুন।",
      { title: notices[0] ? locField(locale, notices[0], "title") : "—" });
  } else if (has("যোগাযোগ", "contact", "ফোন", "phone", "ঠিকানা", "address", "হটলাইন", "hotline")) {
    reply = t("ঠিকানা: {address}। হটলাইন: {phone}, ইমেইল: {email}।",
      { address: settings.address, phone: loc(locale, settings.phone), email: settings.email });
  } else if (has("লগইন", "login", "portal", "পাসওয়ার্ড", "password")) {
    reply = t("/login পেজ থেকে Student/Teacher/Guardian/Admin পোর্টালে ঢুকুন। Demo পরীক্ষার জন্য login পেজে শিক্ষার্থী demo অ্যাকাউন্টে এক-ক্লিক লগইন আছে।");
  } else if (has("হ্যালো", "hello", "সালাম", "assalamu") || /\bhi\b/.test(q)) {
    reply = t("ওয়ালাইকুম আসসালাম! আমি {school} ক্যাম্পাস অ্যাসিস্ট্যান্ট। ভর্তি, ফি, রুটিন, পরীক্ষা বা নোটিস নিয়ে জিজ্ঞেস করুন।",
      { school: settings.schoolName });
  } else {
    reply = t("দুঃখিত, এটা ঠিক বুঝতে পারিনি। ভর্তি, ফি, রুটিন, পরীক্ষা, নোটিস বা যোগাযোগ নিয়ে জিজ্ঞেস করুন — অথবা হটলাইনে কল করুন: {phone}।",
      { phone: loc(locale, settings.phone) });
  }
  return ok({ reply });
}
