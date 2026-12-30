import { redirect } from "next/navigation";
import { AttendanceForm } from "@/components/forms-portal";
import { EmptyState, PageHead } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, todayISO } from "@/lib/data";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard } from "../../_shared";
import { locName } from "@/lib/content-i18n";

export default async function TeacherAttendancePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/teacher/attendance");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const teacher = await store.getTeacherByUserId(session.id);
  if (!teacher) return <NoProfile what="শিক্ষক" />;

  const [classes, students] = await Promise.all([
    store.listClasses(),
    store.listStudents(),
  ]);
  const ownClasses = classes.filter((c) => teacher.classIds.includes(c.id));

  if (ownClasses.length === 0) {
    return (
      <div>
        <PageHead title={t("উপস্থিতি")} />
        <EmptyState
          title={t("আপনার নামে কোনো শ্রেণি বরাদ্দ নেই")}
          sub={t("শ্রেণি বরাদ্দ পেলে এখান থেকে প্রতিদিনের উপস্থিতি নিতে পারবেন। অ্যাডমিনের সঙ্গে যোগাযোগ করুন।")}
          href="/portal/teacher"
          cta={t("ড্যাশবোর্ডে ফিরুন")}
        />
      </div>
    );
  }

  const nameOf = new Map<string, string>();
  await Promise.all(students.map(async (s) => {
    const u = await store.findUserById(s.userId);
    nameOf.set(s.id, u ? locName(locale, u) : s.studentCode);
  }));

  const studentsByClass: Record<string, { id: string; name: string; rollNo: number; studentCode: string }[]> = {};
  for (const c of ownClasses) {
    studentsByClass[c.id] = students
      .filter((s) => s.classId === c.id)
      .sort((a, b) => a.rollNo - b.rollNo)
      .map((s) => ({
        id: s.id, name: nameOf.get(s.id) ?? s.studentCode,
        rollNo: s.rollNo, studentCode: s.studentCode,
      }));
  }

  const today = todayISO();
  const initialRows = await store.listAttendanceByClassDate(ownClasses[0].id, today);

  return (
    <div>
      <PageHead
        title={t("উপস্থিতি নিন")}
        sub={t("শ্রেণি ও তারিখ বেছে প্রতিটি শিক্ষার্থীর অবস্থা চিহ্নিত করে সংরক্ষণ করুন। অনুপস্থিত শিক্ষার্থীর অভিভাবক বার্তা পাবেন।")}
      />
      <SectionCard title={t("দৈনিক উপস্থিতি")}>
        <AttendanceForm
          classes={ownClasses.map((c) => ({ id: c.id, label: classLabel(classes, c.id, locale) }))}
          studentsByClass={studentsByClass}
          initialClassId={ownClasses[0].id}
          initialDate={today}
          initialRows={initialRows.map((r) => ({ studentId: r.studentId, status: r.status }))}
        />
      </SectionCard>
    </div>
  );
}
