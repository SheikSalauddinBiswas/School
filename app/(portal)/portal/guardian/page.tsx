import Link from "next/link";
import { redirect } from "next/navigation";
import {
  FeePayForm, LeaveForm, PaidReceiptButton, PasswordForm,
} from "@/components/forms-portal";
import { Donut, EmptyState, PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, getSettings, studentBundle } from "@/lib/data";
import { bnDate, monthName, taka } from "@/lib/format";
import { getStore } from "@/lib/store";
import {
  LeaveList, NoProfile, NoticeList, NotificationList, SectionCard,
  isLateSubmission, requireRole, subjectName,
} from "../_shared";

export default async function GuardianDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/guardian");
  requireRole(session, "GUARDIAN");
  const store = await getStore();
  const guardian = await store.getGuardianByUserId(session.id);
  if (!guardian) return <NoProfile what="অভিভাবক" />;

  const student = await store.getStudent(guardian.studentId);
  if (!student) {
    return (
      <EmptyState
        title="সন্তানের প্রোফাইল পাওয়া যায়নি"
        sub="আপনার অ্যাকাউন্টের সঙ্গে যুক্ত শিক্ষার্থীর তথ্য পাওয়া যাচ্ছে না। প্রতিষ্ঠানের অফিসে যোগাযোগ করুন।"
        href="/contact"
        cta="যোগাযোগ করুন"
      />
    );
  }

  const [bundle, settings, childUser, notices, notifications, allLeave] =
    await Promise.all([
      studentBundle(student),
      getSettings(),
      store.findUserById(student.userId),
      store.listNotices(),
      store.listNotifications(session.id),
      store.listLeave(),
    ]);
  const childLeave = allLeave.filter((l) => l.userId === student.userId);
  const ownLeave = allLeave.filter((l) => l.userId === session.id);
  const assignments = [...bundle.assignments].sort(
    (a, b) => a.dueAt.localeCompare(b.dueAt),
  );
  const submissionOf = (assignmentId: string) =>
    bundle.submissions.find((x) => x.assignmentId === assignmentId);
  const childName = childUser?.name ?? "আপনার সন্তান";
  const latest = bundle.byExam[bundle.byExam.length - 1];
  const invoices = [...bundle.invoices].sort(
    (a, b) => b.year - a.year || b.month - a.month,
  );

  return (
    <div>
      <PageHead
        title={`আসসালামু আলাইকুম, ${session.name}`}
        sub={`${childName}-এর অভিভাবক (${guardian.relation}) · ${classLabel(bundle.classes, student.classId)} · রোল ${student.rollNo} · ${student.studentCode}`}
      />

      {bundle.due.length > 0 ? (
        <div className="card p-5 mb-6 view-in" style={{ borderColor: "rgba(244,63,94,.45)" }}
          role="alert">
          <div className="font-bold text-lg" style={{ color: "#e11d48" }}>
            ⚠ {childName}-এর বকেয়া ফি: {taka(bundle.dueTotal)}
          </div>
          <p className="muted text-sm mt-1">
            নিচের “ফি পরিশোধ” অংশ থেকে এখনই পরিশোধ করতে পারবেন।
          </p>
        </div>
      ) : (
        <div className="card p-5 mb-6 view-in">
          <span className="font-bold" style={{ color: "#059669" }}>
            ✓ {childName}-এর সব ফি পরিশোধিত — কোনো বকেয়া নেই।
          </span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="সন্তান" value={childName}
          hint={`${classLabel(bundle.classes, student.classId)} · রোল ${student.rollNo}`} />
        <StatCard label="উপস্থিতির হার" value={`${bundle.attendancePct}%`}
          hint={`${bundle.attendance.length} দিনের রেকর্ড`} />
        <StatCard label="সর্বশেষ GPA" value={latest ? latest.gpa.toFixed(2) : "—"}
          hint={latest ? latest.exam.name : "এখনো রেজাল্ট প্রকাশিত হয়নি"} />
        <StatCard label="বকেয়া ফি" value={taka(bundle.dueTotal)}
          hint={bundle.due.length ? `${bundle.due.length}টি ইনভয়েস বাকি` : "সব পরিশোধিত"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <SectionCard title={`${childName}-এর উপস্থিতি`}>
          <Donut pct={bundle.attendancePct} label="উপস্থিতির হার" />
          <p className="muted text-sm mt-3">
            উপস্থিত {bundle.attendance.filter((a) => a.status === "PRESENT").length} দিন ·
            দেরি {bundle.attendance.filter((a) => a.status === "LATE").length} দিন ·
            অনুপস্থিত {bundle.attendance.filter((a) => a.status === "ABSENT").length} দিন
          </p>
        </SectionCard>

        <SectionCard title="সর্বশেষ রেজাল্ট">
          {latest ? (
            <>
              <p className="muted text-sm mb-3">
                {latest.exam.name} — GPA{" "}
                <strong>{latest.gpa.toFixed(2)}</strong>
              </p>
              <div className="table-wrap">
                <table className="data" style={{ minWidth: 320 }}>
                  <thead>
                    <tr><th>বিষয়</th><th>নম্বর</th><th>গ্রেড</th></tr>
                  </thead>
                  <tbody>
                    {latest.rows.map((r) => (
                      <tr key={r.id}>
                        <td>{subjectName(bundle.subjects, r.subjectId)}</td>
                        <td>{r.marks}</td>
                        <td><span className="badge badge-blue">{r.grade}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {bundle.byExam.length > 1 ? (
                <p className="muted text-sm mt-3">
                  আগের পরীক্ষা:{" "}
                  {bundle.byExam.slice(0, -1)
                    .map((x) => `${x.exam.name} GPA ${x.gpa.toFixed(2)}`)
                    .join(" · ")}
                </p>
              ) : null}
            </>
          ) : (
            <p className="muted">
              এখনো কোনো রেজাল্ট প্রকাশিত হয়নি। প্রকাশিত হলে এখানেই দেখতে পাবেন।
            </p>
          )}
          <Link href="/notices" className="btn btn-sm mt-4" style={{ minHeight: 44 }}>
            রেজাল্টের নোটিস দেখুন
          </Link>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={`${childName}-এর ফি পরিশোধ`}>
          {invoices.length === 0 ? (
            <p className="muted">এখনো কোনো ইনভয়েস তৈরি হয়নি।</p>
          ) : (
            <div className="space-y-4">
              {invoices.map((inv) => {
                const payable = inv.amount - inv.discount;
                const isDue = inv.status !== "PAID" && inv.status !== "WAIVED";
                return (
                  <div key={inv.id} className="rounded-2xl p-4"
                    style={{ background: "var(--chip)" }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">
                        {monthName(inv.month)} {inv.year} — {taka(payable)}
                      </span>
                      {statusBadge(inv.status)}
                      <span className="muted text-sm">
                        শেষ তারিখ {bnDate(inv.dueDate)}
                        {inv.status === "PAID" && inv.trxId ? ` · TrxID ${inv.trxId}` : ""}
                      </span>
                    </div>
                    {isDue ? (
                      <FeePayForm
                        invoice={inv}
                        studentName={childName}
                        schoolName={settings.schoolName}
                      />
                    ) : inv.status === "PAID" ? (
                      <PaidReceiptButton
                        invoice={inv}
                        studentName={childName}
                        schoolName={settings.schoolName}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={`${childName}-এর অ্যাসাইনমেন্ট`}>
          {assignments.length === 0 ? (
            <p className="muted">এখনো কোনো অ্যাসাইনমেন্ট দেওয়া হয়নি।</p>
          ) : (
            <ul className="space-y-3">
              {assignments.map((a) => {
                const sub = submissionOf(a.id);
                const overdue = !sub
                  && new Date(a.dueAt).getTime() < Date.now();
                return (
                  <li key={a.id} className="rounded-2xl p-4"
                    style={{ background: "var(--chip)" }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold break-words">{a.title}</span>
                      <span className="badge badge-blue">
                        {subjectName(bundle.subjects, a.subjectId)}
                      </span>
                      {sub ? (
                        <span className="badge badge-green">জমা দেওয়া হয়েছে</span>
                      ) : overdue ? (
                        <span className="badge badge-red">সময় পেরিয়ে গেছে</span>
                      ) : (
                        <span className="badge badge-amber">জমা বাকি</span>
                      )}
                      {isLateSubmission(sub, a.dueAt) ? (
                        <span className="badge badge-red">দেরিতে জমা</span>
                      ) : null}
                      {sub?.grade ? (
                        <span className="badge badge-green">গ্রেড {sub.grade}</span>
                      ) : null}
                    </div>
                    <div className="muted text-sm mt-1">
                      শেষ সময়: {new Date(a.dueAt).toLocaleString("bn-BD")}
                      {sub
                        ? ` · জমা: ${new Date(sub.submittedAt).toLocaleString("bn-BD")}`
                        : ""}
                    </div>
                    {sub?.feedback ? (
                      <p className="text-sm mt-2 break-words">
                        শিক্ষকের ফিডব্যাক: {sub.feedback}
                      </p>
                    ) : sub ? (
                      <p className="muted text-sm mt-2">
                        শিক্ষকের ফিডব্যাকের অপেক্ষায়।
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={`${childName}-এর লাইব্রেরির বই`}>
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
                      <td className="break-words">{loan.bookTitle}</td>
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

      <div className="grid gap-4 lg:grid-cols-2 items-start mt-6">
        <SectionCard title={`${childName}-এর ছুটির আবেদন`}>
          <LeaveList items={childLeave} />
        </SectionCard>
        <SectionCard title="আমার ছুটির আবেদন (অভিভাবক)">
          <LeaveForm />
          <div className="mt-5">
            <div className="font-bold mb-3">আমার আগের আবেদনসমূহ</div>
            <LeaveList items={ownLeave} />
          </div>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="আমার পাসওয়ার্ড বদলান">
          <PasswordForm />
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 items-start mt-6">
        <SectionCard title="সর্বশেষ নোটিস"
          action={{ href: "/notices", label: "সব নোটিস" }}>
          <NoticeList notices={notices} limit={3} />
        </SectionCard>
        <SectionCard title="আমার বার্তা">
          <NotificationList items={notifications} />
        </SectionCard>
      </div>
    </div>
  );
}
