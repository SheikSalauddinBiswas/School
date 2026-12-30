import { redirect } from "next/navigation";
import { MarksForm } from "@/components/forms-portal";
import { EmptyState, PageHead } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard, yearText } from "../../_shared";
import { locField, locName } from "@/lib/content-i18n";

export default async function TeacherMarksPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/teacher/marks");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const teacher = await store.getTeacherByUserId(session.id);
  if (!teacher) return <NoProfile what="শিক্ষক" />;

  const [classes, subjects, exams, students] = await Promise.all([
    store.listClasses(),
    store.listSubjects(),
    store.listExams(),
    store.listStudents(),
  ]);
  const ownClasses = classes.filter((c) => teacher.classIds.includes(c.id));
  const ownSubjects = subjects.filter((s) => teacher.subjectIds.includes(s.id));

  if (ownSubjects.length === 0 || ownClasses.length === 0 || exams.length === 0) {
    return (
      <div>
        <PageHead title={t("নম্বর দিন")} />
        <EmptyState
          title={t("নম্বর দেওয়ার সেটআপ সম্পূর্ণ নয়")}
          sub={
            exams.length === 0
              ? t("এখনো কোনো পরীক্ষা তৈরি হয়নি। পরীক্ষা তৈরি হলে এখানে নম্বর দিতে পারবেন।")
              : t("আপনার নামে বিষয় বা শ্রেণি বরাদ্দ নেই। অ্যাডমিনকে বরাদ্দ করতে বলুন — তারপর এখান থেকে নম্বর দিতে পারবেন।")
          }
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

  return (
    <div>
      <PageHead
        title={t("নম্বর দিন")}
        sub={t("পরীক্ষা, বিষয় ও শ্রেণি বেছে নম্বর বসান — গ্রেড ও GPA স্বয়ংক্রিয়ভাবে হিসাব হবে। CSV থেকেও একবারে নম্বর বসানো যায়।")}
      />
      <SectionCard title={t("নম্বর এন্ট্রি")}>
        <MarksForm
          exams={exams.map((e) => ({ id: e.id, label: `${locField(locale, e, "name")} (${yearText(e.year, locale)})` }))}
          subjects={ownSubjects.map((s) => ({ id: s.id, label: `${locField(locale, s, "name")} (${s.code})` }))}
          classes={ownClasses.map((c) => ({ id: c.id, label: classLabel(classes, c.id, locale) }))}
          studentsByClass={studentsByClass}
        />
      </SectionCard>
    </div>
  );
}
