import Link from "next/link";
import { redirect } from "next/navigation";
import {
  FeePayForm, LeaveForm, PaidReceiptButton, PasswordForm,
} from "@/components/forms-portal";
import { Donut, EmptyState, PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, getSettings, studentBundle } from "@/lib/data";
import { bnDate, monthName, num, taka } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { loc, locField, locName } from "@/lib/content-i18n";
import {
  LeaveList, NoProfile, NoticeList, NotificationList, SectionCard,
  dateTimeText, gpaText, isLateSubmission, requireRole, subjectName, yearText,
} from "../_shared";

export default async function GuardianDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/guardian");
  requireRole(session, "GUARDIAN");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const guardian = await store.getGuardianByUserId(session.id);
  if (!guardian) return <NoProfile what="অভিভাবক" />;

  const student = await store.getStudent(guardian.studentId);
  if (!student) {
    return (
      <EmptyState
        title={t("সন্তানের প্রোফাইল পাওয়া যায়নি")}
        sub={t("আপনার অ্যাকাউন্টের সঙ্গে যুক্ত শিক্ষার্থীর তথ্য পাওয়া যাচ্ছে না। প্রতিষ্ঠানের অফিসে যোগাযোগ করুন।")}
        href="/contact"
        cta={t("যোগাযোগ করুন")}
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
  const childName = childUser ? locName(locale, childUser) : t("আপনার সন্তান");
  const latest = bundle.byExam[bundle.byExam.length - 1];
  const invoices = [...bundle.invoices].sort(
    (a, b) => b.year - a.year || b.month - a.month,
  );

  return (
    <div>
      <PageHead
        title={t("আসসালামু আলাইকুম, {name}", { name: loc(locale, session.name, session.nameEn) })}
        sub={t("{child}-এর অভিভাবক ({relation}) · {class} · রোল {roll} · {code}", {
          child: childName, relation: locField(locale, guardian, "relation"),
          class: classLabel(bundle.classes, student.classId, locale),
          roll: num(student.rollNo, locale), code: student.studentCode,
        })}
      />

      {bundle.due.length > 0 ? (
        <div className="card p-5 mb-6 view-in" style={{ borderColor: "rgba(244,63,94,.45)" }}
          role="alert">
          <div className="font-bold text-lg" style={{ color: "#e11d48" }}>
            {t("⚠ {child}-এর বকেয়া ফি: {amount}", {
              child: childName, amount: taka(bundle.dueTotal, locale),
            })}
          </div>
          <p className="muted text-sm mt-1">
            {t("নিচের “ফি পরিশোধ” অংশ থেকে এখনই পরিশোধ করতে পারবেন।")}
          </p>
        </div>
      ) : (
        <div className="card p-5 mb-6 view-in">
          <span className="font-bold" style={{ color: "#059669" }}>
            {t("✓ {child}-এর সব ফি পরিশোধিত — কোনো বকেয়া নেই।", { child: childName })}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label={t("সন্তান")} value={childName}
          hint={t("{class} · রোল {roll}", {
            class: classLabel(bundle.classes, student.classId, locale),
            roll: num(student.rollNo, locale),
          })} />
        <StatCard label={t("উপস্থিতির হার")} value={`${num(bundle.attendancePct, locale)}%`}
          hint={t("{n} দিনের রেকর্ড", { n: num(bundle.attendance.length, locale) })} />
        <StatCard label={t("সর্বশেষ GPA")}
          value={latest ? gpaText(latest.gpa, locale) : "—"}
          hint={latest ? locField(locale, latest.exam, "name") : t("এখনো রেজাল্ট প্রকাশিত হয়নি")} />
        <StatCard label={t("বকেয়া ফি")} value={taka(bundle.dueTotal, locale)}
          hint={bundle.due.length
            ? t("{n}টি ইনভয়েস বাকি", { n: num(bundle.due.length, locale) })
            : t("সব পরিশোধিত")} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
        <SectionCard title={t("{child}-এর উপস্থিতি", { child: childName })}>
          <Donut pct={bundle.attendancePct} label={t("উপস্থিতির হার")} locale={locale} />
          <p className="muted text-sm mt-3">
            {t("উপস্থিত {present} দিন · দেরি {late} দিন · অনুপস্থিত {absent} দিন", {
              present: num(bundle.attendance.filter((a) => a.status === "PRESENT").length, locale),
              late: num(bundle.attendance.filter((a) => a.status === "LATE").length, locale),
              absent: num(bundle.attendance.filter((a) => a.status === "ABSENT").length, locale),
            })}
          </p>
        </SectionCard>

        <SectionCard title={t("সর্বশেষ রেজাল্ট")}>
          {latest ? (
            <>
              <p className="muted text-sm mb-3">
                {locField(locale, latest.exam, "name")} — GPA{" "}
                <strong>{gpaText(latest.gpa, locale)}</strong>
              </p>
              <div className="table-wrap">
                <table className="data" style={{ minWidth: 320 }}>
                  <thead>
                    <tr><th>{t("বিষয়")}</th><th>{t("নম্বর")}</th><th>{t("গ্রেড")}</th></tr>
                  </thead>
                  <tbody>
                    {latest.rows.map((r) => (
                      <tr key={r.id}>
                        <td>{subjectName(bundle.subjects, r.subjectId, locale)}</td>
                        <td>{num(r.marks, locale)}</td>
                        <td><span className="badge badge-blue">{r.grade}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {bundle.byExam.length > 1 ? (
                <p className="muted text-sm mt-3">
                  {t("আগের পরীক্ষা:")}{" "}
                  {bundle.byExam.slice(0, -1)
                    .map((x) => `${locField(locale, x.exam, "name")} GPA ${gpaText(x.gpa, locale)}`)
                    .join(" · ")}
                </p>
              ) : null}
            </>
          ) : (
            <p className="muted">
              {t("এখনো কোনো রেজাল্ট প্রকাশিত হয়নি। প্রকাশিত হলে এখানেই দেখতে পাবেন।")}
            </p>
          )}
          <Link href="/notices" className="btn btn-sm mt-4" style={{ minHeight: 44 }}>
            {t("রেজাল্টের নোটিস দেখুন")}
          </Link>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("{child}-এর ফি পরিশোধ", { child: childName })}>
          {invoices.length === 0 ? (
            <p className="muted">{t("এখনো কোনো ইনভয়েস তৈরি হয়নি।")}</p>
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
                        {monthName(inv.month, locale)} {yearText(inv.year, locale)} — {taka(payable, locale)}
                      </span>
                      {statusBadge(inv.status, locale)}
                      <span className="muted text-sm">
                        {t("শেষ তারিখ {date}", { date: bnDate(inv.dueDate, locale) })}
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
        <SectionCard title={t("{child}-এর অ্যাসাইনমেন্ট", { child: childName })}>
          {assignments.length === 0 ? (
            <p className="muted">{t("এখনো কোনো অ্যাসাইনমেন্ট দেওয়া হয়নি।")}</p>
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
                      <span className="font-bold break-words">{locField(locale, a, "title")}</span>
                      <span className="badge badge-blue">
                        {subjectName(bundle.subjects, a.subjectId, locale)}
                      </span>
                      {sub ? (
                        <span className="badge badge-green">{t("জমা দেওয়া হয়েছে")}</span>
                      ) : overdue ? (
                        <span className="badge badge-red">{t("সময় পেরিয়ে গেছে")}</span>
                      ) : (
                        <span className="badge badge-amber">{t("জমা বাকি")}</span>
                      )}
                      {isLateSubmission(sub, a.dueAt) ? (
                        <span className="badge badge-red">{t("দেরিতে জমা")}</span>
                      ) : null}
                      {sub?.grade ? (
                        <span className="badge badge-green">{t("গ্রেড {grade}", { grade: sub.grade })}</span>
                      ) : null}
                    </div>
                    <div className="muted text-sm mt-1">
                      {t("শেষ সময়: {date}", { date: dateTimeText(a.dueAt, locale) })}
                      {sub
                        ? t(" · জমা: {date}", {
                          date: dateTimeText(sub.submittedAt, locale),
                        })
                        : ""}
                    </div>
                    {sub?.feedback ? (
                      <p className="text-sm mt-2 break-words">
                        {t("শিক্ষকের ফিডব্যাক: {feedback}", { feedback: locField(locale, sub, "feedback") })}
                      </p>
                    ) : sub ? (
                      <p className="muted text-sm mt-2">
                        {t("শিক্ষকের ফিডব্যাকের অপেক্ষায়।")}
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
        <SectionCard title={t("{child}-এর লাইব্রেরির বই", { child: childName })}>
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
                      <td className="break-words">{locField(locale, loan, "bookTitle")}</td>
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start mt-6">
        <SectionCard title={t("{child}-এর ছুটির আবেদন", { child: childName })}>
          <LeaveList items={childLeave} />
        </SectionCard>
        <SectionCard title={t("আমার ছুটির আবেদন (অভিভাবক)")}>
          <LeaveForm />
          <div className="mt-5">
            <div className="font-bold mb-3">{t("আমার আগের আবেদনসমূহ")}</div>
            <LeaveList items={ownLeave} />
          </div>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("আমার পাসওয়ার্ড বদলান")}>
          <PasswordForm />
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start mt-6">
        <SectionCard title={t("সর্বশেষ নোটিস")}
          action={{ href: "/notices", label: t("সব নোটিস") }}>
          <NoticeList notices={notices} limit={3} />
        </SectionCard>
        <SectionCard title={t("আমার বার্তা")}>
          <NotificationList items={notifications} />
        </SectionCard>
      </div>
    </div>
  );
}
