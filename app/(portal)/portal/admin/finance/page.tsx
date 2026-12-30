import { redirect } from "next/navigation";
import { GenerateInvoicesForm, VerifyOfflineButton } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, getSettings } from "@/lib/data";
import { bnDate, monthName, num, taka } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { SectionCard, yearText } from "../../_shared";
import { locName } from "@/lib/content-i18n";

const methodLabel: Record<string, string> = {
  bkash: "বিকাশ", nagad: "নাগাদ", card: "কার্ড",
  offline: "অফিসে নগদ", cash: "নগদ",
};

export default async function AdminFinancePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/finance");
  const locale = await getLocale();
  const t = translator(locale);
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
    const u = await store.findUserById(s.userId);
    nameOf.set(s.id, u ? locName(locale, u) : s.studentCode);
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
        title={t("ফাইন্যান্স")}
        sub={t("মাসিক ফির ইনভয়েস তৈরি করুন, আদায় ও বকেয়া দেখুন, অফিসে নগদ পেমেন্ট যাচাই করুন।")}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label={t("আদায় হয়েছে")} value={taka(collected, locale)}
          hint={t("{n}টি ইনভয়েস", { n: num(paid.length, locale) })} />
        <StatCard label={t("বকেয়া")} value={taka(dueTotal, locale)}
          hint={t("{n}টি ইনভয়েস", { n: num(due.length, locale) })} />
        <StatCard label={t("আদায়ের হার")} value={t("{n}%", { n: num(collectionPct, locale) })}
          hint={t("মোট ইনভয়েসের তুলনায় (মওকুফ {amount}সহ)", { amount: taka(waivedTotal, locale) })} />
        <StatCard label={t("ডিফল্ট মাসিক ফি")} value={taka(settings.monthlyFeeDefault, locale)}
          hint={t("CMS থেকে বদলানো যায়")} />
      </div>

      <SectionCard title={t("মাসিক ইনভয়েস তৈরি করুন")}>
        <GenerateInvoicesForm
          defaultMonth={now.getMonth() + 1}
          defaultYear={now.getFullYear()}
          defaultAmount={settings.monthlyFeeDefault}
        />
      </SectionCard>

      <div className="mt-6">
        <SectionCard title={t("সব ইনভয়েস ({n}টি) — বকেয়া আগে", { n: num(invoices.length, locale) })}>
          {invoices.length === 0 ? (
            <EmptyState
              title={t("এখনো কোনো ইনভয়েস নেই")}
              sub={t("উপরের ফর্ম থেকে এই মাসের ইনভয়েস তৈরি করুন।")}
            />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t("শিক্ষার্থী")}</th><th>{t("মাস")}</th><th>{t("পরিমাণ")}</th>
                    <th>{t("শেষ তারিখ")}</th><th>{t("অবস্থা")}</th><th>{t("কার্যক্রম")}</th>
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
                              ? `${classLabel(classes, student.classId, locale)} · ${t("রোল {n}", { n: num(student.rollNo, locale) })} · ${student.studentCode}`
                              : ""}
                          </div>
                        </td>
                        <td className="whitespace-nowrap">
                          {monthName(inv.month, locale)} {yearText(inv.year, locale)}
                        </td>
                        <td className="whitespace-nowrap">
                          {taka(inv.amount - inv.discount, locale)}
                          {inv.discount > 0 ? (
                            <div className="muted text-sm">{t("ছাড় {amount}", { amount: taka(inv.discount, locale) })}</div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap">{bnDate(inv.dueDate, locale)}</td>
                        <td>
                          {statusBadge(inv.status, locale)}
                          {inv.status === "PAID" ? (
                            <div className="muted text-sm mt-1 break-all">
                              {inv.method ? t(methodLabel[inv.method.toLowerCase()] ?? inv.method) : ""}{inv.trxId ? ` · ${inv.trxId}` : ""}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          {isDue ? (
                            <VerifyOfflineButton
                              invoiceId={inv.id}
                              studentName={nameOf.get(inv.studentId) ?? t("শিক্ষার্থী")}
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
