import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, StatCard } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { initials, num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { loc } from "@/lib/content-i18n";
import { listCachedTeacherCards } from "@/lib/public-data";


export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("আমাদের সম্পর্কে"),
    description: t("প্রতিষ্ঠানের ইতিহাস, লক্ষ্য-উদ্দেশ্য, পরিচালনা পর্ষদ ও অবকাঠামো।"),
  };
}

const FACILITIES = [
  {
    icon: "🔬",
    title: "বিজ্ঞান ল্যাব",
    text: "পদার্থ, রসায়ন ও জীববিজ্ঞানের আলাদা আধুনিক ল্যাব — হাতে-কলমে পরীক্ষা-নিরীক্ষার মাধ্যমে বিজ্ঞান শেখা।",
  },
  {
    icon: "💻",
    title: "কম্পিউটার ও ICT ল্যাব",
    text: "প্রতিটি শিক্ষার্থীর জন্য আলাদা কম্পিউটার, প্রোগ্রামিং ও রোবোটিক্স ক্লাবের সুবিধা।",
  },
  {
    icon: "📚",
    title: "সমৃদ্ধ লাইব্রেরি",
    text: "হাজারো বই, রেফারেন্স ও ডিজিটাল রিসোর্সসহ নিরিবিলি পাঠকক্ষ; অনলাইনে বই ইস্যুর সুবিধা।",
  },
  {
    icon: "🏟️",
    title: "খেলার মাঠ ও অডিটোরিয়াম",
    text: "বার্ষিক ক্রীড়া প্রতিযোগিতা, সাংস্কৃতিক অনুষ্ঠান ও বিজ্ঞান মেলার জন্য প্রশস্ত মাঠ ও অডিটোরিয়াম।",
  },
  {
    icon: "🛡️",
    title: "নিরাপদ ক্যাম্পাস",
    text: "ডিজিটাল উপস্থিতি, সিসিটিভি নজরদারি ও অভিভাবক নোটিফিকেশনে প্রতিটি শিক্ষার্থী নিরাপদ।",
  },
  {
    icon: "🎓",
    title: "স্মার্ট ক্লাসরুম",
    text: "মাল্টিমিডিয়া প্রজেক্টর ও ইন্টারঅ্যাক্টিভ পাঠদান — প্রতিটি ক্লাস এখন আরও জীবন্ত।",
  },
];

