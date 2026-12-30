"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/components/locale";

export function ThemeToggle() {
  const t = useT();
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("cm_theme", next); } catch {}
    setDark(!dark);
  };
  return (
    <button className="icon-btn" onClick={toggle} aria-label={t("Dark / Light থিম বদলান")} title="Dark / Light">
      {dark ? "☀" : "◐"}
    </button>
  );
}

/** Instant tap feedback: the tapped nav item pulses while the page loads. */
export function PendingDot() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span aria-hidden="true" className="nav-pending-dot" />
  ) : null;
}

const navItems = [
  { href: "/", label: "হোম" },
  { href: "/about", label: "সম্পর্কে" },
  { href: "/academics", label: "একাডেমিক" },
  { href: "/notices", label: "নোটিস" },
  { href: "/gallery", label: "গ্যালারি" },
  { href: "/admission", label: "ভর্তি" },
  { href: "/contact", label: "যোগাযোগ" },
];

export function NavLinks() {
  const t = useT();
  const pathname = usePathname();
  return (
    <div className="nav-links flex items-center gap-1">
      {navItems.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            className="px-3 py-2 rounded-full font-semibold text-sm whitespace-nowrap"
            style={active
              ? { background: "var(--grad)", color: "#fff" }
              : { color: "var(--muted)" }}
            aria-current={active ? "page" : undefined}
          >
            {t(item.label)}
            <PendingDot />
          </Link>
        );
      })}
    </div>
  );
}

const dockItems = [
  { href: "/", label: "হোম", icon: "⌂" },
  { href: "/notices", label: "নোটিস", icon: "▤" },
  { href: "/admission", label: "ভর্তি", icon: "✎" },
  { href: "/gallery", label: "গ্যালারি", icon: "▦" },
  { href: "/portal", label: "পোর্টাল", icon: "◉" },
];

export function Dock() {
  const t = useT();
  const pathname = usePathname();
  return (
    <nav className="dock glass no-print" aria-label={t("মোবাইল ন্যাভিগেশন")}>
      {dockItems.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href}
            prefetch={item.href === "/portal" ? undefined : true}
            className={active ? "active" : ""}
            aria-current={active ? "page" : undefined}>
            <span style={{ fontSize: "1.18rem", lineHeight: 1 }} aria-hidden>{item.icon}</span>
            {t(item.label)}
            <PendingDot />
          </Link>
        );
      })}
    </nav>
  );
}

export function LogoutButton() {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn btn-sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
        router.push("/login");
        router.refresh();
      }}
    >
      {t("লগআউট")}
    </button>
  );
}
