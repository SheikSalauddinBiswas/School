import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState, statusBadge } from "@/components/ui";
import { bnDate } from "@/lib/format";
import type {
  AppNotification, LeaveRequest, Notice, Role, Subject,
} from "@/lib/types";

/** Shared server-side pieces for portal pages (not a route). */

export const roleLabel: Record<Role, string> = {
  ADMIN: "অ্যাডমিন",
  TEACHER: "শিক্ষক",
  STUDENT: "শিক্ষার্থী",
  GUARDIAN: "অভিভাবক",
};

export const noticeCategoryLabel: Record<string, string> = {
  EXAM: "পরীক্ষা",
  HOLIDAY: "ছুটি",
  ADMISSION: "ভর্তি",
  EVENT: "ইভেন্ট",
  GENERAL: "সাধারণ",
};

/**
 * Defense-in-depth role check for a role's dashboard page: a session of a
 * different role is sent back to /portal (which routes to its own home).
 * ADMIN is exempt so md can preview every portal.
 */
export function requireRole(session: { role: Role }, role: Role): void {
  if (session.role !== role && session.role !== "ADMIN") redirect("/portal");
}

/** Late submission: backend `late` flag when present, else dueAt compare. */
export function isLateSubmission(
  sub: { submittedAt: string; late?: boolean } | undefined,
  dueAt: string,
): boolean {
  if (!sub) return false;
  return sub.late ?? (new Date(sub.submittedAt).getTime() > new Date(dueAt).getTime());
}

/** Shown when e.g. an ADMIN opens a student/teacher/guardian page. */
export function NoProfile({ what }: { what: string }) {
  return (
    <EmptyState
      title={`${what} প্রোফাইল পাওয়া যায়নি`}
      sub={`আপনার অ্যাকাউন্টের সঙ্গে কোনো ${what} প্রোফাইল যুক্ত নেই, তাই এই পেজের তথ্য দেখানো যাচ্ছে না। অ্যাডমিন হিসেবে দেখছেন হলে অ্যানালিটিক্স থেকে সব তথ্য দেখুন।`}
      href="/portal/admin"
      cta="অ্যাডমিন অ্যানালিটিক্সে যান"
    />
  );
}

export function sortNotices(notices: Notice[]): Notice[] {
  return [...notices].sort((a, b) =>
    Number(b.pinned) - Number(a.pinned)
    || b.publishedAt.localeCompare(a.publishedAt));
}

export function NoticeList({ notices, limit = 5 }: { notices: Notice[]; limit?: number }) {
  const shown = sortNotices(notices).slice(0, limit);
  if (shown.length === 0) {
    return <p className="muted">এখনো কোনো নোটিস প্রকাশিত হয়নি।</p>;
  }
  return (
    <ul className="space-y-3">
      {shown.map((n) => (
        <li key={n.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold break-words">{n.pinned ? "📌 " : ""}{n.title}</span>
            <span className="badge badge-blue">
              {noticeCategoryLabel[n.category] ?? n.category}
            </span>
          </div>
          <div className="muted text-sm mt-1">{bnDate(n.publishedAt)}</div>
          <p className="text-sm mt-1 break-words">{n.body}</p>
          {n.fileName ? (
            <div className="muted text-sm mt-1">সংযুক্তি: {n.fileName}</div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function NotificationList({ items }: { items: AppNotification[] }) {
  if (items.length === 0) {
    return <p className="muted">নতুন কোনো বার্তা নেই।</p>;
  }
  const shown = [...items]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);
  return (
    <ul className="space-y-3">
      {shown.map((n) => (
        <li key={n.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold break-words">{n.title}</span>
            {!n.isRead ? <span className="badge badge-amber">নতুন</span> : null}
          </div>
          <p className="text-sm mt-1 break-words">{n.body}</p>
          <div className="muted text-sm mt-1">{bnDate(n.createdAt)}</div>
        </li>
      ))}
    </ul>
  );
}

export function LeaveList({ items }: { items: LeaveRequest[] }) {
  if (items.length === 0) {
    return <p className="muted">এখনো কোনো ছুটির আবেদন করেননি।</p>;
  }
  const shown = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <ul className="space-y-3">
      {shown.map((l) => (
        <li key={l.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">
              {bnDate(l.fromDate)} — {bnDate(l.toDate)}
            </span>
            {statusBadge(l.status)}
          </div>
          <p className="text-sm mt-1 break-words">{l.reason}</p>
          <div className="muted text-sm mt-1">আবেদন: {bnDate(l.createdAt)}</div>
        </li>
      ))}
    </ul>
  );
}

export const subjectName = (subjects: Subject[], id: string) =>
  subjects.find((s) => s.id === id)?.name ?? "—";

/** Subjects taught at a class level (falls back to all when unmapped). */
export function subjectsForLevel(subjects: Subject[], level: number | undefined): Subject[] {
  const own = subjects.filter((s) => s.classLevel === level);
  return own.length > 0 ? own : subjects;
}

const periodTimes = [
  "৯:০০ – ৯:৪৫", "৯:৪৫ – ১০:৩০", "১০:৩০ – ১১:১৫", "১১:১৫ – ১২:০০",
  "১২:৩০ – ১:১৫", "১:১৫ – ২:০০", "২:০০ – ২:৪৫", "২:৪৫ – ৩:৩০",
];

/** Simple daily routine derived from the class's subjects. */
export function RoutineTable({ subjects }: { subjects: Subject[] }) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short", timeZone: "Asia/Dhaka",
  }).format(new Date());
  if (weekday === "Fri") {
    return <p className="muted">আজ শুক্রবার — সাপ্তাহিক ছুটি। ক্লাস নেই।</p>;
  }
  if (subjects.length === 0) {
    return <p className="muted">রুটিন এখনো প্রকাশিত হয়নি।</p>;
  }
  const rows = subjects.slice(0, periodTimes.length);
  return (
    <div className="table-wrap">
      <table className="data" style={{ minWidth: 320 }}>
        <thead>
          <tr><th>পিরিয়ড</th><th>সময়</th><th>বিষয়</th></tr>
        </thead>
        <tbody>
          {rows.map((s, i) => (
            <tr key={s.id}>
              <td>{i + 1}</td>
              <td className="whitespace-nowrap">{periodTimes[i]}</td>
              <td>{s.name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SectionCard({ title, children, action }: {
  title: string;
  children: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <section className="card p-5 view-in">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-xl font-bold break-words min-w-0">{title}</h2>
        {action ? (
          <Link href={action.href} className="btn btn-sm" style={{ minHeight: 44 }}>
            {action.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
