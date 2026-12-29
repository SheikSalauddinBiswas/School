import { redirect } from "next/navigation";
import { AssignmentForm, FeedbackForm } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard, isLateSubmission, subjectName } from "../../_shared";

export default async function TeacherAssignmentsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/teacher/assignments");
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
    studentName.set(s.id, (await store.findUserById(s.userId))?.name ?? s.studentCode);
  }));
  const studentMeta = new Map(students.map((s) => [s.id, s]));

  const myIds = new Set(myAssignments.map((a) => a.id));
  const mySubmissions = submissions.filter((s) => myIds.has(s.assignmentId));
  const pending = mySubmissions.filter((s) => !s.feedback).length;

  return (
    <div>
      <PageHead
        title="অ্যাসাইনমেন্ট"
        sub="নতুন কাজ প্রকাশ করুন এবং শিক্ষার্থীদের জমায় ফিডব্যাক ও গ্রেড দিন।"
      />

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard label="আমার অ্যাসাইনমেন্ট" value={String(myAssignments.length)} />
        <StatCard label="মোট জমা" value={String(mySubmissions.length)} />
        <StatCard label="ফিডব্যাক বাকি" value={String(pending)}
          hint={pending ? "শিক্ষার্থীরা অপেক্ষা করছে" : "সব ফিডব্যাক দেওয়া হয়েছে"} />
      </div>

      {ownClasses.length === 0 ? (
        <EmptyState
          title="আপনার নামে কোনো শ্রেণি বরাদ্দ নেই"
          sub="শ্রেণি বরাদ্দ পেলে এখান থেকে অ্যাসাইনমেন্ট প্রকাশ করতে পারবেন। অ্যাডমিনের সঙ্গে যোগাযোগ করুন।"
          href="/portal/teacher"
          cta="ড্যাশবোর্ডে ফিরুন"
        />
      ) : (
        <SectionCard title="নতুন অ্যাসাইনমেন্ট প্রকাশ করুন">
          <AssignmentForm
            classes={ownClasses.map((c) => ({ id: c.id, label: classLabel(classes, c.id) }))}
            subjects={subjectOptions.map((s) => ({ id: s.id, label: `${s.name} (${s.code})` }))}
          />
        </SectionCard>
      )}

      <div className="space-y-4 mt-6">
        {myAssignments.length === 0 ? (
          <EmptyState
            title="এখনো কোনো অ্যাসাইনমেন্ট প্রকাশ করেননি"
            sub="উপরের ফর্ম থেকে প্রথম অ্যাসাইনমেন্টটি প্রকাশ করুন।"
          />
        ) : (
          myAssignments.map((a) => {
            const subs = mySubmissions
              .filter((s) => s.assignmentId === a.id)
              .sort((x, y) => y.submittedAt.localeCompare(x.submittedAt));
            const classTotal = students.filter((s) => s.classId === a.classId).length;
            return (
              <SectionCard key={a.id} title={a.title}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-blue">{subjectName(subjects, a.subjectId)}</span>
                  <span className="badge badge-blue">{classLabel(classes, a.classId)}</span>
                  <span className="muted text-sm">
                    শেষ সময়: {new Date(a.dueAt).toLocaleString("bn-BD")}
                    {" · "}জমা {subs.length}/{classTotal} জন
                  </span>
                </div>
                <p className="mt-3 break-words">{a.description}</p>
                {a.materialName ? (
                  <p className="muted text-sm mt-1">সংযুক্ত উপকরণ: {a.materialName}</p>
                ) : null}

                {subs.length === 0 ? (
                  <p className="muted mt-4">এখনো কেউ জমা দেয়নি।</p>
                ) : (
                  <ul className="space-y-3 mt-4">
                    {subs.map((sub) => {
                      const meta = studentMeta.get(sub.studentId);
                      return (
                        <li key={sub.id} className="rounded-2xl p-4"
                          style={{ background: "var(--chip)" }}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold">
                              {studentName.get(sub.studentId) ?? "শিক্ষার্থী"}
                            </span>
                            {meta ? (
                              <span className="muted text-sm">
                                রোল {meta.rollNo} · {meta.studentCode}
                              </span>
                            ) : null}
                            {sub.feedback ? (
                              <span className="badge badge-green">
                                ফিডব্যাক দেওয়া হয়েছে{sub.grade ? ` · ${sub.grade}` : ""}
                              </span>
                            ) : (
                              <span className="badge badge-amber">ফিডব্যাক বাকি</span>
                            )}
                            {isLateSubmission(sub, a.dueAt) ? (
                              <span className="badge badge-red">দেরিতে জমা</span>
                            ) : null}
                          </div>
                          <p className="text-sm mt-2 break-words whitespace-pre-wrap">
                            {sub.content}
                          </p>
                          <div className="muted text-sm mt-1">
                            জমা: {new Date(sub.submittedAt).toLocaleString("bn-BD")}
                          </div>
                          <FeedbackForm
                            submissionId={sub.id}
                            initialFeedback={sub.feedback}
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
