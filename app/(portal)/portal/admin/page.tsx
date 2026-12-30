import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, todayISO } from "@/lib/data";
import { bnDate, monthName, num, taka } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { attendancePct } from "@/lib/grades";
import { getStore } from "@/lib/store";
import { SectionCard, dateTimeText, requireRole, yearText } from "../_shared";
import { loc, locField } from "@/lib/content-i18n";
const auditActionLabel: Record<string, string> = {
  CREATE: "তৈরি", UPDATE: "হালনাগাদ", DELETE: "মুছে ফেলা", UPSERT: "সংরক্ষণ",
  APPROVE: "অনুমোদন", APPROVED: "অনুমোদিত", REJECTED: "প্রত্যাখ্যাত",
  SHORTLISTED: "শর্টলিস্ট", SUBMIT: "জমা", FEEDBACK: "মতামত", PAY: "পরিশোধ",
  GENERATE: "তৈরি করা", VERIFY_OFFLINE: "অফলাইন যাচাই", PROMOTE: "প্রমোশন",
  UPDATE_ASSIGNMENTS: "বরাদ্দ হালনাগাদ", RESET_PASSWORD: "পাসওয়ার্ড রিসেট",
  PASSWORD_CHANGE: "পাসওয়ার্ড বদল", PASSWORD_CHANGE_FAILURE: "পাসওয়ার্ড বদল ব্যর্থ",
  LOGIN_SUCCESS: "লগইন সফল", LOGIN_FAILURE: "লগইন ব্যর্থ",
  LOGIN_LOCKED: "লগইন লক", LOGIN_LOCKOUT: "লগইন লকআউট",
  MARK_READ: "পড়া হিসেবে চিহ্নিত", EXPORT: "এক্সপোর্ট", SEED: "ডেমো ডেটা",
};

const auditEntityLabel: Record<string, string> = {
  Notice: "নোটিস", Admission: "ভর্তি আবেদন", Message: "বার্তা",
  Attendance: "উপস্থিতি", Result: "রেজাল্ট", Submission: "জমা",
  Assignment: "অ্যাসাইনমেন্ট", LeaveRequest: "ছুটির আবেদন", User: "ব্যবহারকারী",
  Profile: "প্রোফাইল", ProfileChangeRequest: "প্রোফাইল বদলের অনুরোধ",
  FeeInvoice: "ফি ইনভয়েস", Student: "শিক্ষার্থী", ClassRoom: "শ্রেণি",
  Teacher: "শিক্ষক", GalleryItem: "গ্যালারির ছবি", Event: "ইভেন্ট",
  SiteSettings: "ওয়েবসাইট সেটিংস", Backup: "ব্যাকআপ", Subject: "বিষয়",
  Exam: "পরীক্ষা", System: "সিস্টেম",
};


