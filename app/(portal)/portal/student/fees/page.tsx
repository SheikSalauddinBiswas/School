import { redirect } from "next/navigation";
import { FeePayForm, PaidReceiptButton } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getSettings, studentBundle } from "@/lib/data";
import { bnDate, monthName, taka } from "@/lib/format";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard } from "../../_shared";

export default async function StudentFeesPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student/fees");
  const store = await getStore();
  const student = await store.getStudentByUserId(session.id);
  if (!student) return <NoProfile what="শিক্ষার্থী" />;

  const [bundle, settings] = await Promise.all([
    studentBundle(student),
    getSettings(),
  ]);
  const invoices = [...bundle.invoices].sort(
    (a, b) => b.year - a.year || b.month - a.month,
  );
  const paidTotal = invoices
    .filter((i) => i.status === "PAID")
    .reduce((s, i) => s + i.amount - i.discount, 0);

  return (
    <div>
      <PageHead
        title="আমার ফি"
        sub={`${session.name} · ${student.studentCode} — বকেয়া থাকলে এখান থেকেই পরিশোধ করুন।`}
      />

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard label="মোট বকেয়া" value={taka(bundle.dueTotal)}
          hint={bundle.due.length ? `${bundle.due.length}টি ইনভয়েস বাকি` : "কোনো বকেয়া নেই"} />
        <StatCard label="মোট পরিশোধিত" value={taka(paidTotal)}
          hint={`${invoices.filter((i) => i.status === "PAID").length}টি ইনভয়েস`} />
        <StatCard label="মাসিক ফি" value={taka(settings.monthlyFeeDefault)}
          hint="প্রতিষ্ঠানের নির্ধারিত হার" />
      </div>

      {invoices.length === 0 ? (
        <EmptyState
          title="এখনো কোনো ইনভয়েস তৈরি হয়নি"
          sub="অফিস থেকে মাসিক ফির ইনভয়েস তৈরি হলে এখানে দেখতে পাবেন।"
          href="/portal/student"
          cta="ড্যাশবোর্ডে ফিরুন"
        />
      ) : (
        <div className="space-y-4">
          {invoices.map((inv) => {
            const payable = inv.amount - inv.discount;
            const isDue = inv.status !== "PAID" && inv.status !== "WAIVED";
            return (
              <SectionCard
                key={inv.id}
                title={`${monthName(inv.month)} ${inv.year} — ${taka(payable)}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {statusBadge(inv.status)}
                  <span className="muted text-sm">
                    মূল ফি {taka(inv.amount)}
                    {inv.discount > 0 ? ` · ছাড় ${taka(inv.discount)}` : ""}
                    {" · "}শেষ তারিখ {bnDate(inv.dueDate)}
                  </span>
                </div>
                {inv.status === "PAID" ? (
                  <p className="muted text-sm mt-2">
                    পরিশোধিত{inv.paidAt ? ` ${bnDate(inv.paidAt)}` : ""}
                    {inv.method ? ` · ${inv.method}` : ""}
                    {inv.trxId ? ` · TrxID ${inv.trxId}` : ""}
                  </p>
                ) : null}
                {isDue ? (
                  <FeePayForm
                    invoice={inv}
                    studentName={session.name}
                    schoolName={settings.schoolName}
                  />
                ) : inv.status === "PAID" ? (
                  <PaidReceiptButton
                    invoice={inv}
                    studentName={session.name}
                    schoolName={settings.schoolName}
                  />
                ) : null}
              </SectionCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
