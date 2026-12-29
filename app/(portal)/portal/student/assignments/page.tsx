import { redirect } from "next/navigation";
import { SubmissionForm } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { studentBundle } from "@/lib/data";
import { bnDate } from "@/lib/format";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard, isLateSubmission, subjectName } from "../../_shared";

export default async function StudentAssignmentsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student/assignments");
  const store = await getStore();
  const student = await store.getStudentByUserId(session.id);
  if (!student) return <NoProfile what="শিক্ষার্থী" />;

  const bundle = await studentBundle(student);
  const assignments = [...bundle.assignments].sort(
    (a, b) => a.dueAt.localeCompare(b.dueAt),
  );
  const submissionOf = (assignmentId: string) =>
    bundle.submissions.find((s) => s.assignmentId === assignmentId);
  const done = assignments.filter((a) => submissionOf(a.id)).length;

  return (
    <div>
      <PageHead
        title="অ্যাসাইনমেন্ট ও লাইব্রেরি"
        sub="শিক্ষকের দেওয়া কাজ এখান থেকে জমা দিন, ফিডব্যাকও এখানেই পাবেন।"
      />

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard label="মোট অ্যাসাইনমেন্ট" value={String(assignments.length)} />
        <StatCard label="জমা দেওয়া হয়েছে" value={String(done)} />
        <StatCard label="লাইব্রেরির বই" value={String(bundle.loans.filter((l) => !l.returnedAt).length)}
          hint="ফেরত দেওয়া বাকি" />
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          title="এখনো কোনো অ্যাসাইনমেন্ট দেওয়া হয়নি"
          sub="শিক্ষক নতুন কাজ দিলে এখানে দেখতে পাবেন।"
          href="/portal/student"
          cta="ড্যাশবোর্ডে ফিরুন"
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((a) => {
            const sub = submissionOf(a.id);
            const overdue = !sub && new Date(a.dueAt).getTime() < Date.now();
            return (
              <SectionCard key={a.id} title={a.title}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-blue">
                    {subjectName(bundle.subjects, a.subjectId)}
                  </span>
                  {sub ? (
                    <span className="badge badge-green">জমা দেওয়া হয়েছে</span>
                  ) : null}
                  {isLateSubmission(sub, a.dueAt) ? (
                    <span className="badge badge-red">দেরিতে জমা</span>
                  ) : null}
                  {!sub && overdue ? (
                    <span className="badge badge-red">সময় পেরিয়ে গেছে</span>
                  ) : (
                    <span className="badge badge-amber">জমা বাকি</span>
                  )}
                  <span className="muted text-sm">
                    শেষ সময়: {new Date(a.dueAt).toLocaleString("bn-BD")}
                  </span>
                </div>
                <p className="mt-3 break-words">{a.description}</p>
                {a.materialName ? (
                  <p className="muted text-sm mt-1">সংযুক্ত উপকরণ: {a.materialName}</p>
                ) : null}

                {sub?.feedback ? (
                  <div className="rounded-2xl p-4 mt-4"
                    style={{ background: "rgba(16,185,129,.12)" }}>
                    <div className="font-bold">
                      শিক্ষকের ফিডব্যাক
                      {sub.grade ? (
                        <span className="badge badge-green ml-2">গ্রেড {sub.grade}</span>
                      ) : null}
                    </div>
                    <p className="text-sm mt-1 break-words">{sub.feedback}</p>
                    <div className="muted text-sm mt-1">
                      জমা: {new Date(sub.submittedAt).toLocaleString("bn-BD")}
                    </div>
                  </div>
                ) : sub ? (
                  <p className="muted text-sm mt-3">
                    জমা হয়েছে {new Date(sub.submittedAt).toLocaleString("bn-BD")} — শিক্ষকের ফিডব্যাকের অপেক্ষায়।
                  </p>
                ) : null}

                <SubmissionForm assignmentId={a.id} existingContent={sub?.content} />
              </SectionCard>
            );
          })}
        </div>
      )}

      <div className="mt-6">
        <SectionCard title="লাইব্রেরি থেকে নেওয়া বই">
          {bundle.loans.length === 0 ? (
            <p className="muted">লাইব্রেরি থেকে এখনো কোনো বই নেওয়া হয়নি।</p>
          ) : (
            <div className="table-wrap">
              <table className="data" style={{ minWidth: 420 }}>
                <thead>
                  <tr><th>বই</th><th>নেওয়ার তারিখ</th><th>ফেরতের তারিখ</th><th>অবস্থা</th></tr>
                </thead>
                <tbody>
                  {bundle.loans.map((loan) => (
                    <tr key={loan.id}>
                      <td>{loan.bookTitle}</td>
                      <td>{bnDate(loan.borrowedAt)}</td>
                      <td>{bnDate(loan.dueAt)}</td>
                      <td>
                        {loan.returnedAt ? (
                          <span className="badge badge-green">
                            ফেরত {bnDate(loan.returnedAt)}
                          </span>
                        ) : new Date(loan.dueAt).getTime() < Date.now() ? (
                          <span className="badge badge-red">মেয়াদ পেরিয়েছে</span>
                        ) : (
                          <span className="badge badge-amber">কাছে আছে</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
