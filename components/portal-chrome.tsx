"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PendingDot } from "@/components/chrome";
import { useT } from "@/components/locale";

/**
 * Portal tab navigation, split out of the big forms module so every
 * portal page does not download all form code just for the layout.
 */
export function PortalTabs({ items }: { items: { href: string; label: string }[] }) {
  const t = useT();
  const pathname = usePathname();
  // Longest matching href wins so /portal/student doesn't stay active on sub-pages.
  const activeHref = items
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label={t("পোর্টাল মেনু")} className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`chip ${item.href === activeHref ? "active" : ""}`}
          style={{ minHeight: 44 }}
          aria-current={item.href === activeHref ? "page" : undefined}
        >
          {t(item.label)}
          <PendingDot />
        </Link>
      ))}
    </nav>
  );
}
