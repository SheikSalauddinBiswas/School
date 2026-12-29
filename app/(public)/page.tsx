import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, StatCard, monogram } from "@/components/ui";
import { Countdown, HeroVisual, MagneticLink } from "@/components/widgets";
import { getSettings } from "@/lib/data";
import { bnDate, initials, taka } from "@/lib/format";
import { overallGpa } from "@/lib/grades";
import { getStore } from "@/lib/store";
import type { NoticeCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "হোম",
  description:
    "ভর্তি, নোটিস, রেজাল্ট, উপস্থিতি ও ফি — সবকিছু একটাই স্মার্ট ডিজিটাল ক্যাম্পাস প্ল্যাটফর্মে।",
};

const CATEGORY_LABEL: Record<NoticeCategory, string> = {
  EXAM: "পরীক্ষা",
  HOLIDAY: "ছুটি",
  ADMISSION: "ভর্তি",
  EVENT: "ইভেন্ট",
  GENERAL: "সাধারণ",
};

const MILESTONES = [
  {
    year: "১৯৯৮",
    title: "প্রতিষ্ঠা",
    text: "মাত্র ১২০ জন শিক্ষার্থী নিয়ে যাত্রা শুরু — ছোট্ট একটি ভবন, বড় একটি স্বপ্ন।",
  },
  {
    year: "২০০৮",
    title: "কলেজ শাখা চালু",
    text: "একাদশ–দ্বাদশ শ্রেণি চালুর মাধ্যমে পূর্ণাঙ্গ স্কুল অ্যান্ড কলেজে রূপান্তর।",
  },
  {
    year: "২০১৬",
    title: "বিজ্ঞান ও ICT ল্যাব",
    text: "আধুনিক বিজ্ঞান ল্যাব, কম্পিউটার ল্যাব ও সমৃদ্ধ লাইব্রেরি উদ্বোধন।",
  },
  {
    year: "২০২৪",
    title: "ডিজিটাল ক্যাম্পাস",
    text: "অনলাইন ভর্তি, ডিজিটাল উপস্থিতি ও অভিভাবক পোর্টালের মাধ্যমে স্মার্ট ক্যাম্পাসের সূচনা।",
  },
  {
    year: "২০২৭",
    title: "ভবিষ্যৎ পরিকল্পনা",
    text: "রোবোটিক্স ও AI ক্লাব, নতুন একাডেমিক ভবন এবং শতভাগ ডিজিটাল সেবার লক্ষ্য।",
  },
];

