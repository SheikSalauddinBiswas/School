import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, todayISO } from "@/lib/data";
import { bnDate, num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { NoProfile, NoticeList, SectionCard, requireRole, subjectName } from "../_shared";
import { loc, locField } from "@/lib/content-i18n";

export default async function TeacherDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/teacher");
  requireRole(session, "TEACHER");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const teacher = await store.getTeacherByUserId(session.id);
  if (!teacher) return <NoProfile what="শিক্ষক" />;

  const today = todayISO();
  const [classes, subjects, students, assignments, submissions, notices] =
    await Promise.all([
      store.listClasses(),
      store.listSubjects(),
      store.listStudents(),
      store.listAssignments(),
      store.listSubmissions(),
      store.listNotices(),
    ]);
  const ownClasses = classes.filter((c) => teacher.classIds.includes(c.id));
  const myAssignments = assignments.filter((a) => a.teacherId === teacher.id);
  const myAssignmentIds = new Set(myAssignments.map((a) => a.id));
  const pendingSubmissions = submissions.filter(
    (s) => myAssignmentIds.has(s.assignmentId) && !s.feedback,
  ).length;

  const todayByClass = await Promise.all(
    ownClasses.map(async (c) => {
      const rows = await store.listAttendanceByClassDate(c.id, today);
      return {
        classRoom: c,
        total: students.filter((s) => s.classId === c.id).length,
        marked: rows.length,
        present: rows.filter((r) => r.status !== "ABSENT").length,
        absent: rows.filter((r) => r.status === "ABSENT").length,
      };
    }),
  );

  return (
    <div>
      <PageHead
        title={t("আসসালামু আলাইকুম, {name}", { name: loc(locale, session.name, session.nameEn) })}
        sub={t("{designation} · {department} · {id} · আজ {date}", {
          designation: locField(locale, teacher, "designation"), department: locField(locale, teacher, "department"),
          id: teacher.employeeId, date: bnDate(today, locale),
        })}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label={t("আমার শ্রেণি")} value={num(ownClasses.length, locale)}
          hint={ownClasses.map((c) => classLabel(classes, c.id, locale)).join(", ")
            || t("কোনো শ্রেণি বরাদ্দ নেই")} />
        <StatCard label={t("আমার বিষয়")} value={num(teacher.subjectIds.length, locale)}
          hint={teacher.subjectIds.map((id) => subjectName(subjects, id, locale)).join(", ")
            || t("কোনো বিষয় বরাদ্দ নেই")} />
        <StatCard label={t("ফিডব্যাক বাকি জমা")} value={num(pendingSubmissions, locale)}
          hint={pendingSubmissions
            ? t("শিক্ষার্থীরা অপেক্ষা করছে")
            : t("সব ফিডব্যাক দেওয়া হয়েছে")} />
        <StatCard label={t("আমার অ্যাসাইনমেন্ট")} value={num(myAssignments.length, locale)}
          hint={t("মোট প্রকাশিত কাজ")} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
        <SectionCard title={t("আজকের উপস্থিতি (আমার শ্রেণি)")}
          action={{ href: "/portal/teacher/attendance", label: t("উপস্থিতি নিন") }}>
          {todayByClass.length === 0 ? (
            <p className="muted">
              {t("আপনার নামে কোনো শ্রেণি বরাদ্দ নেই। অ্যাডমিনকে শ্রেণি বরাদ্দ করতে বলুন।")}
            </p>
          ) : (
            <ul className="space-y-3">
              {todayByClass.map(({ classRoom, total, marked, present, absent }) => (
                <li key={classRoom.id} className="rounded-2xl p-4"
                  style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{classLabel(classes, classRoom.id, locale)}</span>
                    {marked === 0 ? (
                      <span className="badge badge-amber">{t("এখনো নেওয়া হয়নি")}</span>
                    ) : (
                      <span className="badge badge-green">{t("নেওয়া হয়েছে")}</span>
                    )}
                  </div>
                  <p className="muted text-sm mt-1">
                    {marked === 0
                      ? t("{n} জন শিক্ষার্থীর উপস্থিতি বাকি আছে।", { n: num(total, locale) })
                      : t("উপস্থিত {present} জন · অনুপস্থিত {absent} জন · মোট {total} জন", {
                        present: num(present, locale),
                        absent: num(absent, locale),
                        total: num(total, locale),
                      })}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2 mt-4">
            <Link href="/portal/teacher/marks" className="btn btn-sm" style={{ minHeight: 44 }}>
              {t("নম্বর দিন")}
            </Link>
            <Link href="/portal/teacher/assignments" className="btn btn-sm" style={{ minHeight: 44 }}>
              {t("অ্যাসাইনমেন্ট দেখুন")}
            </Link>
          </div>
        </SectionCard>

        <SectionCard title={t("সর্বশেষ নোটিস")}
          action={{ href: "/notices", label: t("সব নোটিস") }}>
          <NoticeList notices={notices} limit={3} />
        </SectionCard>
      </div>
    </div>
  );
}
