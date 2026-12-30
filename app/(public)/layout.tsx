import Link from "next/link";
import type { ReactNode } from "react";
import { Dock, NavLinks, ThemeToggle } from "@/components/chrome";
import { LazyChatbot, LazyCommandPalette } from "@/components/lazy-chrome";
import { loc } from "@/lib/content-i18n";
import { yearNum } from "@/lib/format";
import { LanguageToggle } from "@/components/locale";
import { monogram } from "@/components/ui";
import { getSession, roleHome } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { translator } from "@/lib/i18n";
import { localizeDigits } from "@/lib/settings-i18n";
import { getLocale } from "@/lib/i18n-server";
import { storeMode } from "@/lib/store";


const footerLinks = [
  { href: "/", label: "হোম" },
  { href: "/about", label: "আমাদের সম্পর্কে" },
  { href: "/academics", label: "একাডেমিক" },
  { href: "/academics/teachers", label: "শিক্ষকবৃন্দ" },
  { href: "/notices", label: "নোটিস বোর্ড" },
  { href: "/gallery", label: "গ্যালারি" },
  { href: "/admission", label: "অনলাইন ভর্তি" },
  { href: "/admission/track", label: "আবেদন ট্র্যাক করুন" },
  { href: "/contact", label: "যোগাযোগ" },
  { href: "/login", label: "পোর্টাল লগইন" },
];

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const [settings, session, locale] = await Promise.all([getSettings(), getSession(), getLocale()]);
  const t = translator(locale);
  const demo = storeMode() === "demo";

  const mark = monogram(settings.schoolName);

  return (
    <>
      <a href="#main-content" className="skip-link no-print">
        {t("মূল কনটেন্টে যান")}
      </a>
      <div className="ticker no-print" role="region" aria-label={t("সর্বশেষ ঘোষণা")}>
        <span className="ticker-badge">LIVE</span>
        <div className="ticker-track">
          <span className="ticker-inner">{settings.tickerText}</span>
        </div>
      </div>

      <header className="sticky top-0 z-50 px-2 pt-2 no-print sm:px-3 sm:pt-3">
        <div className="glass mx-auto flex max-w-[1220px] flex-wrap items-center gap-x-1.5 gap-y-2 rounded-3xl px-2 py-2 shadow-[var(--shadow)] min-[480px]:gap-x-2 sm:gap-x-3 sm:px-4">
          <Link href="/" className="flex min-w-0 flex-[1_1_148px] items-center gap-2 sm:gap-3" aria-label={t("{school} — হোম", { school: settings.schoolName })}>
            <span
              aria-hidden="true"
              className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-2xl text-sm font-bold text-white min-[480px]:h-[46px] min-[480px]:w-[46px] min-[480px]:text-base"
              style={{ background: "var(--grad)", fontFamily: "var(--font-en)" }}
            >
              {mark}
            </span>
            <span className="min-w-0 leading-tight">
              <span
                className="break-words text-[0.92rem] font-bold leading-tight min-[480px]:text-base sm:text-lg"
                style={{ fontFamily: "var(--font-en)" }}
              >
                {settings.schoolName}
              </span>
              <span className="muted hidden max-w-[180px] truncate text-xs font-semibold min-[480px]:block sm:max-w-[260px]">
                {settings.tagline}
              </span>
            </span>
          </Link>

          <nav className="ml-auto hidden min-[1025px]:block" aria-label={t("প্রধান ন্যাভিগেশন")}>
            <NavLinks />
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1 min-[480px]:gap-2 min-[1025px]:ml-0">
            <LazyCommandPalette />
            <LanguageToggle />
            <ThemeToggle />
            {session ? (
              <Link
                href={roleHome(session.role)}
                className="btn btn-primary btn-sm header-cta"
                aria-label={t("পোর্টাল")}
                title={t("পোর্টাল")}
              >
                <span aria-hidden="true" className="min-[480px]:hidden">◉</span>
                <span className="hidden min-[480px]:inline">{t("পোর্টাল")}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="btn btn-primary btn-sm header-cta"
                aria-label={t("লগইন")}
                title={t("লগইন")}
              >
                <span aria-hidden="true" className="min-[480px]:hidden">◉</span>
                <span className="hidden min-[480px]:inline">{t("লগইন")}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1220px] px-4 pb-28 pt-6 min-[1025px]:pb-16">{children}</main>

      <footer className="no-print px-3 pb-28 min-[1025px]:pb-8">
        <div
          className="mx-auto max-w-[1220px] rounded-[28px] px-6 py-10 text-slate-200"
          style={{ background: "linear-gradient(140deg,#0B1120,#16244a 60%,#0e3a4d)" }}
        >
          <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid place-items-center rounded-2xl font-bold text-white"
                  style={{ width: 46, height: 46, background: "var(--grad)", fontFamily: "var(--font-en)" }}
                >
                  {mark}
                </span>
                <div className="leading-tight">
                  <div className="text-lg font-bold text-white" style={{ fontFamily: "var(--font-en)" }}>
                    {settings.schoolName}
                  </div>
                  <div className="text-xs font-semibold text-slate-300">{settings.tagline}</div>
                </div>
              </div>
              <address className="mt-5 space-y-1 text-sm not-italic text-slate-300">
                <p>{settings.address}</p>
                <p>
                  {t("ফোন:")}{" "}
                  <a className="font-semibold text-white" href={`tel:${localizeDigits(settings.phone, "en").replace(/[^+\d]/g, "")}`}>
                    {loc(locale, settings.phone)}
                  </a>
                </p>
                <p>
                  {t("ইমেইল:")}{" "}
                  <a className="break-all font-semibold text-white" href={`mailto:${settings.email}`}>
                    {settings.email}
                  </a>
                </p>
              </address>
            </div>

            <nav aria-label={t("ফুটার লিংক")}>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">{t("দ্রুত লিংক")}</h2>
              <ul className="mt-4 grid grid-cols-1 gap-2 text-sm font-semibold">
                {footerLinks.slice(0, 5).map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} prefetch={true} className="text-slate-200 hover:text-white">
                      {t(link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label={t("ভর্তি ও পোর্টাল লিংক")}>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">{t("ভর্তি ও পোর্টাল")}</h2>
              <ul className="mt-4 grid grid-cols-1 gap-2 text-sm font-semibold">
                {footerLinks.slice(5).map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} prefetch={true} className="text-slate-200 hover:text-white">
                      {t(link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-5 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <p>
              {t("© {year} {school}। সর্বস্বত্ব সংরক্ষিত।", {
                year: yearNum(new Date().getFullYear(), locale),
                school: settings.schoolName,
              })}
            </p>
            <p className="font-semibold text-slate-300">Design &amp; Developed by Dhara Dev</p>
          </div>

          {demo ? (
            <p className="mt-4 rounded-2xl bg-white/5 px-4 py-3 text-sm text-slate-300">
              {t(
                "ডেমো মোড: ডাটাবেস সংযুক্ত নয়, তাই নমুনা তথ্য দেখানো হচ্ছে। প্রকৃত তথ্য ব্যবহারের আগে ডাটাবেস সংযোগ ও ডেমো পাসওয়ার্ড পরিবর্তন করতে হবে।",
              )}
            </p>
          ) : null}
        </div>
      </footer>

      <Dock />
      <LazyChatbot schoolName={settings.schoolName} />
    </>
  );
}