export default async function AboutPage() {
  const locale = await getLocale();
  const t = translator(locale);
  const [settings, teacherCards] = await Promise.all([
    getSettings(), listCachedTeacherCards(),
  ]);
  const teacherUsers = teacherCards.slice(0, 6);

  return (
    <div className="space-y-12">
      <PageHead
        title={t("আমাদের সম্পর্কে")}
        sub={t(
          "{school} — {tagline}। প্রযুক্তি আর মানবিক মূল্যবোধের সমন্বয়ে আগামী প্রজন্ম গড়ার প্রত্যয়।",
          { school: settings.schoolName, tagline: settings.tagline },
        )}
      />

      <section aria-label={t("প্রতিষ্ঠানের ইতিহাস")} className="card p-6 sm:p-8">
        <h2 className="text-2xl font-bold">
          <span className="grad-text">{t("আমাদের ইতিহাস")}</span>
        </h2>
        <div className="muted mt-4 space-y-4 leading-relaxed">
          <p>
            {t(
              "১৯৯৮ সালে মাত্র ১২০ জন শিক্ষার্থী নিয়ে {school}-এর যাত্রা শুরু। ছোট্ট একটি ভবন থেকে আজ এটি {students} শিক্ষার্থী ও {teachers} জন শিক্ষকের প্রাণবন্ত ডিজিটাল ক্যাম্পাস।",
              {
                school: settings.schoolName,
                students: num(settings.statsStudents, locale),
                teachers: num(settings.statsTeachers, locale),
              },
            )}
          </p>
          <p>
            {t(
              "২০০৮ সালে কলেজ শাখা চালুর মাধ্যমে প্রতিষ্ঠানটি পূর্ণাঙ্গ স্কুল অ্যান্ড কলেজে রূপ নেয়। ২০১৬ সালে আধুনিক বিজ্ঞান ল্যাব, কম্পিউটার ল্যাব ও সমৃদ্ধ লাইব্রেরি উদ্বোধন হয়। ২০২৪ সাল থেকে অনলাইন ভর্তি, ডিজিটাল উপস্থিতি, অনলাইন ফি ও অভিভাবক পোর্টালের মাধ্যমে আমরা সত্যিকারের স্মার্ট ক্যাম্পাসে পরিণত হয়েছি।",
            )}
          </p>
          <p>
            {t(
              "বোর্ড পরীক্ষায় ধারাবাহিক সাফল্য, বিজ্ঞান মেলা ও ক্রীড়া প্রতিযোগিতায় জাতীয় পর্যায়ের অর্জন — সবকিছুর পেছনে রয়েছে শিক্ষক, শিক্ষার্থী ও অভিভাবকের সম্মিলিত প্রচেষ্টা।",
            )}
          </p>
        </div>
      </section>

      <section aria-label={t("লক্ষ্য ও উদ্দেশ্য")} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="card p-6 sm:p-8">
          <div aria-hidden="true" className="text-3xl">🎯</div>
          <h2 className="mt-3 text-2xl font-bold">{t("আমাদের মিশন")}</h2>
          <p className="muted mt-3 leading-relaxed">
            {t(
              "প্রতিটি শিক্ষার্থীর মেধা ও মানবিক মূল্যবোধের বিকাশ ঘটানো; প্রযুক্তিনির্ভর, স্বচ্ছ ও পরিমাপযোগ্য শিক্ষাব্যবস্থার মাধ্যমে অভিভাবককে সন্তানের অগ্রগতির সঙ্গে সরাসরি যুক্ত রাখা।",
            )}
          </p>
        </div>
        <div className="card p-6 sm:p-8">
          <div aria-hidden="true" className="text-3xl">🔭</div>
          <h2 className="mt-3 text-2xl font-bold">{t("আমাদের ভিশন")}</h2>
          <p className="muted mt-3 leading-relaxed">
            {t(
              "এমন একটি ভবিষ্যৎ-প্রস্তুত প্রজন্ম গড়া, যারা জ্ঞান, প্রযুক্তি ও নৈতিকতায় সমৃদ্ধ হয়ে দেশ ও বিশ্বের কল্যাণে নেতৃত্ব দেবে — একটি সত্যিকারের ফিউচারিস্টিক ডিজিটাল ক্যাম্পাস থেকে।",
            )}
          </p>
        </div>
      </section>

      <section aria-label={t("প্রতিষ্ঠানের পরিসংখ্যান")} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label={t("মোট শিক্ষার্থী")}
          value={num(settings.statsStudents, locale)}
          hint={t("ষষ্ঠ থেকে একাদশ শ্রেণি")}
        />
        <StatCard
          label={t("শিক্ষক")}
          value={num(settings.statsTeachers, locale)}
          hint={t("অভিজ্ঞ শিক্ষকমণ্ডলী")}
        />
        <StatCard
          label={t("পাসের হার")}
          value={`${num(settings.statsPassRate, locale)}%`}
          hint={t("সর্বশেষ বোর্ড পরীক্ষায়")}
        />
      </section>

      <section aria-label={t("পরিচালনা পর্ষদ")}>
        <h2 className="mb-5 text-3xl font-bold">
          <span className="grad-text">{t("পরিচালনা ও নেতৃত্ব")}</span>
        </h2>
        <div className="card mb-4 flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <span
            aria-hidden="true"
            className="grid shrink-0 place-items-center rounded-[28px] text-2xl font-bold text-white"
            style={{ width: 92, height: 92, background: "var(--grad)" }}
          >
            {initials(settings.principalName)}
          </span>
          <div>
            <h3 className="text-xl font-bold">{settings.principalName}</h3>
            <p className="muted font-semibold">{t("অধ্যক্ষ ও পরিচালনা পর্ষদের প্রধান")}</p>
            <blockquote className="muted mt-3 leading-relaxed">“{settings.principalMessage}”</blockquote>
          </div>
        </div>

        {teacherUsers.length > 0 ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teacherUsers.map((teacher) => (
              <li key={teacher.id} className="card p-5">
                <div className="flex items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="grid shrink-0 place-items-center rounded-3xl text-lg font-bold text-white"
                    style={{ width: 56, height: 56, background: "var(--grad)" }}
                  >
                    {initials(loc(locale, teacher.name, teacher.nameEn) || t("শিক্ষক"))}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-bold">{loc(locale, teacher.name, teacher.nameEn) || t("শিক্ষক")}</h3>
                    <p className="muted text-sm font-semibold">
                      {loc(locale, teacher.designation, teacher.designationEn)} · {loc(locale, teacher.department, teacher.departmentEn)} {t("বিভাগ")}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <Link href="/academics/teachers" className="btn mt-5">
          {t("সব শিক্ষকের তালিকা দেখুন")}
        </Link>
      </section>

      <section aria-label={t("অবকাঠামো ও সুবিধা")}>
        <h2 className="mb-5 text-3xl font-bold">
          <span className="grad-text">{t("অবকাঠামো ও সুবিধা")}</span>
        </h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FACILITIES.map((facility) => (
            <li key={facility.title} className="card p-6">
              <div aria-hidden="true" className="text-3xl">
                {facility.icon}
              </div>
              <h3 className="mt-3 text-lg font-bold">{t(facility.title)}</h3>
              <p className="muted mt-2 text-sm leading-relaxed">{t(facility.text)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-label={t("ক্যাম্পাস পরিদর্শনের আহ্বান")}
        className="print-exact rounded-[28px] px-6 py-10 text-center text-white shadow-[var(--shadow)]"
        style={{ background: "linear-gradient(135deg,#0B1120,#1e2a52 55%,#0e3a4d)" }}
      >
        <h2 className="text-3xl font-bold">{t("ক্যাম্পাস ঘুরে দেখতে চান?")}</h2>
        <p className="mx-auto mt-3 max-w-xl text-slate-300">
          {t(
            "{address} — অফিস চলাকালীন যেকোনো সময় আসুন, অথবা আগে থেকে যোগাযোগ করে সময় ঠিক করুন।",
            { address: settings.address },
          )}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/contact" className="btn" style={{ background: "var(--grad)", color: "#fff", border: "none" }}>
            {t("যোগাযোগ করুন")}
          </Link>
          <Link
            href="/gallery"
            className="btn"
            style={{ background: "rgba(255,255,255,.1)", color: "#fff", border: "1px solid rgba(255,255,255,.35)" }}
          >
            {t("গ্যালারি দেখুন")}
          </Link>
        </div>
      </section>
    </div>
  );
}
