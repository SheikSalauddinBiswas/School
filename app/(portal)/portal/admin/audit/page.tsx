import { redirect } from "next/navigation";
import {
  ApprovalDecision, BackupExportButton, MessageReadButton,
} from "@/components/forms-portal";
import { PageHead, StatCard, statusBadge } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { bnDate } from "@/lib/format";
import { getStore } from "@/lib/store";
import { SectionCard, roleLabel } from "../../_shared";

const profileFieldLabel: Record<string, string> = {
  rollNo: "রোল নম্বর",
  classId: "শ্রেণি",
  dateOfBirth: "জন্মতারিখ",
  bloodGroup: "রক্তের গ্রুপ",
};

export default async function AdminAuditPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/audit");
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
    leaveName.set(l.id, (await store.findUserById(l.userId))?.name ?? "—");
  }));
  const studentName = new Map<string, string>();
  await Promise.all(students.map(async (s) => {
    const u = await store.findUserById(s.userId);
    studentName.set(s.id, `${u?.name ?? s.studentCode} (${s.studentCode})`);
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
        title="অডিট, অনুমোদন ও বার্তা"
        sub="সব কার্যক্রমের রেকর্ড, ছুটি ও প্রোফাইল বদলের অনুমোদন, যোগাযোগের বার্তা এবং ডেটা এক্সপোর্ট।"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="অডিট রেকর্ড (দেখানো হচ্ছে)" value={String(sortedAudit.length)}
          hint={audit.length > sortedAudit.length
            ? `সর্বশেষ ${sortedAudit.length}টি দেখানো হচ্ছে (মোট ${audit.length}টি)`
            : "সব রেকর্ড দেখানো হচ্ছে"} />
        <StatCard label="অপেক্ষমাণ ছুটি" value={String(pendingLeave.length)} />
        <StatCard label="অপেক্ষমাণ প্রোফাইল অনুরোধ" value={String(pendingProfile.length)} />
        <StatCard label="নতুন বার্তা" value={String(unread)}
          hint={unread ? "পড়া বাকি আছে" : "সব পড়া হয়েছে"} />
      </div>

      <SectionCard title="ডেটা এক্সপোর্ট (JSON)">
        <p className="muted mb-4">
          প্রতিষ্ঠানের সব ডেটা (শিক্ষার্থী, শিক্ষক, ফি, রেজাল্ট, নোটিসসহ) একটি JSON
          ফাইলে ডাউনলোড করুন। ফাইলটি নিরাপদ জায়গায় রাখুন — এতে ব্যক্তিগত তথ্য আছে।
          মনে রাখবেন: এটি শুধু এক্সপোর্ট — এই ফাইল থেকে ডেটা ফিরিয়ে আনার
          (রিস্টোর) ব্যবস্থা এখনো নেই।
        </p>
        <BackupExportButton />
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2 items-start mt-6">
        <SectionCard title={`ছুটির অনুমোদন (${pendingLeave.length}টি অপেক্ষমাণ)`}>
          {leave.length === 0 ? (
            <p className="muted">এখনো কোনো ছুটির আবেদন আসেনি।</p>
          ) : (
            <ul className="space-y-3">
              {[...pendingLeave, ...decidedLeave].map((l) => (
                <li key={l.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{leaveName.get(l.id)}</span>
                    <span className="badge badge-blue">{roleLabel[l.role]}</span>
                    {statusBadge(l.status)}
                  </div>
                  <p className="text-sm mt-1">
                    {bnDate(l.fromDate)} — {bnDate(l.toDate)}
                  </p>
                  <p className="text-sm mt-1 break-words">{l.reason}</p>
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

        <SectionCard title={`প্রোফাইল বদলের অনুরোধ (${pendingProfile.length}টি অপেক্ষমাণ)`}>
          {profileRequests.length === 0 ? (
            <p className="muted">এখনো কোনো প্রোফাইল বদলের অনুরোধ আসেনি।</p>
          ) : (
            <ul className="space-y-3">
              {[...pendingProfile, ...decidedProfile].map((r) => (
                <li key={r.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">
                      {studentName.get(r.studentId) ?? "শিক্ষার্থী"}
                    </span>
                    {statusBadge(r.status)}
                  </div>
                  <p className="text-sm mt-1 break-words">
                    {profileFieldLabel[r.field] ?? r.field} বদলে{" "}
                    <strong>{r.requestedValue}</strong> করতে চায়।
                  </p>
                  <div className="muted text-sm mt-1">{bnDate(r.createdAt)}</div>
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
        <SectionCard title={`যোগাযোগের বার্তা (${messages.length}টি)`}>
          {messages.length === 0 ? (
            <p className="muted">ওয়েবসাইট থেকে এখনো কোনো বার্তা আসেনি।</p>
          ) : (
            <ul className="space-y-3">
              {sortedMessages.map((m) => (
                <li key={m.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold break-words">{m.subject}</span>
                    <MessageReadButton id={m.id} isRead={m.isRead} />
                  </div>
                  <div className="muted text-sm mt-1 break-all">
                    {m.name} · {m.email}{m.phone ? ` · ${m.phone}` : ""}
                    {" · "}{bnDate(m.createdAt)}
                  </div>
                  <p className="text-sm mt-2 break-words whitespace-pre-wrap">{m.body}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={`অডিট লগ (সর্বশেষ ${sortedAudit.length}টি)`}>
          {audit.length > sortedAudit.length ? (
            <p className="muted text-sm mb-3">
              মোট {audit.length}টি রেকর্ডের মধ্যে সর্বশেষ {sortedAudit.length}টি
              দেখানো হচ্ছে।
            </p>
          ) : null}
          {sortedAudit.length === 0 ? (
            <p className="muted">এখনো কোনো কার্যক্রম রেকর্ড হয়নি।</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr><th>সময়</th><th>কে</th><th>কাজ</th><th>বিষয়</th><th>বিবরণ</th></tr>
                </thead>
                <tbody>
                  {sortedAudit.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap">
                        {new Date(a.createdAt).toLocaleString("bn-BD")}
                      </td>
                      <td className="font-semibold">{a.actorName}</td>
                      <td><span className="badge badge-blue">{a.action}</span></td>
                      <td>{a.entity}</td>
                      <td className="break-words">{a.detail || "—"}</td>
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
