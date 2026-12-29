import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, StatCard } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { initials } from "@/lib/format";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "আমাদের সম্পর্কে",
  description: "প্রতিষ্ঠানের ইতিহাস, লক্ষ্য-উদ্দেশ্য, পরিচালনা পর্ষদ ও অবকাঠামো।",
};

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
  const store = await getStore();
  const [settings, teachers] = await Promise.all([getSettings(), store.listTeachers()]);
  const teacherUsers = await Promise.all(
    teachers.slice(0, 6).map(async (teacher) => ({
      teacher,
      user: await store.findUserById(teacher.userId),
    })),
  );

  return (
    <div className="space-y-12">
      <PageHead
        title="আমাদের সম্পর্কে"
        sub={`${settings.schoolName} — ${settings.tagline}। প্রযুক্তি আর মানবিক মূল্যবোধের সমন্বয়ে আগামী প্রজন্ম গড়ার প্রত্যয়।`}
      />

      <section aria-label="প্রতিষ্ঠানের ইতিহাস" className="card p-6 sm:p-8">
        <h2 className="text-2xl font-bold">
          <span className="grad-text">আমাদের ইতিহাস</span>
        </h2>
        <div className="muted mt-4 space-y-4 leading-relaxed">
          <p>
            ১৯৯৮ সালে মাত্র ১২০ জন শিক্ষার্থী নিয়ে {settings.schoolName}-এর যাত্রা শুরু। ছোট্ট একটি
            ভবন থেকে আজ এটি {settings.statsStudents.toLocaleString("bn-BD")} শিক্ষার্থী ও{" "}
            {settings.statsTeachers.toLocaleString("bn-BD")} জন শিক্ষকের প্রাণবন্ত ডিজিটাল ক্যাম্পাস।
          </p>
          <p>
            ২০০৮ সালে কলেজ শাখা চালুর মাধ্যমে প্রতিষ্ঠানটি পূর্ণাঙ্গ স্কুল অ্যান্ড কলেজে রূপ নেয়।
            ২০১৬ সালে আধুনিক বিজ্ঞান ল্যাব, কম্পিউটার ল্যাব ও সমৃদ্ধ লাইব্রেরি উদ্বোধন হয়। ২০২৪ সাল
            থেকে অনলাইন ভর্তি, ডিজিটাল উপস্থিতি, অনলাইন ফি ও অভিভাবক পোর্টালের মাধ্যমে আমরা
            সত্যিকারের স্মার্ট ক্যাম্পাসে পরিণত হয়েছি।
          </p>
          <p>
            বোর্ড পরীক্ষায় ধারাবাহিক সাফল্য, বিজ্ঞান মেলা ও ক্রীড়া প্রতিযোগিতায় জাতীয় পর্যায়ের
            অর্জন — সবকিছুর পেছনে রয়েছে শিক্ষক, শিক্ষার্থী ও অভিভাবকের সম্মিলিত প্রচেষ্টা।
          </p>
        </div>
      </section>

      <section aria-label="লক্ষ্য ও উদ্দেশ্য" className="grid gap-4 md:grid-cols-2">
        <div className="card p-6 sm:p-8">
          <div aria-hidden="true" className="text-3xl">🎯</div>
          <h2 className="mt-3 text-2xl font-bold">আমাদের মিশন</h2>
          <p className="muted mt-3 leading-relaxed">
            প্রতিটি শিক্ষার্থীর মেধা ও মানবিক মূল্যবোধের বিকাশ ঘটানো; প্রযুক্তিনির্ভর, স্বচ্ছ ও
            পরিমাপযোগ্য শিক্ষাব্যবস্থার মাধ্যমে অভিভাবককে সন্তানের অগ্রগতির সঙ্গে সরাসরি যুক্ত রাখা।
          </p>
        </div>
        <div className="card p-6 sm:p-8">
          <div aria-hidden="true" className="text-3xl">🔭</div>
          <h2 className="mt-3 text-2xl font-bold">আমাদের ভিশন</h2>
          <p className="muted mt-3 leading-relaxed">
            এমন একটি ভবিষ্যৎ-প্রস্তুত প্রজন্ম গড়া, যারা জ্ঞান, প্রযুক্তি ও নৈতিকতায় সমৃদ্ধ হয়ে
            দেশ ও বিশ্বের কল্যাণে নেতৃত্ব দেবে — একটি সত্যিকারের ফিউচারিস্টিক ডিজিটাল ক্যাম্পাস থেকে।
          </p>
        </div>
      </section>

      <section aria-label="প্রতিষ্ঠানের পরিসংখ্যান" className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="মোট শিক্ষার্থী"
          value={settings.statsStudents.toLocaleString("bn-BD")}
          hint="ষষ্ঠ থেকে একাদশ শ্রেণি"
        />
        <StatCard
          label="শিক্ষক"
          value={settings.statsTeachers.toLocaleString("bn-BD")}
          hint="অভিজ্ঞ শিক্ষকমণ্ডলী"
        />
        <StatCard
          label="পাসের হার"
          value={`${settings.statsPassRate.toLocaleString("bn-BD")}%`}
          hint="সর্বশেষ বোর্ড পরীক্ষায়"
        />
      </section>

      <section aria-label="পরিচালনা পর্ষদ">
        <h2 className="mb-5 text-3xl font-bold">
          <span className="grad-text">পরিচালনা ও নেতৃত্ব</span>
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
            <p className="muted font-semibold">অধ্যক্ষ ও পরিচালনা পর্ষদের প্রধান</p>
            <blockquote className="muted mt-3 leading-relaxed">“{settings.principalMessage}”</blockquote>
          </div>
        </div>

        {teacherUsers.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teacherUsers.map(({ teacher, user }) => (
              <li key={teacher.id} className="card p-5">
                <div className="flex items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="grid shrink-0 place-items-center rounded-3xl text-lg font-bold text-white"
                    style={{ width: 56, height: 56, background: "var(--grad)" }}
                  >
                    {initials(user?.name ?? "শিক্ষক")}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-bold">{user?.name ?? "শিক্ষক"}</h3>
                    <p className="muted text-sm font-semibold">
                      {teacher.designation} · {teacher.department} বিভাগ
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <Link href="/academics/teachers" className="btn mt-5">
          সব শিক্ষকের তালিকা দেখুন
        </Link>
      </section>

      <section aria-label="অবকাঠামো ও সুবিধা">
        <h2 className="mb-5 text-3xl font-bold">
          <span className="grad-text">অবকাঠামো ও সুবিধা</span>
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FACILITIES.map((facility) => (
            <li key={facility.title} className="card p-6">
              <div aria-hidden="true" className="text-3xl">
                {facility.icon}
              </div>
              <h3 className="mt-3 text-lg font-bold">{facility.title}</h3>
              <p className="muted mt-2 text-sm leading-relaxed">{facility.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-label="ক্যাম্পাস পরিদর্শনের আহ্বান"
        className="print-exact rounded-[28px] px-6 py-10 text-center text-white shadow-[var(--shadow)]"
        style={{ background: "linear-gradient(135deg,#0B1120,#1e2a52 55%,#0e3a4d)" }}
      >
        <h2 className="text-3xl font-bold">ক্যাম্পাস ঘুরে দেখতে চান?</h2>
        <p className="mx-auto mt-3 max-w-xl text-slate-300">
          {settings.address} — অফিস চলাকালীন যেকোনো সময় আসুন, অথবা আগে থেকে যোগাযোগ করে সময় ঠিক করুন।
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/contact" className="btn" style={{ background: "var(--grad)", color: "#fff", border: "none" }}>
            যোগাযোগ করুন
          </Link>
          <Link
            href="/gallery"
            className="btn"
            style={{ background: "rgba(255,255,255,.1)", color: "#fff", border: "1px solid rgba(255,255,255,.35)" }}
          >
            গ্যালারি দেখুন
          </Link>
        </div>
      </section>
    </div>
  );
}