export default async function AdminAnalyticsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin");
  requireRole(session, "ADMIN");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();

  const today = todayISO();
  const [students, teachers, classes, invoices, admissions, audit, todayRows] =
    await Promise.all([
      store.listStudents(),
      store.listTeachers(),
      store.listClasses(),
      store.listInvoices(),
      store.listAdmissions(),
      store.listAudit(),
      store.listAttendanceToday(today),
    ]);

  const paid = invoices.filter((i) => i.status === "PAID");
  const due = invoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED");
  const collected = paid.reduce((s, i) => s + i.amount - i.discount, 0);
  const dueTotal = due.reduce((s, i) => s + i.amount - i.discount, 0);
  const pendingAdmissions = admissions.filter((a) => a.status === "PENDING").length;
  const todayPct = todayRows.length ? attendancePct(todayRows) : null;

  const classCounts = classes.map((c) => ({
    label: classLabel(classes, c.id, locale),
    value: students.filter((s) => s.classId === c.id).length,
  }));

  // Collected fees are bucketed by the month they were actually paid
  // (paidAt), not the invoice month; invoice month is only a fallback.
  const feeByMonth = new Map<string, { label: string; value: number; sort: number }>();
  for (const inv of paid) {
    const paidDate = inv.paidAt ? new Date(inv.paidAt) : null;
    const month = paidDate && !Number.isNaN(paidDate.getTime())
      ? paidDate.getMonth() + 1 : inv.month;
    const year = paidDate && !Number.isNaN(paidDate.getTime())
      ? paidDate.getFullYear() : inv.year;
    const key = `${year}-${month}`;
    const entry = feeByMonth.get(key) ?? {
      label: `${monthName(month, locale)} ${yearText(year, locale)}`,
      value: 0,
      sort: year * 100 + month,
    };
    entry.value += inv.amount - inv.discount;
    feeByMonth.set(key, entry);
  }
  const monthlyFees = [...feeByMonth.values()]
    .sort((a, b) => a.sort - b.sort)
    .slice(-6)
    .map(({ label, value }) => ({ label, value }));

  const recentAudit = [...audit]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);

  return (
    <div>
      <PageHead
        title={t("অ্যানালিটিক্স")}
        sub={t("আসসালামু আলাইকুম, {name} — প্রতিষ্ঠানের আজকের ({date}) সারসংক্ষেপ।", { name: loc(locale, session.name, session.nameEn), date: bnDate(today, locale) })}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-6">
        <StatCard label={t("মোট শিক্ষার্থী")} value={num(students.length, locale)}
          hint={t("{n}টি শ্রেণিতে", { n: num(classes.length, locale) })} />
        <StatCard label={t("মোট শিক্ষক")} value={num(teachers.length, locale)} />
        <StatCard label={t("আজকের উপস্থিতি")}
          value={todayPct === null ? "—" : t("{n}%", { n: num(todayPct, locale) })}
          hint={todayRows.length
            ? t("{n} জনের উপস্থিতি নেওয়া হয়েছে", { n: num(todayRows.length, locale) })
            : t("আজ এখনো উপস্থিতি নেওয়া হয়নি")} />
        <StatCard label={t("ফি আদায় হয়েছে")} value={taka(collected, locale)}
          hint={t("{n}টি ইনভয়েস পরিশোধিত", { n: num(paid.length, locale) })} />
        <StatCard label={t("বকেয়া ফি")} value={taka(dueTotal, locale)}
          hint={t("{n}টি ইনভয়েস বাকি", { n: num(due.length, locale) })} />
        <StatCard label={t("অপেক্ষমাণ ভর্তি আবেদন")} value={num(pendingAdmissions, locale)}
          hint={pendingAdmissions ? t("সিদ্ধান্তের অপেক্ষায়") : t("নতুন আবেদন নেই")} />
      </div>

      {pendingAdmissions > 0 ? (
        <div className="card p-5 mb-6 view-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-bold">
              {"📥 "}{t("{n}টি ভর্তি আবেদন সিদ্ধান্তের অপেক্ষায় আছে।", { n: num(pendingAdmissions, locale) })}
            </span>
            <Link href="/portal/admin/admissions" className="btn btn-primary">
              {t("আবেদন দেখুন")}
            </Link>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
        <SectionCard title={t("শ্রেণিভিত্তিক শিক্ষার্থী")}
          action={{ href: "/portal/admin/students", label: t("শিক্ষার্থী ব্যবস্থাপনা") }}>
          {classCounts.every((c) => c.value === 0) ? (
            <p className="muted">{t("এখনো কোনো শিক্ষার্থী যুক্ত হয়নি।")}</p>
          ) : (
            <BarChart data={classCounts} locale={locale} />
          )}
        </SectionCard>

        <SectionCard title={t("মাসভিত্তিক ফি আদায় (৳) — পরিশোধের মাস অনুযায়ী")}
          action={{ href: "/portal/admin/finance", label: t("ফাইন্যান্স") }}>
          {monthlyFees.length === 0 ? (
            <p className="muted">{t("এখনো কোনো ফি আদায় হয়নি।")}</p>
          ) : (
            <BarChart data={monthlyFees} locale={locale} />
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("সাম্প্রতিক কার্যক্রম (অডিট)")}
          action={{ href: "/portal/admin/audit", label: t("সম্পূর্ণ অডিট") }}>
          {recentAudit.length === 0 ? (
            <p className="muted">{t("এখনো কোনো কার্যক্রম রেকর্ড হয়নি।")}</p>
          ) : (
            <ul className="space-y-3">
              {recentAudit.map((a) => (
                <li key={a.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge badge-blue">{t(auditActionLabel[a.action] ?? a.action)}</span>
                    <span className="font-bold">{locField(locale, a, "actorName")}</span>
                    <span className="muted text-sm">
                      {dateTimeText(a.createdAt, locale)}
                    </span>
                  </div>
                  <p className="text-sm mt-1 break-words">
                    {t(auditEntityLabel[a.entity] ?? a.entity)}{a.detail ? ` — ${locField(locale, a, "detail")}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
