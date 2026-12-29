import { redirect } from "next/navigation";
import { GenerateInvoicesForm, VerifyOfflineButton } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, getSettings } from "@/lib/data";
import { bnDate, monthName, taka } from "@/lib/format";
import { getStore } from "@/lib/store";
import { SectionCard } from "../../_shared";

export default async function AdminFinancePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/finance");
  const store = await getStore();
  const [invoices, students, classes, settings] = await Promise.all([
    store.listInvoices(),
    store.listStudents(),
    store.listClasses(),
    getSettings(),
  ]);

  const studentOf = new Map(students.map((s) => [s.id, s]));
  const nameOf = new Map<string, string>();
  await Promise.all(students.map(async (s) => {
    nameOf.set(s.id, (await store.findUserById(s.userId))?.name ?? s.studentCode);
  }));

  const paid = invoices.filter((i) => i.status === "PAID");
  const due = invoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED");
  const collected = paid.reduce((s, i) => s + i.amount - i.discount, 0);
  const dueTotal = due.reduce((s, i) => s + i.amount - i.discount, 0);
  const waived = invoices.filter((i) => i.status === "WAIVED");
  const waivedTotal = waived.reduce((s, i) => s + i.amount - i.discount, 0);
  // Denominator is every invoice issued, waived included (labelled below).
  const total = collected + dueTotal + waivedTotal;
  const collectionPct = total > 0 ? Math.round((collected / total) * 100) : 0;

  const sorted = [...invoices].sort((a, b) => {
    const rank = (i: typeof a) => (i.status === "PAID" || i.status === "WAIVED" ? 1 : 0);
    return rank(a) - rank(b) || b.year - a.year || b.month - a.month;
  });
  const now = new Date();

  return (
    <div>
      <PageHead
        title="ফাইন্যান্স"
        sub="মাসিক ফির ইনভয়েস তৈরি করুন, আদায় ও বকেয়া দেখুন, অফিসে নগদ পেমেন্ট যাচাই করুন।"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="আদায় হয়েছে" value={taka(collected)}
          hint={`${paid.length}টি ইনভয়েস`} />
        <StatCard label="বকেয়া" value={taka(dueTotal)}
          hint={`${due.length}টি ইনভয়েস`} />
        <StatCard label="আদায়ের হার" value={`${collectionPct}%`}
          hint={`মোট ইনভয়েসের তুলনায় (মওকুফ ${taka(waivedTotal)}সহ)`} />
        <StatCard label="ডিফল্ট মাসিক ফি" value={taka(settings.monthlyFeeDefault)}
          hint="CMS থেকে বদলানো যায়" />
      </div>

      <SectionCard title="মাসিক ইনভয়েস তৈরি করুন">
        <GenerateInvoicesForm
          defaultMonth={now.getMonth() + 1}
          defaultYear={now.getFullYear()}
          defaultAmount={settings.monthlyFeeDefault}
        />
      </SectionCard>

      <div className="mt-6">
        <SectionCard title={`সব ইনভয়েস (${invoices.length}টি) — বকেয়া আগে`}>
          {invoices.length === 0 ? (
            <EmptyState
              title="এখনো কোনো ইনভয়েস নেই"
              sub="উপরের ফর্ম থেকে এই মাসের ইনভয়েস তৈরি করুন।"
            />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>শিক্ষার্থী</th><th>মাস</th><th>পরিমাণ</th>
                    <th>শেষ তারিখ</th><th>অবস্থা</th><th>কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((inv) => {
                    const student = studentOf.get(inv.studentId);
                    const isDue = inv.status !== "PAID" && inv.status !== "WAIVED";
                    return (
                      <tr key={inv.id}>
                        <td>
                          <div className="font-semibold break-words">
                            {nameOf.get(inv.studentId) ?? "—"}
                          </div>
                          <div className="muted text-sm">
                            {student
                              ? `${classLabel(classes, student.classId)} · রোল ${student.rollNo} · ${student.studentCode}`
                              : ""}
                          </div>
                        </td>
                        <td className="whitespace-nowrap">
                          {monthName(inv.month)} {inv.year}
                        </td>
                        <td className="whitespace-nowrap">
                          {taka(inv.amount - inv.discount)}
                          {inv.discount > 0 ? (
                            <div className="muted text-sm">ছাড় {taka(inv.discount)}</div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap">{bnDate(inv.dueDate)}</td>
                        <td>
                          {statusBadge(inv.status)}
                          {inv.status === "PAID" ? (
                            <div className="muted text-sm mt-1 break-all">
                              {inv.method ?? ""}{inv.trxId ? ` · ${inv.trxId}` : ""}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          {isDue ? (
                            <VerifyOfflineButton
                              invoiceId={inv.id}
                              studentName={nameOf.get(inv.studentId) ?? "শিক্ষার্থী"}
                            />
                          ) : (
                            <span className="muted text-sm">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
