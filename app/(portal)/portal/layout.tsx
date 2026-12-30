import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Dock, LogoutButton, ThemeToggle } from "@/components/chrome";
import {
  LazyChatbot, LazyCommandPalette, LazyPasswordChangeBanner,
} from "@/components/lazy-chrome";
import { PortalTabs } from "@/components/portal-chrome";
import { loc } from "@/lib/content-i18n";
import { LanguageToggle } from "@/components/locale";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore, storeMode } from "@/lib/store";
import type { Role } from "@/lib/types";
import { roleLabel } from "./_shared";

const tabsByRole: Record<Role, { href: string; label: string }[]> = {
  STUDENT: [
    { href: "/portal/student", label: "ড্যাশবোর্ড" },
    { href: "/portal/student/results", label: "রেজাল্ট" },
    { href: "/portal/student/fees", label: "ফি" },
    { href: "/portal/student/id-card", label: "আইডি কার্ড" },
    { href: "/portal/student/assignments", label: "অ্যাসাইনমেন্ট" },
    { href: "/portal/student/leave", label: "ছুটি" },
  ],
  TEACHER: [
    { href: "/portal/teacher", label: "ড্যাশবোর্ড" },
    { href: "/portal/teacher/attendance", label: "উপস্থিতি" },
    { href: "/portal/teacher/marks", label: "নম্বর" },
    { href: "/portal/teacher/assignments", label: "অ্যাসাইনমেন্ট" },
    { href: "/portal/teacher/leave", label: "ছুটি" },
  ],
  GUARDIAN: [
    { href: "/portal/guardian", label: "ড্যাশবোর্ড" },
  ],
  ADMIN: [
    { href: "/portal/admin", label: "অ্যানালিটিক্স" },
    { href: "/portal/admin/admissions", label: "ভর্তি" },
    { href: "/portal/admin/students", label: "শিক্ষার্থী" },
    { href: "/portal/admin/teachers", label: "শিক্ষক" },
    { href: "/portal/admin/finance", label: "ফাইন্যান্স" },
    { href: "/portal/admin/cms", label: "CMS" },
    { href: "/portal/admin/audit", label: "অডিট" },
  ],
};

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal");
  const [locale, settings, me] = await Promise.all([
    getLocale(),
    getSettings(),
    getStore().then((store) => store.findUserById(session.id)).catch(() => null),
  ]);
  const t = translator(locale);
  const mode = storeMode();
  const mustChangePassword = Boolean(
    (me as { mustChangePassword?: boolean } | null)?.mustChangePassword,
  );

  return (
    <div className="min-h-screen flex flex-col">
      <header className="glass no-print sticky top-0 z-40">
        <div className="mx-auto w-full max-w-6xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Link href="/" className="flex items-center gap-3 min-w-0 mr-auto"
              aria-label={t("{name} — হোমপেজ", { name: settings.schoolName })}>
              <span
                className="grid place-items-center rounded-2xl text-white font-bold shrink-0"
                style={{ width: 44, height: 44, background: "var(--grad)", fontFamily: "var(--font-en)" }}
                aria-hidden
              >
                CM
              </span>
              <span className="min-w-0">
                <span className="block font-bold leading-tight break-words">
                  {settings.schoolName}
                </span>
                <span className="muted block text-xs leading-tight">
                  {t("{role} পোর্টাল · {name}", { role: roleLabel(session.role, locale), name: loc(locale, session.name, session.nameEn) })}
                </span>
              </span>
            </Link>
            <span
              className={`badge ${mode === "database" ? "badge-green" : "badge-amber"}`}
              title={mode === "database"
                ? t("ডেটাবেস সংযুক্ত — সব তথ্য ক্লাউডে সংরক্ষিত হচ্ছে")
                : t("ডেটাবেস সংযুক্ত নয় — ডেমো ডেটা দেখানো হচ্ছে")}
            >
              {mode === "database" ? t("☁ ক্লাউড সংযুক্ত") : t("📱 ডেমো মোড")}
            </span>
            <span className="badge badge-blue">{roleLabel(session.role, locale)}</span>
            <LazyCommandPalette />
            <LanguageToggle />
            <ThemeToggle />
            <LogoutButton />
          </div>
          <div className="mt-3">
            <PortalTabs items={tabsByRole[session.role].map((tab) => ({
              ...tab, label: t(tab.label),
            }))} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-32 md:pb-12 flex-1">
        {mustChangePassword ? <LazyPasswordChangeBanner /> : null}
        {children}
      </main>

      <Dock />
      <LazyChatbot schoolName={settings.schoolName} />
    </div>
  );
}
