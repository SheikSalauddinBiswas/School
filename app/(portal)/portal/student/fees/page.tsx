import { redirect } from "next/navigation";
import { FeePayForm, PaidReceiptButton } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getSettings, studentBundle } from "@/lib/data";
import { bnDate, monthName, num, taka } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard, yearText } from "../../_shared";
import { loc } from "@/lib/content-i18n";

export default async function StudentFeesPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student/fees");
  const locale = await getLocale();
  const t = translator(locale);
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
        title={t("আমার ফি")}
        sub={t("{name} · {code} — বকেয়া থাকলে এখান থেকেই পরিশোধ করুন।", {
          name: loc(locale, session.name, session.nameEn), code: student.studentCode,
        })}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
        <StatCard label={t("মোট বকেয়া")} value={taka(bundle.dueTotal, locale)}
          hint={bundle.due.length
            ? t("{n}টি ইনভয়েস বাকি", { n: num(bundle.due.length, locale) })
            : t("কোনো বকেয়া নেই")} />
        <StatCard label={t("মোট পরিশোধিত")} value={taka(paidTotal, locale)}
          hint={t("{n}টি ইনভয়েস", {
            n: num(invoices.filter((i) => i.status === "PAID").length, locale),
          })} />
        <StatCard label={t("মাসিক ফি")} value={taka(settings.monthlyFeeDefault, locale)}
          hint={t("প্রতিষ্ঠানের নির্ধারিত হার")} />
      </div>

      {invoices.length === 0 ? (
        <EmptyState
          title={t("এখনো কোনো ইনভয়েস তৈরি হয়নি")}
          sub={t("অফিস থেকে মাসিক ফির ইনভয়েস তৈরি হলে এখানে দেখতে পাবেন।")}
          href="/portal/student"
          cta={t("ড্যাশবোর্ডে ফিরুন")}
        />
      ) : (
        <div className="space-y-4">
          {invoices.map((inv) => {
            const payable = inv.amount - inv.discount;
            const isDue = inv.status !== "PAID" && inv.status !== "WAIVED";
            return (
              <SectionCard
                key={inv.id}
                title={`${monthName(inv.month, locale)} ${yearText(inv.year, locale)} — ${taka(payable, locale)}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {statusBadge(inv.status, locale)}
                  <span className="muted text-sm">
                    {t("মূল ফি {amount}", { amount: taka(inv.amount, locale) })}
                    {inv.discount > 0
                      ? t(" · ছাড় {amount}", { amount: taka(inv.discount, locale) })
                      : ""}
                    {t(" · শেষ তারিখ {date}", { date: bnDate(inv.dueDate, locale) })}
                  </span>
                </div>
                {inv.status === "PAID" ? (
                  <p className="muted text-sm mt-2">
                    {t("পরিশোধিত")}{inv.paidAt ? ` ${bnDate(inv.paidAt, locale)}` : ""}
                    {inv.method ? ` · ${inv.method}` : ""}
                    {inv.trxId ? ` · TrxID ${inv.trxId}` : ""}
                  </p>
                ) : null}
                {isDue ? (
                  <FeePayForm
                    invoice={inv}
                    studentName={loc(locale, session.name, session.nameEn)}
                    schoolName={settings.schoolName}
                  />
                ) : inv.status === "PAID" ? (
                  <PaidReceiptButton
                    invoice={inv}
                    studentName={loc(locale, session.name, session.nameEn)}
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
