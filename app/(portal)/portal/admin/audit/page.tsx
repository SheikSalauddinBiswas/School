import { redirect } from "next/navigation";
import {
  ApprovalDecision, BackupExportButton, MessageReadButton,
} from "@/components/forms-portal";
import { PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { bnDate, num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { SectionCard, dateTimeText, roleLabel } from "../../_shared";
import { loc, locField, locName } from "@/lib/content-i18n";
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


const profileFieldLabel: Record<string, string> = {
  rollNo: "রোল নম্বর",
  classId: "শ্রেণি",
  dateOfBirth: "জন্মতারিখ",
  bloodGroup: "রক্তের গ্রুপ",
};

export default async function AdminAuditPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/audit");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const [audit, messages, leave, profileRequests, students] = await Promise.all([
    store.listAudit(),
    store.listMessages(),
    store.listLeave(),
    store.listProfileRequests(),
    store.listStudents(),
  ]);

  const leaveName = new Map<string, string>();
  await Promise.all(leave.map(async (l) => {
    const lu = await store.findUserById(l.userId);
    leaveName.set(l.id, lu ? locName(locale, lu) : "—");
  }));
  const studentName = new Map<string, string>();
  await Promise.all(students.map(async (s) => {
    const u = await store.findUserById(s.userId);
    studentName.set(s.id, `${u ? locName(locale, u) : s.studentCode} (${s.studentCode})`);
  }));

  const sortedAudit = [...audit]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 100);
  const sortedMessages = [...messages].sort(
    (a, b) => Number(a.isRead) - Number(b.isRead)
      || b.createdAt.localeCompare(a.createdAt),
  );
  const pendingLeave = leave.filter((l) => l.status === "PENDING");
  const decidedLeave = leave.filter((l) => l.status !== "PENDING");
  const pendingProfile = profileRequests.filter((r) => r.status === "PENDING");
  const decidedProfile = profileRequests.filter((r) => r.status !== "PENDING");
  const unread = messages.filter((m) => !m.isRead).length;

  return (
    <div>
      <PageHead
        title={t("অডিট, অনুমোদন ও বার্তা")}
        sub={t("সব কার্যক্রমের রেকর্ড, ছুটি ও প্রোফাইল বদলের অনুমোদন, যোগাযোগের বার্তা এবং ডেটা এক্সপোর্ট।")}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label={t("অডিট রেকর্ড (দেখানো হচ্ছে)")} value={num(sortedAudit.length, locale)}
          hint={audit.length > sortedAudit.length
            ? t("সর্বশেষ {shown}টি দেখানো হচ্ছে (মোট {total}টি)", { shown: num(sortedAudit.length, locale), total: num(audit.length, locale) })
            : t("সব রেকর্ড দেখানো হচ্ছে")} />
        <StatCard label={t("অপেক্ষমাণ ছুটি")} value={num(pendingLeave.length, locale)} />
        <StatCard label={t("অপেক্ষমাণ প্রোফাইল অনুরোধ")} value={num(pendingProfile.length, locale)} />
        <StatCard label={t("নতুন বার্তা")} value={num(unread, locale)}
          hint={unread ? t("পড়া বাকি আছে") : t("সব পড়া হয়েছে")} />
      </div>

      <SectionCard title={t("ডেটা এক্সপোর্ট (JSON)")}>
        <p className="muted mb-4">
          {t("প্রতিষ্ঠানের সব ডেটা (শিক্ষার্থী, শিক্ষক, ফি, রেজাল্ট, নোটিসসহ) একটি JSON ফাইলে ডাউনলোড করুন। ফাইলটি নিরাপদ জায়গায় রাখুন — এতে ব্যক্তিগত তথ্য আছে। মনে রাখবেন: এটি শুধু এক্সপোর্ট — এই ফাইল থেকে ডেটা ফিরিয়ে আনার (রিস্টোর) ব্যবস্থা এখনো নেই।")}
        </p>
        <BackupExportButton />
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start mt-6">
        <SectionCard title={t("ছুটির অনুমোদন ({n}টি অপেক্ষমাণ)", { n: num(pendingLeave.length, locale) })}>
          {leave.length === 0 ? (
            <p className="muted">{t("এখনো কোনো ছুটির আবেদন আসেনি।")}</p>
          ) : (
            <ul className="space-y-3">
              {[...pendingLeave, ...decidedLeave].map((l) => (
                <li key={l.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{leaveName.get(l.id)}</span>
                    <span className="badge badge-blue">{roleLabel(l.role, locale)}</span>
                    {statusBadge(l.status, locale)}
                  </div>
                  <p className="text-sm mt-1">
                    {bnDate(l.fromDate, locale)} — {bnDate(l.toDate, locale)}
                  </p>
                  <p className="text-sm mt-1 break-words">{locField(locale, l, "reason")}</p>
                  {l.status === "PENDING" ? (
                    <div className="mt-3">
                      <ApprovalDecision kind="leave" id={l.id} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title={t("প্রোফাইল বদলের অনুরোধ ({n}টি অপেক্ষমাণ)", { n: num(pendingProfile.length, locale) })}>
          {profileRequests.length === 0 ? (
            <p className="muted">{t("এখনো কোনো প্রোফাইল বদলের অনুরোধ আসেনি।")}</p>
          ) : (
            <ul className="space-y-3">
              {[...pendingProfile, ...decidedProfile].map((r) => (
                <li key={r.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">
                      {studentName.get(r.studentId) ?? t("শিক্ষার্থী")}
                    </span>
                    {statusBadge(r.status, locale)}
                  </div>
                  <p className="text-sm mt-1 break-words">
                    {t("{field} বদলে", { field: t(profileFieldLabel[r.field] ?? r.field) })}{" "}
                    <strong>{r.requestedValue}</strong> {t("করতে চায়।")}
                  </p>
                  <div className="muted text-sm mt-1">{bnDate(r.createdAt, locale)}</div>
                  {r.status === "PENDING" ? (
                    <div className="mt-3">
                      <ApprovalDecision kind="profile" id={r.id} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("যোগাযোগের বার্তা ({n}টি)", { n: num(messages.length, locale) })}>
          {messages.length === 0 ? (
            <p className="muted">{t("ওয়েবসাইট থেকে এখনো কোনো বার্তা আসেনি।")}</p>
          ) : (
            <ul className="space-y-3">
              {sortedMessages.map((m) => (
                <li key={m.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold break-words">{locField(locale, m, "subject")}</span>
                    <MessageReadButton id={m.id} isRead={m.isRead} />
                  </div>
                  <div className="muted text-sm mt-1 break-all">
                    {locField(locale, m, "name")} · {m.email}{m.phone ? ` · ${loc(locale, m.phone)}` : ""}
                    {" · "}{bnDate(m.createdAt, locale)}
                  </div>
                  <p className="text-sm mt-2 break-words whitespace-pre-wrap">{locField(locale, m, "body")}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("অডিট লগ (সর্বশেষ {n}টি)", { n: num(sortedAudit.length, locale) })}>
          {audit.length > sortedAudit.length ? (
            <p className="muted text-sm mb-3">
              {t("মোট {total}টি রেকর্ডের মধ্যে সর্বশেষ {shown}টি দেখানো হচ্ছে।", { total: num(audit.length, locale), shown: num(sortedAudit.length, locale) })}
            </p>
          ) : null}
          {sortedAudit.length === 0 ? (
            <p className="muted">{t("এখনো কোনো কার্যক্রম রেকর্ড হয়নি।")}</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr><th>{t("সময়")}</th><th>{t("কে")}</th><th>{t("কাজ")}</th><th>{t("বিষয়")}</th><th>{t("বিবরণ")}</th></tr>
                </thead>
                <tbody>
                  {sortedAudit.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap">
                        {dateTimeText(a.createdAt, locale)}
                      </td>
                      <td className="font-semibold">{locField(locale, a, "actorName")}</td>
                      <td><span className="badge badge-blue">{t(auditActionLabel[a.action] ?? a.action)}</span></td>
                      <td>{t(auditEntityLabel[a.entity] ?? a.entity)}</td>
                      <td className="break-words">{locField(locale, a, "detail") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
