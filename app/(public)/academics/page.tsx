import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, PageHead } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { loc } from "@/lib/content-i18n";
import { listCachedClasses, listCachedSubjects, listCachedTeacherCards } from "@/lib/public-data";


export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("একাডেমিক"),
    description: t("শ্রেণি, বিষয়, ক্লাস রুটিন, পরীক্ষার রুটিন ও সিলেবাস ডাউনলোড।"),
  };
}

const PERIOD_TIMES = [
  "সকাল ৯:০০ – ৯:৪৫",
  "সকাল ৯:৫০ – ১০:৩৫",
  "সকাল ১০:৪০ – ১১:২৫",
  "সকাল ১১:৩০ – ১২:১৫",
  "দুপুর ১২:১৫ – ১২:৪৫",
  "দুপুর ১২:৫০ – ১:৩৫",
  "দুপুর ১:৪০ – ২:২৫",
  "দুপুর ২:৩০ – ৩:১৫",
];
const TIFFIN_INDEX = 4;
const FALLBACK_SUBJECTS = [
  "বাংলা",
  "ইংরেজি",
  "গণিত",
  "বিজ্ঞান",
  "তথ্য ও যোগাযোগ প্রযুক্তি",
  "সমাজবিজ্ঞান",
  "ইসলাম ও নৈতিক শিক্ষা / শারীরিক শিক্ষা",
];

/**
 * Build the 7 teaching slots for the general routine from the subject list.
 * Uses the class level with the most subjects (per-level subjects may exist,
 * e.g. BAN-9); names only. More than 7 subjects: the extras share the last
 * slot on rotation ("ধর্ম / শারীরিক শিক্ষা"). Fewer: padded with library /
 * co-curricular so no subject repeats within a day.
 */
function routineSubjects(subjects: { name: string; classLevel: number }[]): string[] {
  const byLevel = new Map<number, string[]>();
  for (const subject of subjects) {
    const names = byLevel.get(subject.classLevel) ?? [];
    if (!names.includes(subject.name)) names.push(subject.name);
    byLevel.set(subject.classLevel, names);
  }
  const best = [...byLevel.values()].sort((a, b) => b.length - a.length)[0];
  const names = best && best.length > 0 ? best : FALLBACK_SUBJECTS;
  if (names.length === 7) return names;
  if (names.length > 7) return [...names.slice(0, 6), names.slice(6).join(" / ")];
  return [...names, ...Array.from({ length: 7 - names.length }, () => "লাইব্রেরি / সহশিক্ষা কার্যক্রম")];
}

const WEEKDAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার"];

const EXAM_ROUTINE = [
  { day: "শনিবার", subject: "বাংলা ১ম ও ২য় পত্র", time: "সকাল ১০:০০ – দুপুর ১:০০" },
  { day: "রবিবার", subject: "ইংরেজি ১ম ও ২য় পত্র", time: "সকাল ১০:০০ – দুপুর ১:০০" },
  { day: "সোমবার", subject: "গণিত", time: "সকাল ১০:০০ – দুপুর ১:০০" },
  { day: "মঙ্গলবার", subject: "বিজ্ঞান (পদার্থ, রসায়ন, জীববিজ্ঞান)", time: "সকাল ১০:০০ – দুপুর ১:০০" },
  { day: "বুধবার", subject: "তথ্য ও যোগাযোগ প্রযুক্তি", time: "সকাল ১০:০০ – দুপুর ১:০০" },
  { day: "বৃহস্পতিবার", subject: "সমাজবিজ্ঞান ও ধর্ম শিক্ষা", time: "সকাল ১০:০০ – দুপুর ১:০০" },
];

