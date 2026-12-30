import { redirect } from "next/navigation";
import { AdmissionDecision } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { bnDate, num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { SectionCard } from "../../_shared";
import { locField } from "@/lib/content-i18n";

const paymentStatusLabel: Record<string, string> = {
  PAID: "পরিশোধিত", PENDING: "অপেক্ষমাণ", FAILED: "ব্যর্থ",
};

export default async function AdminAdmissionsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/admissions");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const admissions = [...(await store.listAdmissions())].sort((a, b) => {
    const rank = (s: string) => (s === "PENDING" ? 0 : s === "SHORTLISTED" ? 1 : 2);
    return rank(a.status) - rank(b.status) || b.createdAt.localeCompare(a.createdAt);
  });

  const count = (status: string) => admissions.filter((a) => a.status === status).length;

  return (
    <div>
      <PageHead
        title={t("ভর্তি আবেদন")}
        sub={t("আবেদন যাচাই করে শর্টলিস্ট, অনুমোদন বা প্রত্যাখ্যান করুন। অনুমোদন দিলে শিক্ষার্থীর লগইন অ্যাকাউন্ট তৈরি হয়ে অস্থায়ী পাসওয়ার্ড দেখানো হবে।")}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label={t("অপেক্ষমাণ")} value={num(count("PENDING"), locale)} />
        <StatCard label={t("শর্টলিস্ট")} value={num(count("SHORTLISTED"), locale)} />
        <StatCard label={t("অনুমোদিত")} value={num(count("APPROVED"), locale)} />
        <StatCard label={t("প্রত্যাখ্যাত")} value={num(count("REJECTED"), locale)} />
      </div>

      {admissions.length === 0 ? (
        <EmptyState
          title={t("এখনো কোনো ভর্তি আবেদন আসেনি")}
          sub={t("অনলাইনে আবেদন এলে এখানে দেখতে পাবেন।")}
          href="/portal/admin"
          cta={t("অ্যানালিটিক্সে ফিরুন")}
        />
      ) : (
        <div className="space-y-4">
          {admissions.map((a) => (
            <SectionCard key={a.id} title={locField(locale, a, "applicantName")}>
              <div className="flex flex-wrap items-center gap-2">
                {statusBadge(a.status, locale)}
                <span className="badge badge-blue">{locField(locale, a, "classApplied")}</span>
                <span className="muted text-sm">
                  {t("ট্র্যাকিং: {id} · আবেদন {date}", { id: a.trackingId, date: bnDate(a.createdAt, locale) })}
                </span>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 mt-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">{t("অভিভাবক")}</dt>
                  <dd className="font-semibold">{locField(locale, a, "guardianName")}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">{t("অভিভাবকের মোবাইল")}</dt>
                  <dd className="font-semibold">{a.guardianPhone}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">{t("ইমেইল")}</dt>
                  <dd className="font-semibold break-all">{a.email}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">{t("জন্মতারিখ")}</dt>
                  <dd className="font-semibold">
                    {a.dateOfBirth ? bnDate(a.dateOfBirth, locale) : "—"}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">{t("আগের প্রতিষ্ঠান")}</dt>
                  <dd className="font-semibold">{locField(locale, a, "previousSchool") || "—"}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">{t("আগের ফলাফল")}</dt>
                  <dd className="font-semibold">{a.previousResult ?? "—"}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">{t("আবেদন ফি")}</dt>
                  <dd className="font-semibold">{t(paymentStatusLabel[a.paymentStatus] ?? a.paymentStatus)}</dd>
                </div>
                {a.photoName ? (
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="muted">{t("ছবি")}</dt>
                    <dd className="font-semibold break-all">{a.photoName}</dd>
                  </div>
                ) : null}
              </dl>
              <AdmissionDecision admissionId={a.id} status={a.status} />
            </SectionCard>
          ))}
        </div>
      )}
    </div>
  );
}
