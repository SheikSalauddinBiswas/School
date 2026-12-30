import { redirect } from "next/navigation";
import { AssignmentForm, FeedbackForm } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { locField, locName } from "@/lib/content-i18n";
import {
  NoProfile, SectionCard, dateTimeText, isLateSubmission, subjectName,
} from "../../_shared";

export default async function TeacherAssignmentsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/teacher/assignments");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const teacher = await store.getTeacherByUserId(session.id);
  if (!teacher) return <NoProfile what="শিক্ষক" />;

  const [classes, subjects, students, assignments, submissions] = await Promise.all([
    store.listClasses(),
    store.listSubjects(),
    store.listStudents(),
    store.listAssignments(),
    store.listSubmissions(),
  ]);
  const ownClasses = classes.filter((c) => teacher.classIds.includes(c.id));
  const ownSubjects = subjects.filter((s) => teacher.subjectIds.includes(s.id));
  // A newly created teacher may have no subject assigned yet; assignment
  // creation only checks class ownership, so offer all subjects then.
  const subjectOptions = ownSubjects.length > 0 ? ownSubjects : subjects;
  const myAssignments = assignments
    .filter((a) => a.teacherId === teacher.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const studentName = new Map<string, string>();
  await Promise.all(students.map(async (s) => {
    const u = await store.findUserById(s.userId);
    studentName.set(s.id, u ? locName(locale, u) : s.studentCode);
  }));
  const studentMeta = new Map(students.map((s) => [s.id, s]));

  const myIds = new Set(myAssignments.map((a) => a.id));
  const mySubmissions = submissions.filter((s) => myIds.has(s.assignmentId));
  const pending = mySubmissions.filter((s) => !s.feedback).length;

  return (
    <div>
      <PageHead
        title={t("অ্যাসাইনমেন্ট")}
        sub={t("নতুন কাজ প্রকাশ করুন এবং শিক্ষার্থীদের জমায় ফিডব্যাক ও গ্রেড দিন।")}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
        <StatCard label={t("আমার অ্যাসাইনমেন্ট")} value={num(myAssignments.length, locale)} />
        <StatCard label={t("মোট জমা")} value={num(mySubmissions.length, locale)} />
        <StatCard label={t("ফিডব্যাক বাকি")} value={num(pending, locale)}
          hint={pending
            ? t("শিক্ষার্থীরা অপেক্ষা করছে")
            : t("সব ফিডব্যাক দেওয়া হয়েছে")} />
      </div>

      {ownClasses.length === 0 ? (
        <EmptyState
          title={t("আপনার নামে কোনো শ্রেণি বরাদ্দ নেই")}
          sub={t("শ্রেণি বরাদ্দ পেলে এখান থেকে অ্যাসাইনমেন্ট প্রকাশ করতে পারবেন। অ্যাডমিনের সঙ্গে যোগাযোগ করুন।")}
          href="/portal/teacher"
          cta={t("ড্যাশবোর্ডে ফিরুন")}
        />
      ) : (
        <SectionCard title={t("নতুন অ্যাসাইনমেন্ট প্রকাশ করুন")}>
          <AssignmentForm
            classes={ownClasses.map((c) => ({ id: c.id, label: classLabel(classes, c.id, locale) }))}
            subjects={subjectOptions.map((s) => ({ id: s.id, label: `${locField(locale, s, "name")} (${s.code})` }))}
          />
        </SectionCard>
      )}

      <div className="space-y-4 mt-6">
        {myAssignments.length === 0 ? (
          <EmptyState
            title={t("এখনো কোনো অ্যাসাইনমেন্ট প্রকাশ করেননি")}
            sub={t("উপরের ফর্ম থেকে প্রথম অ্যাসাইনমেন্টটি প্রকাশ করুন।")}
          />
        ) : (
          myAssignments.map((a) => {
            const subs = mySubmissions
              .filter((s) => s.assignmentId === a.id)
              .sort((x, y) => y.submittedAt.localeCompare(x.submittedAt));
            const classTotal = students.filter((s) => s.classId === a.classId).length;
            return (
              <SectionCard key={a.id} title={locField(locale, a, "title")}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-blue">{subjectName(subjects, a.subjectId, locale)}</span>
                  <span className="badge badge-blue">{classLabel(classes, a.classId, locale)}</span>
                  <span className="muted text-sm">
                    {t("শেষ সময়: {date}", { date: dateTimeText(a.dueAt, locale) })}
                    {t(" · জমা {done}/{total} জন", {
                      done: num(subs.length, locale),
                      total: num(classTotal, locale),
                    })}
                  </span>
                </div>
                <p className="mt-3 break-words">{locField(locale, a, "description")}</p>
                {a.materialName ? (
                  <p className="muted text-sm mt-1">{t("সংযুক্ত উপকরণ: {file}", { file: a.materialName })}</p>
                ) : null}

                {subs.length === 0 ? (
                  <p className="muted mt-4">{t("এখনো কেউ জমা দেয়নি।")}</p>
                ) : (
                  <ul className="space-y-3 mt-4">
                    {subs.map((sub) => {
                      const meta = studentMeta.get(sub.studentId);
                      return (
                        <li key={sub.id} className="rounded-2xl p-4"
                          style={{ background: "var(--chip)" }}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold">
                              {studentName.get(sub.studentId) ?? t("শিক্ষার্থী")}
                            </span>
                            {meta ? (
                              <span className="muted text-sm">
                                {t("রোল {roll} · {code}", {
                                  roll: num(meta.rollNo, locale),
                                  code: meta.studentCode,
                                })}
                              </span>
                            ) : null}
                            {sub.feedback ? (
                              <span className="badge badge-green">
                                {t("ফিডব্যাক দেওয়া হয়েছে")}{sub.grade ? ` · ${sub.grade}` : ""}
                              </span>
                            ) : (
                              <span className="badge badge-amber">{t("ফিডব্যাক বাকি")}</span>
                            )}
                            {isLateSubmission(sub, a.dueAt) ? (
                              <span className="badge badge-red">{t("দেরিতে জমা")}</span>
                            ) : null}
                          </div>
                          <p className="text-sm mt-2 break-words whitespace-pre-wrap">
                            {locField(locale, sub, "content")}
                          </p>
                          <div className="muted text-sm mt-1">
                            {t("জমা: {date}", { date: dateTimeText(sub.submittedAt, locale) })}
                          </div>
                          <FeedbackForm
                            submissionId={sub.id}
                            initialFeedback={sub.feedback} initialFeedbackEn={sub.feedbackEn}
                            initialGrade={sub.grade}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </SectionCard>
            );
          })
        )}
      </div>
    </div>
  );
}
