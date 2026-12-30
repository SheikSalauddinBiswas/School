import { redirect } from "next/navigation";
import { SubmissionForm } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { studentBundle } from "@/lib/data";
import { bnDate, num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard, dateTimeText, isLateSubmission, subjectName } from "../../_shared";
import { locField } from "@/lib/content-i18n";

export default async function StudentAssignmentsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student/assignments");
  const locale = await getLocale();
  const t = translator(locale);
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
        title={t("অ্যাসাইনমেন্ট ও লাইব্রেরি")}
        sub={t("শিক্ষকের দেওয়া কাজ এখান থেকে জমা দিন, ফিডব্যাকও এখানেই পাবেন।")}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
        <StatCard label={t("মোট অ্যাসাইনমেন্ট")} value={num(assignments.length, locale)} />
        <StatCard label={t("জমা দেওয়া হয়েছে")} value={num(done, locale)} />
        <StatCard label={t("লাইব্রেরির বই")}
          value={num(bundle.loans.filter((l) => !l.returnedAt).length, locale)}
          hint={t("ফেরত দেওয়া বাকি")} />
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          title={t("এখনো কোনো অ্যাসাইনমেন্ট দেওয়া হয়নি")}
          sub={t("শিক্ষক নতুন কাজ দিলে এখানে দেখতে পাবেন।")}
          href="/portal/student"
          cta={t("ড্যাশবোর্ডে ফিরুন")}
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((a) => {
            const sub = submissionOf(a.id);
            const overdue = !sub && new Date(a.dueAt).getTime() < Date.now();
            return (
              <SectionCard key={a.id} title={locField(locale, a, "title")}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-blue">
                    {subjectName(bundle.subjects, a.subjectId, locale)}
                  </span>
                  {sub ? (
                    <span className="badge badge-green">{t("জমা দেওয়া হয়েছে")}</span>
                  ) : null}
                  {isLateSubmission(sub, a.dueAt) ? (
                    <span className="badge badge-red">{t("দেরিতে জমা")}</span>
                  ) : null}
                  {!sub && overdue ? (
                    <span className="badge badge-red">{t("সময় পেরিয়ে গেছে")}</span>
                  ) : (
                    <span className="badge badge-amber">{t("জমা বাকি")}</span>
                  )}
                  <span className="muted text-sm">
                    {t("শেষ সময়: {date}", { date: dateTimeText(a.dueAt, locale) })}
                  </span>
                </div>
                <p className="mt-3 break-words">{locField(locale, a, "description")}</p>
                {a.materialName ? (
                  <p className="muted text-sm mt-1">{t("সংযুক্ত উপকরণ: {file}", { file: a.materialName })}</p>
                ) : null}

                {sub?.feedback ? (
                  <div className="rounded-2xl p-4 mt-4"
                    style={{ background: "rgba(16,185,129,.12)" }}>
                    <div className="font-bold">
                      {t("শিক্ষকের ফিডব্যাক")}
                      {sub.grade ? (
                        <span className="badge badge-green ml-2">
                          {t("গ্রেড {grade}", { grade: sub.grade })}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm mt-1 break-words">{locField(locale, sub, "feedback")}</p>
                    <div className="muted text-sm mt-1">
                      {t("জমা: {date}", { date: dateTimeText(sub.submittedAt, locale) })}
                    </div>
                  </div>
                ) : sub ? (
                  <p className="muted text-sm mt-3">
                    {t("জমা হয়েছে {date} — শিক্ষকের ফিডব্যাকের অপেক্ষায়।", {
                      date: dateTimeText(sub.submittedAt, locale),
                    })}
                  </p>
                ) : null}

                <SubmissionForm assignmentId={a.id} existingContent={sub?.content} />
              </SectionCard>
            );
          })}
        </div>
      )}

      <div className="mt-6">
        <SectionCard title={t("লাইব্রেরি থেকে নেওয়া বই")}>
          {bundle.loans.length === 0 ? (
            <p className="muted">{t("লাইব্রেরি থেকে এখনো কোনো বই নেওয়া হয়নি।")}</p>
          ) : (
            <div className="table-wrap">
              <table className="data" style={{ minWidth: 420 }}>
                <thead>
                  <tr><th>{t("বই")}</th><th>{t("নেওয়ার তারিখ")}</th><th>{t("ফেরতের তারিখ")}</th><th>{t("অবস্থা")}</th></tr>
                </thead>
                <tbody>
                  {bundle.loans.map((loan) => (
                    <tr key={loan.id}>
                      <td>{locField(locale, loan, "bookTitle")}</td>
                      <td>{bnDate(loan.borrowedAt, locale)}</td>
                      <td>{bnDate(loan.dueAt, locale)}</td>
                      <td>
                        {loan.returnedAt ? (
                          <span className="badge badge-green">
                            {t("ফেরত {date}", { date: bnDate(loan.returnedAt, locale) })}
                          </span>
                        ) : new Date(loan.dueAt).getTime() < Date.now() ? (
                          <span className="badge badge-red">{t("মেয়াদ পেরিয়েছে")}</span>
                        ) : (
                          <span className="badge badge-amber">{t("কাছে আছে")}</span>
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
