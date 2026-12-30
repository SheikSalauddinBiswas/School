import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState, statusBadge } from "@/components/ui";
import { loc, locField } from "@/lib/content-i18n";
import { bnDate, num } from "@/lib/format";
import { tr, translator, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import type {
  AppNotification, LeaveRequest, Notice, Role, Subject,
} from "@/lib/types";

/** Shared server-side pieces for portal pages (not a route). */

const roleLabelBn: Record<Role, string> = {
  ADMIN: "অ্যাডমিন",
  TEACHER: "শিক্ষক",
  STUDENT: "শিক্ষার্থী",
  GUARDIAN: "অভিভাবক",
};

/**
 * Locale-aware role label: `roleLabel(role, locale)`.
 * Still indexable (`roleLabel[role]`, Bangla) for older callers (admin).
 */
export const roleLabel: ((role: Role, locale?: Locale) => string)
  & Record<Role, string> = Object.assign(
  (role: Role, locale: Locale = "bn") => tr(locale, roleLabelBn[role]),
  roleLabelBn,
);

/** GPA with locale digits, always two decimals (৪.৫০ / 4.50). */
export const gpaText = (g: number, locale: Locale = "bn") =>
  g.toLocaleString(locale === "en" ? "en-GB" : "bn-BD", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });

/** Year with locale digits and no thousands separator (২০২৬ / 2026). */
export const yearText = (y: number, locale: Locale = "bn") =>
  y.toLocaleString(locale === "en" ? "en-GB" : "bn-BD", { useGrouping: false });

/** Date + time in the UI locale (assignment deadlines, submissions). */
export const dateTimeText = (iso: string, locale: Locale = "bn") =>
  new Date(iso).toLocaleString(locale === "en" ? "en-GB" : "bn-BD");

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
export async function NoProfile({ what }: { what: string }) {
  const t = translator(await getLocale());
  const who = t(what);
  return (
    <EmptyState
      title={t("{what} প্রোফাইল পাওয়া যায়নি", { what: who })}
      sub={t("আপনার অ্যাকাউন্টের সঙ্গে কোনো {what} প্রোফাইল যুক্ত নেই, তাই এই পেজের তথ্য দেখানো যাচ্ছে না। অ্যাডমিন হিসেবে দেখছেন হলে অ্যানালিটিক্স থেকে সব তথ্য দেখুন।", { what: who.toLowerCase() })}
      href="/portal/admin"
      cta={t("অ্যাডমিন অ্যানালিটিক্সে যান")}
    />
  );
}

export function sortNotices(notices: Notice[]): Notice[] {
  return [...notices].sort((a, b) =>
    Number(b.pinned) - Number(a.pinned)
    || b.publishedAt.localeCompare(a.publishedAt));
}

export async function NoticeList({ notices, limit = 5 }: { notices: Notice[]; limit?: number }) {
  const locale = await getLocale();
  const t = translator(locale);
  const shown = sortNotices(notices).slice(0, limit);
  if (shown.length === 0) {
    return <p className="muted">{t("এখনো কোনো নোটিস প্রকাশিত হয়নি।")}</p>;
  }
  return (
    <ul className="space-y-3">
      {shown.map((n) => (
        <li key={n.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold break-words">{n.pinned ? "📌 " : ""}{locField(locale, n, "title")}</span>
            <span className="badge badge-blue">
              {noticeCategoryLabel[n.category]
                ? t(noticeCategoryLabel[n.category])
                : n.category}
            </span>
          </div>
          <div className="muted text-sm mt-1">{bnDate(n.publishedAt, locale)}</div>
          <p className="text-sm mt-1 break-words">{locField(locale, n, "body")}</p>
          {n.fileName ? (
            <div className="muted text-sm mt-1">{t("সংযুক্তি: {file}", { file: n.fileName })}</div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export async function NotificationList({ items }: { items: AppNotification[] }) {
  const locale = await getLocale();
  const t = translator(locale);
  if (items.length === 0) {
    return <p className="muted">{t("নতুন কোনো বার্তা নেই।")}</p>;
  }
  const shown = [...items]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);
  return (
    <ul className="space-y-3">
      {shown.map((n) => (
        <li key={n.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold break-words">{locField(locale, n, "title")}</span>
            {!n.isRead ? <span className="badge badge-amber">{t("নতুন")}</span> : null}
          </div>
          <p className="text-sm mt-1 break-words">{locField(locale, n, "body")}</p>
          <div className="muted text-sm mt-1">{bnDate(n.createdAt, locale)}</div>
        </li>
      ))}
    </ul>
  );
}

export async function LeaveList({ items }: { items: LeaveRequest[] }) {
  const locale = await getLocale();
  const t = translator(locale);
  if (items.length === 0) {
    return <p className="muted">{t("এখনো কোনো ছুটির আবেদন করেননি।")}</p>;
  }
  const shown = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <ul className="space-y-3">
      {shown.map((l) => (
        <li key={l.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">
              {bnDate(l.fromDate, locale)} — {bnDate(l.toDate, locale)}
            </span>
            {statusBadge(l.status, locale)}
          </div>
          <p className="text-sm mt-1 break-words">{locField(locale, l, "reason")}</p>
          <div className="muted text-sm mt-1">{t("আবেদন: {date}", { date: bnDate(l.createdAt, locale) })}</div>
        </li>
      ))}
    </ul>
  );
}

export const subjectName = (subjects: Subject[], id: string, locale: Locale = "bn") => {
  const subject = subjects.find((s) => s.id === id);
  return subject ? loc(locale, subject.name, subject.nameEn) : "—";
};

/** Subjects taught at a class level (falls back to all when unmapped). */
export function subjectsForLevel(subjects: Subject[], level: number | undefined): Subject[] {
  const own = subjects.filter((s) => s.classLevel === level);
  return own.length > 0 ? own : subjects;
}

const periodTimes = [
  "9:00 – 9:45", "9:45 – 10:30", "10:30 – 11:15", "11:15 – 12:00",
  "12:30 – 1:15", "1:15 – 2:00", "2:00 – 2:45", "2:45 – 3:30",
];

const timeText = (s: string, locale: Locale) => (locale === "en"
  ? s
  : s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]));

/** Simple daily routine derived from the class's subjects. */
export async function RoutineTable({ subjects }: { subjects: Subject[] }) {
  const locale = await getLocale();
  const t = translator(locale);
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short", timeZone: "Asia/Dhaka",
  }).format(new Date());
  if (weekday === "Fri") {
    return <p className="muted">{t("আজ শুক্রবার — সাপ্তাহিক ছুটি। ক্লাস নেই।")}</p>;
  }
  if (subjects.length === 0) {
    return <p className="muted">{t("রুটিন এখনো প্রকাশিত হয়নি।")}</p>;
  }
  const rows = subjects.slice(0, periodTimes.length);
  return (
    <div className="table-wrap">
      <table className="data" style={{ minWidth: 320 }}>
        <thead>
          <tr><th>{t("পিরিয়ড")}</th><th>{t("সময়")}</th><th>{t("বিষয়")}</th></tr>
        </thead>
        <tbody>
          {rows.map((s, i) => (
            <tr key={s.id}>
              <td>{num(i + 1, locale)}</td>
              <td className="whitespace-nowrap">{timeText(periodTimes[i], locale)}</td>
              <td>{loc(locale, s.name, s.nameEn)}</td>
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