export default async function HomePage() {
  const store = await getStore();
  const [settings, notices, events, students, classes] = await Promise.all([
    getSettings(),
    store.listNotices(),
    store.listEvents(),
    store.listStudents(),
    store.listClasses(),
  ]);

  const sortedNotices = [...notices].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.publishedAt.localeCompare(a.publishedAt);
  });
  const highlighted = sortedNotices.slice(0, 3);
  const latestNotice = [...notices].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt),
  )[0];

  const upcomingEvents = [...events]
    .filter((event) => new Date(event.startsAt).getTime() >= Date.now() - 86400000)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const nextEvent = upcomingEvents[0];

  // Top students by overall GPA across ALL students; an exam only counts
  // toward the ranking when it has at least 4 subject results.
  const topStudents = (
    await Promise.all(
      students.map(async (student) => {
        const [results, user] = await Promise.all([
          store.listResultsByStudent(student.id),
          store.findUserById(student.userId),
        ]);
        const examIds = Array.from(new Set(results.map((r) => r.examId)));
        const gpas = examIds
          .map((examId) => results.filter((r) => r.examId === examId))
          .filter((rows) => rows.length >= 4)
          .map((rows) => overallGpa(rows));
        const gpa = gpas.length ? Math.max(...gpas) : 0;
        const classRoom = classes.find((c) => c.id === student.classId);
        return {
          id: student.id,
          name: user?.name ?? "শিক্ষার্থী",
          gpa,
          classLabel: classRoom ? `${classRoom.name} (${classRoom.section})` : student.section,
        };
      }),
    )
  )
    .filter((s) => s.gpa > 0)
    .sort((a, b) => b.gpa - a.gpa)
    .slice(0, 3);

  return (
    <div className="space-y-14">
      {/* Hero */}
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-2">
        <div className="view-in">
          <Badge tone={settings.admissionOpen ? "green" : "amber"}>
            {settings.admissionOpen ? "ভর্তি চলছে" : "ভর্তি বন্ধ"}
          </Badge>
          <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl">
            <span className="grad-text">{settings.heroTitle}</span>
          </h1>
          <p className="muted mt-4 max-w-xl text-lg">{settings.heroSubtitle}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <MagneticLink href="/admission" primary>
              অনলাইনে ভর্তি আবেদন করুন
            </MagneticLink>
            <MagneticLink href="/notices">নোটিস বোর্ড দেখুন</MagneticLink>
          </div>
          <p className="muted mt-5 text-sm font-semibold">
            মাসিক ফি {taka(settings.monthlyFeeDefault)} থেকে · Ctrl+K চাপলেই স্মার্ট সার্চ
          </p>
        </div>
        <HeroVisual
          mark={monogram(settings.schoolName)}
          stats={[
            { label: "শিক্ষার্থী", value: settings.statsStudents.toLocaleString("bn-BD") },
            { label: "শিক্ষক", value: settings.statsTeachers.toLocaleString("bn-BD") },
            { label: "পাসের হার", value: `${settings.statsPassRate.toLocaleString("bn-BD")}%` },
          ]}
        />
      </section>

      {/* Bento grid */}
      <section aria-label="প্রতিষ্ঠানের সংক্ষিপ্ত চিত্র" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="মোট শিক্ষার্থী"
          value={settings.statsStudents.toLocaleString("bn-BD")}
          hint="ষষ্ঠ থেকে একাদশ শ্রেণি"
        />
        <StatCard
          label="শিক্ষক"
          value={settings.statsTeachers.toLocaleString("bn-BD")}
          hint="অভিজ্ঞ ও প্রশিক্ষিত শিক্ষকমণ্ডলী"
        />
        <StatCard
          label="পাসের হার"
          value={`${settings.statsPassRate.toLocaleString("bn-BD")}%`}
          hint="সর্বশেষ বোর্ড পরীক্ষায়"
        />
        <div className="card p-5">
          <div className="muted text-sm font-semibold">পরবর্তী ইভেন্ট</div>
          {nextEvent ? (
            <div className="mt-1">
              <Countdown targetISO={nextEvent.startsAt} title={nextEvent.title} />
              <div className="muted mt-1 text-sm">
                {bnDate(nextEvent.startsAt)} · {nextEvent.location}
              </div>
            </div>
          ) : (
            <div className="mt-1 font-bold">শীঘ্রই ঘোষণা আসছে</div>
          )}
        </div>

        <div className="card p-5 sm:col-span-2">
          <div className="muted text-sm font-semibold">সর্বশেষ নোটিস</div>
          {latestNotice ? (
            <>
              <Link href={`/notices/${latestNotice.id}`} className="mt-1 block text-lg font-bold">
                {latestNotice.title}
              </Link>
              <p className="muted mt-1 line-clamp-2 text-sm">{latestNotice.body}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone="blue">{CATEGORY_LABEL[latestNotice.category]}</Badge>
                <span className="muted text-sm">{bnDate(latestNotice.publishedAt)}</span>
                <Link href="/notices" className="btn btn-sm ml-auto">
                  সব নোটিস
                </Link>
              </div>
            </>
          ) : (
            <p className="muted mt-1">এখনো কোনো নোটিস প্রকাশিত হয়নি।</p>
          )}
        </div>

        <div
          className="print-exact rounded-[22px] p-5 text-white shadow-[var(--shadow)] sm:col-span-2"
          style={{ background: "var(--grad)" }}
        >
          <div className="text-sm font-bold uppercase tracking-wide opacity-90">ভর্তি আবেদন</div>
          <div className="mt-1 text-2xl font-bold">
            {settings.admissionOpen ? "অনলাইনে আবেদন চলছে" : "ভর্তি শীঘ্রই শুরু হবে"}
          </div>
          <p className="mt-1 text-sm opacity-90">
            ছয়টি সহজ ধাপে আবেদন করুন, ট্র্যাকিং আইডি দিয়ে যেকোনো সময় অবস্থা জানুন।
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/admission"
              className="btn"
              style={{ background: "#fff", color: "#0B1120", border: "none" }}
            >
              আবেদন করুন
            </Link>
            <Link
              href="/admission/track"
              className="btn"
              style={{ background: "rgba(255,255,255,.16)", color: "#fff", border: "1px solid rgba(255,255,255,.4)" }}
            >
              আবেদন ট্র্যাক করুন
            </Link>
          </div>
        </div>
      </section>

      {/* Principal message */}
      <section aria-label="অধ্যক্ষের বাণী" className="card grid gap-6 p-6 sm:p-8 md:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-4 md:flex-col md:text-center">
          <span
            aria-hidden="true"
            className="grid shrink-0 place-items-center rounded-[28px] text-2xl font-bold text-white"
            style={{ width: 92, height: 92, background: "var(--grad)" }}
          >
            {initials(settings.principalName)}
          </span>
          <div>
            <div className="font-bold">{settings.principalName}</div>
            <div className="muted text-sm font-semibold">অধ্যক্ষ, {settings.schoolName}</div>
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-bold">
            <span className="grad-text">অধ্যক্ষের বাণী</span>
          </h2>
          <blockquote className="muted mt-3 text-lg leading-relaxed">
            “{settings.principalMessage}”
          </blockquote>
          <Link href="/about" className="btn btn-sm mt-5">
            প্রতিষ্ঠান সম্পর্কে জানুন
          </Link>
        </div>
      </section>

      {/* Highlighted notices */}
      <section aria-label="গুরুত্বপূর্ণ নোটিস">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-3xl font-bold">
            <span className="grad-text">গুরুত্বপূর্ণ নোটিস</span>
          </h2>
          <Link href="/notices" className="btn btn-sm">
            সব নোটিস দেখুন
          </Link>
        </div>
        {highlighted.length === 0 ? (
          <EmptyState title="এখনো কোনো নোটিস নেই" sub="নতুন নোটিস প্রকাশিত হলে এখানে দেখা যাবে।" />
        ) : (
          <ul className="grid gap-4 md:grid-cols-3">
            {highlighted.map((notice) => (
              <li key={notice.id}>
                <Link href={`/notices/${notice.id}`} className="card block h-full p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="blue">{CATEGORY_LABEL[notice.category]}</Badge>
                    {notice.pinned ? <Badge tone="amber">📌 পিন করা</Badge> : null}
                    <span className="muted ml-auto text-sm">{bnDate(notice.publishedAt)}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold">{notice.title}</h3>
                  <p className="muted mt-2 line-clamp-3 text-sm">{notice.body}</p>
                  <span className="mt-4 inline-block font-bold" style={{ color: "#4f46e5" }}>
                    বিস্তারিত পড়ুন →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Top students */}
      {topStudents.length > 0 ? (
        <section aria-label="মেধাবী শিক্ষার্থী">
          <h2 className="mb-5 text-3xl font-bold">
            <span className="grad-text">মেধাবী শিক্ষার্থী</span>
          </h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {topStudents.map((student, index) => (
              <li key={student.id} className="card p-6 text-center">
                <div className="text-sm font-bold" style={{ color: "#b45309" }}>
                  {["🥇 প্রথম", "🥈 দ্বিতীয়", "🥉 তৃতীয়"][index]}
                </div>
                <span
                  aria-hidden="true"
                  className="mx-auto mt-4 grid place-items-center rounded-[26px] text-xl font-bold text-white"
                  style={{ width: 76, height: 76, background: "var(--grad)" }}
                >
                  {initials(student.name)}
                </span>
                <h3 className="mt-4 text-lg font-bold">{student.name}</h3>
                <p className="muted text-sm font-semibold">{student.classLabel}</p>
                <div className="mt-3">
                  <Badge tone="green">GPA {student.gpa.toFixed(2)}</Badge>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* Events */}
      <section aria-label="আসন্ন ইভেন্ট">
        <h2 className="mb-5 text-3xl font-bold">
          <span className="grad-text">আসন্ন ইভেন্ট</span>
        </h2>
        {upcomingEvents.length === 0 ? (
          <EmptyState title="আসন্ন কোনো ইভেন্ট নেই" sub="নতুন ইভেন্টের ঘোষণা নোটিস বোর্ডে পাওয়া যাবে।" href="/notices" cta="নোটিস দেখুন" />
        ) : (
          <ul className="grid gap-4 md:grid-cols-3">
            {upcomingEvents.slice(0, 6).map((event) => (
              <li key={event.id} className="card p-5">
                <Badge tone="green">{bnDate(event.startsAt)}</Badge>
                <h3 className="mt-3 text-lg font-bold">{event.title}</h3>
                <p className="muted mt-2 text-sm">{event.description}</p>
                <p className="muted mt-3 text-sm font-semibold">📍 {event.location}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Timeline */}
      <section aria-label="প্রতিষ্ঠানের ইতিহাস">
        <h2 className="mb-6 text-3xl font-bold">
          <span className="grad-text">আমাদের যাত্রা</span>
        </h2>
        <ol className="relative space-y-6 border-l-2 pl-6 sm:pl-8" style={{ borderColor: "var(--border)" }}>
          {MILESTONES.map((milestone) => (
            <li key={milestone.year} className="view-in relative">
              <span
                aria-hidden="true"
                className="absolute -left-[calc(1.5rem_+_9px)] top-1 rounded-full sm:-left-[calc(2rem_+_9px)]"
                style={{
                  width: 16,
                  height: 16,
                  background: "var(--grad)",
                  boxShadow: "0 0 0 5px var(--chip)",
                }}
              />
              <div className="card p-5">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-2xl font-bold" style={{ fontFamily: "var(--font-en)" }}>
                    {milestone.year}
                  </span>
                  <h3 className="text-lg font-bold">{milestone.title}</h3>
                </div>
                <p className="muted mt-2">{milestone.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA band */}
      <section
        aria-label="ভর্তির আহ্বান"
        className="print-exact rounded-[28px] px-6 py-10 text-center text-white shadow-[var(--shadow)] sm:px-10"
        style={{ background: "linear-gradient(135deg,#0B1120,#1e2a52 55%,#0e3a4d)" }}
      >
        <h2 className="text-3xl font-bold sm:text-4xl">আপনার সন্তানের ভবিষ্যৎ শুরু হোক এখান থেকেই</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          {settings.admissionOpen
            ? "আসন সীমিত — আজই অনলাইনে ভর্তি আবেদন করুন এবং ট্র্যাকিং আইডি দিয়ে অবস্থা জানুন।"
            : "ভর্তি বিজ্ঞপ্তির জন্য নোটিস বোর্ডে চোখ রাখুন, অথবা ক্যাম্পাস ঘুরে দেখতে যোগাযোগ করুন।"}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/admission"
            className="btn"
            style={{ background: "var(--grad)", color: "#fff", border: "none" }}
          >
            ভর্তি আবেদন করুন
          </Link>
          <Link
            href="/contact"
            className="btn"
            style={{ background: "rgba(255,255,255,.1)", color: "#fff", border: "1px solid rgba(255,255,255,.35)" }}
          >
            যোগাযোগ করুন
          </Link>
        </div>
      </section>
    </div>
  );
}
