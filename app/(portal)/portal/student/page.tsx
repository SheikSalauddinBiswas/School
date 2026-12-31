import Link from "next/link";
import { redirect } from "next/navigation";
import { Donut, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, studentDashboardBundle } from "@/lib/data";
import { monthName, num, taka } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { listCachedNotices } from "@/lib/public-data";
import { NoProfile, NoticeList, NotificationList, RoutineTable, SectionCard, gpaText, requireRole, subjectsForLevel, yearText } from "../_shared";
import { loc, locField } from "@/lib/content-i18n";

export default async function StudentDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student");
  requireRole(session, "STUDENT");
  const locale = await getLocale();
  const t = translator(locale);
  // One store query for the student's rows (see studentDashboardBundle),
  // in parallel with cached notices — no sequential student-then-bundle.
  const [bundle, notices] = await Promise.all([
    studentDashboardBundle(session.id),
    // Notices are a side section: never let a cold-cache failure
    // take down the whole dashboard.
    listCachedNotices().catch((e) => {
      console.error("[portal] cached notices failed, rendering without them", e);
      return [];
    }),
  ]);
  if (!bundle) return <NoProfile what="শিক্ষার্থী" />;
  const { student } = bundle;
  const latestGpa = bundle.byExam[bundle.byExam.length - 1];
  const pendingAssignments = bundle.assignments.filter(
    (a) => !bundle.submissions.some((s) => s.assignmentId === a.id),
  ).length;

  return (
    <div>
      <PageHead
        title={t("আসসালামু আলাইকুম, {name}", { name: loc(locale, session.name, session.nameEn) })}
        sub={t("{class} · রোল {roll} · {code}", {
          class: classLabel(bundle.classes, student.classId, locale),
          roll: num(student.rollNo, locale), code: student.studentCode,
        })}
      />

      {bundle.due.length > 0 ? (
        <div
          className="card p-5 mb-6 view-in"
          style={{ borderColor: "rgba(244,63,94,.45)" }}
          role="alert"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-bold text-lg" style={{ color: "#e11d48" }}>
                {t("⚠ বকেয়া ফি: {amount}", { amount: taka(bundle.dueTotal, locale) })}
              </div>
              <p className="muted text-sm mt-1">
                {bundle.due.map((i) => `${monthName(i.month, locale)} ${yearText(i.year, locale)}`).join(", ")}
                {" "}{t("— মেয়াদ শেষ হওয়ার আগেই পরিশোধ করুন।")}
              </p>
            </div>
            <Link href="/portal/student/fees" className="btn btn-primary">
              {t("এখনই পরিশোধ করুন")}
            </Link>
          </div>
        </div>
      ) : (
        <div className="card p-5 mb-6 view-in">
          <span className="font-bold" style={{ color: "#059669" }}>
            {t("✓ সব ফি পরিশোধিত — কোনো বকেয়া নেই।")}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label={t("উপস্থিতির হার")} value={`${num(bundle.attendancePct, locale)}%`}
          hint={t("{n} দিনের রেকর্ড", { n: num(bundle.attendance.length, locale) })} />
        <StatCard label={t("সর্বশেষ GPA")}
          value={latestGpa ? gpaText(latestGpa.gpa, locale) : "—"}
          hint={latestGpa ? locField(locale, latestGpa.exam, "name") : t("এখনো রেজাল্ট প্রকাশিত হয়নি")} />
        <StatCard label={t("বকেয়া ফি")} value={taka(bundle.dueTotal, locale)}
          hint={bundle.due.length
            ? t("{n}টি ইনভয়েস বাকি", { n: num(bundle.due.length, locale) })
            : t("সব পরিশোধিত")} />
        <StatCard label={t("বাকি অ্যাসাইনমেন্ট")} value={num(pendingAssignments, locale)}
          hint={pendingAssignments ? t("জমা দেওয়ার অপেক্ষায়") : t("সব জমা দেওয়া হয়েছে")} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title={t("আমার উপস্থিতি")}>
          <Donut pct={bundle.attendancePct} label={t("উপস্থিতির হার")} locale={locale} />
          <p className="muted text-sm mt-3">
            {t("উপস্থিত {present} দিন · দেরি {late} দিন · অনুপস্থিত {absent} দিন", {
              present: num(bundle.attendance.filter((a) => a.status === "PRESENT").length, locale),
              late: num(bundle.attendance.filter((a) => a.status === "LATE").length, locale),
              absent: num(bundle.attendance.filter((a) => a.status === "ABSENT").length, locale),
            })}
          </p>
        </SectionCard>

        <SectionCard title={t("আজকের ক্লাস রুটিন")}>
          <RoutineTable
            subjects={subjectsForLevel(bundle.subjects, bundle.classRoom?.level)}
          />
        </SectionCard>

        <SectionCard title={t("সর্বশেষ নোটিস")}
          action={{ href: "/notices", label: t("সব নোটিস") }}>
          <NoticeList notices={notices} limit={3} />
        </SectionCard>

        <SectionCard title={t("আমার বার্তা")}>
          <NotificationList items={bundle.notifications} />
        </SectionCard>
      </div>
    </div>
  );
}
