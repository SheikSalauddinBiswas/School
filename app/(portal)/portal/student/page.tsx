import Link from "next/link";
import { redirect } from "next/navigation";
import { Donut, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, studentBundle } from "@/lib/data";
import { monthName, taka } from "@/lib/format";
import { getStore } from "@/lib/store";
import { NoProfile, NoticeList, NotificationList, RoutineTable, SectionCard, requireRole, subjectsForLevel } from "../_shared";

export default async function StudentDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student");
  requireRole(session, "STUDENT");
  const store = await getStore();
  const student = await store.getStudentByUserId(session.id);
  if (!student) return <NoProfile what="শিক্ষার্থী" />;

  const [bundle, notices] = await Promise.all([
    studentBundle(student),
    store.listNotices(),
  ]);
  const latestGpa = bundle.byExam[bundle.byExam.length - 1];
  const pendingAssignments = bundle.assignments.filter(
    (a) => !bundle.submissions.some((s) => s.assignmentId === a.id),
  ).length;

  return (
    <div>
      <PageHead
        title={`আসসালামু আলাইকুম, ${session.name}`}
        sub={`${classLabel(bundle.classes, student.classId)} · রোল ${student.rollNo} · ${student.studentCode}`}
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
                ⚠ বকেয়া ফি: {taka(bundle.dueTotal)}
              </div>
              <p className="muted text-sm mt-1">
                {bundle.due.map((i) => `${monthName(i.month)} ${i.year}`).join(", ")}
                {" "}— মেয়াদ শেষ হওয়ার আগেই পরিশোধ করুন।
              </p>
            </div>
            <Link href="/portal/student/fees" className="btn btn-primary">
              এখনই পরিশোধ করুন
            </Link>
          </div>
        </div>
      ) : (
        <div className="card p-5 mb-6 view-in">
          <span className="font-bold" style={{ color: "#059669" }}>
            ✓ সব ফি পরিশোধিত — কোনো বকেয়া নেই।
          </span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="উপস্থিতির হার" value={`${bundle.attendancePct}%`}
          hint={`${bundle.attendance.length} দিনের রেকর্ড`} />
        <StatCard label="সর্বশেষ GPA"
          value={latestGpa ? latestGpa.gpa.toFixed(2) : "—"}
          hint={latestGpa ? latestGpa.exam.name : "এখনো রেজাল্ট প্রকাশিত হয়নি"} />
        <StatCard label="বকেয়া ফি" value={taka(bundle.dueTotal)}
          hint={bundle.due.length ? `${bundle.due.length}টি ইনভয়েস বাকি` : "সব পরিশোধিত"} />
        <StatCard label="বাকি অ্যাসাইনমেন্ট" value={String(pendingAssignments)}
          hint={pendingAssignments ? "জমা দেওয়ার অপেক্ষায়" : "সব জমা দেওয়া হয়েছে"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="আমার উপস্থিতি">
          <Donut pct={bundle.attendancePct} label="উপস্থিতির হার" />
          <p className="muted text-sm mt-3">
            উপস্থিত {bundle.attendance.filter((a) => a.status === "PRESENT").length} দিন ·
            দেরি {bundle.attendance.filter((a) => a.status === "LATE").length} দিন ·
            অনুপস্থিত {bundle.attendance.filter((a) => a.status === "ABSENT").length} দিন
          </p>
        </SectionCard>

        <SectionCard title="আজকের ক্লাস রুটিন">
          <RoutineTable
            subjects={subjectsForLevel(bundle.subjects, bundle.classRoom?.level)}
          />
        </SectionCard>

        <SectionCard title="সর্বশেষ নোটিস"
          action={{ href: "/notices", label: "সব নোটিস" }}>
          <NoticeList notices={notices} limit={3} />
        </SectionCard>

        <SectionCard title="আমার বার্তা">
          <NotificationList items={bundle.notifications} />
        </SectionCard>
      </div>
    </div>
  );
}