export default async function AcademicsPage() {
  const locale = await getLocale();
  const t = translator(locale);
  const [classes, subjects, teachers] = await Promise.all([
    listCachedClasses(),
    listCachedSubjects(),
    listCachedTeacherCards(),
  ]);
  const teacherNameById = new Map(
    teachers.map((teacher) => [
      teacher.id, loc(locale, teacher.name, teacher.nameEn),
    ]),
  );

  const sortedClasses = [...classes].sort((a, b) => a.level - b.level || a.section.localeCompare(b.section));

  const teachingSubjects = routineSubjects(subjects.map((s) => ({ name: loc(locale, s.name, s.nameEn), classLevel: s.classLevel })));
  const subjectGroups = Array.from(
    subjects.reduce((map, subject) => {
      const levels = map.get(subject.name) ?? new Set<number>();
      levels.add(subject.classLevel);
      map.set(subject.name, levels);
      return map;
    }, new Map<string, Set<number>>()),
  ).map(([name, levels]) => {
    const sorted = [...levels].sort((a, b) => a - b);
    const label =
      sorted.length > 1
        ? t("শ্রেণি {from}–{to}", {
            from: num(sorted[0], locale),
            to: num(sorted[sorted.length - 1], locale),
          })
        : t("শ্রেণি {level}", { level: num(sorted[0], locale) });
    const en = subjects.find((s) => s.name === name)?.nameEn ?? "";
    return { name: loc(locale, name, en), label };
  });

  return (
    <div className="space-y-12">
      <PageHead
        title={t("একাডেমিক")}
        sub={t(
          "শ্রেণি ও বিষয়ের তালিকা, ক্লাস রুটিন, পরীক্ষার রুটিন এবং সিলেবাস — সব এক জায়গায়।",
        )}
      />

      <section aria-label={t("শ্রেণিসমূহ")}>
        <h2 className="mb-5 text-3xl font-bold">
          <span className="grad-text">{t("শ্রেণিসমূহ")}</span>
        </h2>
        {sortedClasses.length === 0 ? (
          <EmptyState
            title={t("শ্রেণির তথ্য এখনো যোগ হয়নি")}
            sub={t("অফিসে যোগাযোগ করুন।")}
            href="/contact"
            cta={t("যোগাযোগ করুন")}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedClasses.map((classRoom) => (
              <li key={classRoom.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-bold">
                    {loc(locale, classRoom.name, classRoom.nameEn)}{" "}
                    <span className="muted">
                      {t("({section} শাখা)", { section: classRoom.section })}
                    </span>
                  </h3>
                  <Badge tone="blue">
                    {t("লেভেল {level}", { level: num(classRoom.level, locale) })}
                  </Badge>
                </div>
                <dl className="muted mt-3 space-y-1 text-sm font-semibold">
                  <div className="flex justify-between gap-3">
                    <dt>{t("কক্ষ নম্বর")}</dt>
                    <dd className="text-[var(--text)]">{classRoom.room ? loc(locale, classRoom.room) : "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>{t("শ্রেণি শিক্ষক")}</dt>
                    <dd className="text-right text-[var(--text)]">
                      {classRoom.classTeacherId
                        ? (teacherNameById.get(classRoom.classTeacherId) ?? "—")
                        : "—"}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label={t("বিষয়সমূহ")}>
        <h2 className="mb-5 text-3xl font-bold">
          <span className="grad-text">{t("বিষয়সমূহ")}</span>
        </h2>
        {subjectGroups.length === 0 ? (
          <EmptyState title={t("বিষয়ের তথ্য এখনো যোগ হয়নি")} />
        ) : (
          <ul className="flex flex-wrap gap-3">
            {subjectGroups.map((subject) => (
              <li key={subject.name} className="card flex items-center gap-3 px-5 py-4">
                <span className="font-bold">{subject.name}</span>
                <Badge tone="green">{subject.label}</Badge>
              </li>
            ))}
          </ul>
        )}
        <Link href="/academics/teachers" className="btn btn-primary mt-6">
          {t("শিক্ষকবৃন্দের তালিকা দেখুন")}
        </Link>
      </section>

      <section aria-label={t("ক্লাস রুটিন")} className="card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">{t("সাধারণ ক্লাস রুটিন")}</h2>
            <p className="muted mt-1 text-sm">
              {t(
                "রবিবার–বৃহস্পতিবার · শ্রেণিভেদে বিষয়ের ক্রম বদলাতে পারে; নিজ শ্রেণির রুটিন শ্রেণি শিক্ষকের কাছ থেকে নিশ্চিত করুন।",
              )}
            </p>
          </div>
          <PrintButton label={t("রুটিন প্রিন্ট / PDF")} />
        </div>
        <div className="table-wrap">
          <table className="data">
            <caption className="sr-only">{t("দৈনিক ক্লাস রুটিন")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("সময়")}</th>
                {WEEKDAYS.map((day) => (
                  <th key={day} scope="col">
                    {t(day)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIOD_TIMES.map((time, periodIndex) => {
                const isTiffin = periodIndex === TIFFIN_INDEX;
                // Teaching-slot index skips the tiffin row, so rotating by
                // day gives every day all 7 subjects exactly once.
                const slot = periodIndex < TIFFIN_INDEX ? periodIndex : periodIndex - 1;
                return (
                  <tr key={time}>
                    <th scope="row" className="whitespace-nowrap">
                      {t(time)}
                    </th>
                    {WEEKDAYS.map((day, dayIndex) => (
                      <td key={day} className={isTiffin ? "muted font-semibold" : undefined}>
                        {isTiffin
                          ? t("টিফিন বিরতি")
                          : teachingSubjects[(slot + dayIndex) % teachingSubjects.length]}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label={t("পরীক্ষার রুটিন")} className="card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">{t("বার্ষিক পরীক্ষার রুটিন")}</h2>
            <p className="muted mt-1 text-sm">
              {t(
                "প্রতিদিন সকাল ১০টা থেকে দুপুর ১টা। প্রবেশপত্র ছাড়া পরীক্ষায় বসা যাবে না — শ্রেণি শিক্ষকের কাছ থেকে প্রবেশপত্র সংগ্রহ করুন।",
              )}
            </p>
          </div>
          <PrintButton label={t("পরীক্ষার রুটিন প্রিন্ট / PDF")} />
        </div>
        <div className="table-wrap">
          <table className="data">
            <caption className="sr-only">{t("বার্ষিক পরীক্ষার রুটিন")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("বার")}</th>
                <th scope="col">{t("বিষয়")}</th>
                <th scope="col">{t("সময়")}</th>
              </tr>
            </thead>
            <tbody>
              {EXAM_ROUTINE.map((row) => (
                <tr key={row.day}>
                  <th scope="row">{t(row.day)}</th>
                  <td>{t(row.subject)}</td>
                  <td className="whitespace-nowrap">{t(row.time)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted mt-4 text-sm">
          {t("তারিখসহ চূড়ান্ত রুটিনের জন্য")}{" "}
          <Link href="/notices" className="font-bold underline">
            {t("নোটিস বোর্ড")}
          </Link>{" "}
          {t("দেখুন।")}
        </p>
      </section>

      <section aria-label={t("সিলেবাস ডাউনলোড")} className="card p-6 sm:p-8">
        <h2 className="text-2xl font-bold">
          <span className="grad-text">{t("সিলেবাস ডাউনলোড")}</span>
        </h2>
        <p className="muted mt-2 max-w-2xl">
          {t(
            "শ্রেণিভিত্তিক সিলেবাসের সারসংক্ষেপ টেক্সট ফাইল আকারে ডাউনলোড করুন। বিস্তারিত অধ্যায়ভিত্তিক সিলেবাস শ্রেণি শিক্ষকের কাছে পাওয়া যাবে।",
          )}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="/syllabus.txt" download className="btn btn-primary">
            {t("⬇ সিলেবাস ডাউনলোড করুন")}
          </a>
          <Link href="/academics/teachers" className="btn">
            {t("বিষয়ভিত্তিক শিক্ষক খুঁজুন")}
          </Link>
        </div>
      </section>
    </div>
  );
}
