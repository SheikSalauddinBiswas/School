import { redirect } from "next/navigation";
import { AdmissionDecision } from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { bnDate } from "@/lib/format";
import { getStore } from "@/lib/store";
import { SectionCard } from "../../_shared";

export default async function AdminAdmissionsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/admissions");
  const store = await getStore();
  const admissions = [...(await store.listAdmissions())].sort((a, b) => {
    const rank = (s: string) => (s === "PENDING" ? 0 : s === "SHORTLISTED" ? 1 : 2);
    return rank(a.status) - rank(b.status) || b.createdAt.localeCompare(a.createdAt);
  });

  const count = (status: string) => admissions.filter((a) => a.status === status).length;

  return (
    <div>
      <PageHead
        title="ভর্তি আবেদন"
        sub="আবেদন যাচাই করে শর্টলিস্ট, অনুমোদন বা প্রত্যাখ্যান করুন। অনুমোদন দিলে শিক্ষার্থীর লগইন অ্যাকাউন্ট তৈরি হয়ে অস্থায়ী পাসওয়ার্ড দেখানো হবে।"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="অপেক্ষমাণ" value={String(count("PENDING"))} />
        <StatCard label="শর্টলিস্ট" value={String(count("SHORTLISTED"))} />
        <StatCard label="অনুমোদিত" value={String(count("APPROVED"))} />
        <StatCard label="প্রত্যাখ্যাত" value={String(count("REJECTED"))} />
      </div>

      {admissions.length === 0 ? (
        <EmptyState
          title="এখনো কোনো ভর্তি আবেদন আসেনি"
          sub="অনলাইনে আবেদন এলে এখানে দেখতে পাবেন।"
          href="/portal/admin"
          cta="অ্যানালিটিক্সে ফিরুন"
        />
      ) : (
        <div className="space-y-4">
          {admissions.map((a) => (
            <SectionCard key={a.id} title={a.applicantName}>
              <div className="flex flex-wrap items-center gap-2">
                {statusBadge(a.status)}
                <span className="badge badge-blue">{a.classApplied}</span>
                <span className="muted text-sm">
                  ট্র্যাকিং: {a.trackingId} · আবেদন {bnDate(a.createdAt)}
                </span>
              </div>
              <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 mt-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">অভিভাবক</dt>
                  <dd className="font-semibold">{a.guardianName}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">অভিভাবকের মোবাইল</dt>
                  <dd className="font-semibold">{a.guardianPhone}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">ইমেইল</dt>
                  <dd className="font-semibold break-all">{a.email}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">জন্মতারিখ</dt>
                  <dd className="font-semibold">
                    {a.dateOfBirth ? bnDate(a.dateOfBirth) : "—"}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">আগের প্রতিষ্ঠান</dt>
                  <dd className="font-semibold">{a.previousSchool ?? "—"}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">আগের ফলাফল</dt>
                  <dd className="font-semibold">{a.previousResult ?? "—"}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="muted">আবেদন ফি</dt>
                  <dd className="font-semibold">{a.paymentStatus}</dd>
                </div>
                {a.photoName ? (
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="muted">ছবি</dt>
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
