import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, todayISO } from "@/lib/data";
import { bnDate, monthName, taka } from "@/lib/format";
import { attendancePct } from "@/lib/grades";
import { getStore } from "@/lib/store";
import { SectionCard, requireRole } from "../_shared";

export default async function AdminAnalyticsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin");
  requireRole(session, "ADMIN");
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
    label: classLabel(classes, c.id),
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
      label: `${monthName(month)} ${year}`,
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
        title="অ্যানালিটিক্স"
        sub={`আসসালামু আলাইকুম, ${session.name} — প্রতিষ্ঠানের আজকের (${bnDate(today)}) সারসংক্ষেপ।`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-6">
        <StatCard label="মোট শিক্ষার্থী" value={String(students.length)}
          hint={`${classes.length}টি শ্রেণিতে`} />
        <StatCard label="মোট শিক্ষক" value={String(teachers.length)} />
        <StatCard label="আজকের উপস্থিতি"
          value={todayPct === null ? "—" : `${todayPct}%`}
          hint={todayRows.length
            ? `${todayRows.length} জনের উপস্থিতি নেওয়া হয়েছে`
            : "আজ এখনো উপস্থিতি নেওয়া হয়নি"} />
        <StatCard label="ফি আদায় হয়েছে" value={taka(collected)}
          hint={`${paid.length}টি ইনভয়েস পরিশোধিত`} />
        <StatCard label="বকেয়া ফি" value={taka(dueTotal)}
          hint={`${due.length}টি ইনভয়েস বাকি`} />
        <StatCard label="অপেক্ষমাণ ভর্তি আবেদন" value={String(pendingAdmissions)}
          hint={pendingAdmissions ? "সিদ্ধান্তের অপেক্ষায়" : "নতুন আবেদন নেই"} />
      </div>

      {pendingAdmissions > 0 ? (
        <div className="card p-5 mb-6 view-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-bold">
              📥 {pendingAdmissions}টি ভর্তি আবেদন সিদ্ধান্তের অপেক্ষায় আছে।
            </span>
            <Link href="/portal/admin/admissions" className="btn btn-primary">
              আবেদন দেখুন
            </Link>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <SectionCard title="শ্রেণিভিত্তিক শিক্ষার্থী"
          action={{ href: "/portal/admin/students", label: "শিক্ষার্থী ব্যবস্থাপনা" }}>
          {classCounts.every((c) => c.value === 0) ? (
            <p className="muted">এখনো কোনো শিক্ষার্থী যুক্ত হয়নি।</p>
          ) : (
            <BarChart data={classCounts} />
          )}
        </SectionCard>

        <SectionCard title="মাসভিত্তিক ফি আদায় (৳) — পরিশোধের মাস অনুযায়ী"
          action={{ href: "/portal/admin/finance", label: "ফাইন্যান্স" }}>
          {monthlyFees.length === 0 ? (
            <p className="muted">এখনো কোনো ফি আদায় হয়নি।</p>
          ) : (
            <BarChart data={monthlyFees} />
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="সাম্প্রতিক কার্যক্রম (অডিট)"
          action={{ href: "/portal/admin/audit", label: "সম্পূর্ণ অডিট" }}>
          {recentAudit.length === 0 ? (
            <p className="muted">এখনো কোনো কার্যক্রম রেকর্ড হয়নি।</p>
          ) : (
            <ul className="space-y-3">
              {recentAudit.map((a) => (
                <li key={a.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge badge-blue">{a.action}</span>
                    <span className="font-bold">{a.actorName}</span>
                    <span className="muted text-sm">
                      {new Date(a.createdAt).toLocaleString("bn-BD")}
                    </span>
                  </div>
                  <p className="text-sm mt-1 break-words">
                    {a.entity}{a.detail ? ` — ${a.detail}` : ""}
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
