import { fail, ok, rateLimit } from "@/lib/api";
import { getStore, isDemoMode } from "@/lib/store";
import { z } from "zod";

const schema = z.object({ message: z.string().trim().min(1).max(500) });

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`chat:${ip}`, 60, 10 * 60 * 1000)) {
    return fail(429, "rate_limited", "কিছুক্ষণ পরে আবার চেষ্টা করুন।");
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input", "প্রশ্ন লিখুন।");
  const q = parsed.data.message.toLowerCase();
  const store = await getStore();
  const [settings, notices] = await Promise.all([store.getSettings(), store.listNotices()]);
  const has = (...words: string[]) => words.some((w) => q.includes(w));

  let reply: string;
  if (has("ভর্তি", "admission", "apply")) {
    reply = settings.admissionOpen
      ? `ভর্তি চলছে। /admission পেজ থেকে অনলাইনে আবেদন করুন, ট্র্যাকিং আইডি দিয়ে /admission/track-এ অবস্থা জানুন। আবেদন ফি ৳৫০০${isDemoMode() ? " (demo payment)" : ""}।`
      : "এই মুহূর্তে ভর্তি বন্ধ আছে। নোটিস বোর্ডে পরবর্তী বিজ্ঞপ্তি দেখুন।";
  } else if (has("ফি", "fee", "বেতন", "টাকা")) {
    reply = `মাসিক ফি ৳${settings.monthlyFeeDefault.toLocaleString("en-IN")}। Student/Guardian Portal-এর Fees অংশ থেকে বিকাশ/নগদ/কার্ডে অনলাইনে পরিশোধ করে রসিদ ডাউনলোড করা যায়।`;
  } else if (has("রুটিন", "routine", "ক্লাস কখন")) {
    reply = "ক্লাস রুটিন Academics পেজে শ্রেণি অনুযায়ী দেওয়া আছে। ক্লাস সকাল ৯টা থেকে শুরু।";
  } else if (has("পরীক্ষা", "exam", "রেজাল্ট", "result", "gpa")) {
    reply = "পরীক্ষার রুটিন Academics পেজে আছে। রেজাল্ট ও GPA Student/Guardian Portal-এর Results অংশে মার্কশিটসহ দেখা যাবে।";
  } else if (has("নোটিস", "notice", "ছুটি", "holiday")) {
    reply = `সর্বশেষ নোটিস: “${notices[0]?.title ?? "—"}”। সব নোটিস /notices পেজে দেখুন।`;
  } else if (has("যোগাযোগ", "contact", "ফোন", "phone", "ঠিকানা", "হটলাইন")) {
    reply = `ঠিকানা: ${settings.address}। হটলাইন: ${settings.phone}, ইমেইল: ${settings.email}।`;
  } else if (has("লগইন", "login", "portal", "পাসওয়ার্ড")) {
    reply = "/login পেজ থেকে Student/Teacher/Guardian/Admin পোর্টালে ঢুকুন। Demo পরীক্ষার জন্য login পেজেই এক-ক্লিক demo অ্যাকাউন্ট আছে।";
  } else if (has("হ্যালো", "hello", "hi", "সালাম")) {
    reply = `ওয়ালাইকুম আসসালাম! আমি ${settings.schoolName} ক্যাম্পাস অ্যাসিস্ট্যান্ট। ভর্তি, ফি, রুটিন, পরীক্ষা বা নোটিস নিয়ে জিজ্ঞেস করুন।`;
  } else {
    reply = `দুঃখিত, এটা ঠিক বুঝতে পারিনি। ভর্তি, ফি, রুটিন, পরীক্ষা, নোটিস বা যোগাযোগ নিয়ে জিজ্ঞেস করুন — অথবা হটলাইনে কল করুন: ${settings.phone}।`;
  }
  return ok({ reply });
}
