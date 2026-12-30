import Link from "next/link";
import type { ReactNode } from "react";
import { num } from "@/lib/format";
import { tr, type Locale } from "@/lib/i18n";

export function PageHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-6 view-in">
      <h1 className="text-3xl md:text-4xl font-bold break-words">
        <span className="grad-text">{title}</span>
      </h1>
      {sub ? <p className="muted mt-2 max-w-2xl">{sub}</p> : null}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-5">
      <div className="muted text-sm font-semibold">{label}</div>
      <div className="text-3xl font-bold mt-1 break-words" style={{ fontFamily: "var(--font-en)" }}>{value}</div>
      {hint ? <div className="muted text-sm mt-1">{hint}</div> : null}
    </div>
  );
}

export function Badge({ tone, children }: { tone: "green" | "red" | "amber" | "blue"; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function statusBadge(status: string, locale: Locale = "bn") {
  const map: Record<string, ["green" | "red" | "amber" | "blue", string]> = {
    PAID: ["green", "পরিশোধিত"], DUE: ["red", "বকেয়া"], OVERDUE: ["red", "বকেয়া"],
    WAIVED: ["blue", "মওকুফ"], PRESENT: ["green", "উপস্থিত"], ABSENT: ["red", "অনুপস্থিত"],
    LATE: ["amber", "দেরি"], PENDING: ["amber", "অপেক্ষমাণ"], APPROVED: ["green", "অনুমোদিত"],
    REJECTED: ["red", "প্রত্যাখ্যাত"], SHORTLISTED: ["blue", "শর্টলিস্ট"],
  };
  const [tone, label] = map[status] ?? ["blue", status];
  return <Badge tone={tone}>{tr(locale, label)}</Badge>;
}

export function EmptyState({ title, sub, href, cta }: {
  title: string; sub?: string; href?: string; cta?: string;
}) {
  return (
    <div className="card p-8 text-center">
      <div className="text-xl font-bold">{title}</div>
      {sub ? <p className="muted mt-2">{sub}</p> : null}
      {href && cta ? (
        <Link href={href} className="btn btn-primary mt-4">{cta}</Link>
      ) : null}
    </div>
  );
}

export function Donut({ pct, label, locale = "bn" }: { pct: number; label: string; locale?: Locale }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-4">
      <svg width="130" height="130" viewBox="0 0 130 130" role="img" aria-label={`${label} ${num(pct, locale)}%`}>
        <circle cx="65" cy="65" r={r} fill="none" stroke="var(--chip)" strokeWidth="14" />
        <circle
          cx="65" cy="65" r={r} fill="none" stroke="url(#donutGrad)" strokeWidth="14"
          strokeLinecap="round" strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(100, Math.max(0, pct))) / 100}
          transform="rotate(-90 65 65)"
        />
        <defs>
          <linearGradient id="donutGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="55%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
        <text x="65" y="72" textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--text)">
          {num(pct, locale)}%
        </text>
      </svg>
      <div>
        <div className="font-bold">{label}</div>
        <div className="muted text-sm">{tr(locale, "সাম্প্রতিক রেকর্ড অনুযায়ী")}</div>
      </div>
    </div>
  );
}

export function BarChart({ data, locale = "bn" }: { data: { label: string; value: number; max?: number }[]; locale?: Locale }) {
  const max = Math.max(1, ...data.map((d) => d.max ?? d.value));
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="flex justify-between text-sm font-semibold">
            <span className="truncate pr-2">{d.label}</span>
            <span>{num(d.value, locale)}</span>
          </div>
          <div className="h-3 rounded-full mt-1" style={{ background: "var(--chip)" }}>
            <div
              className="h-3 rounded-full"
              style={{ width: `${Math.min(100, (d.value / max) * 100)}%`, background: "var(--grad)" }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}


/** Brand monogram derived from the institution name (fallback "CM").
 *  "CampusMark" -> "CM" (camel humps), "Nova School" -> "NS". */
export function monogram(name: string): string {
  const words = (name ?? "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length >= 2) {
    return words.slice(0, 2).map((w) => [...w].find((c) => /[\p{L}\p{N}]/u.test(c)) ?? "").join("").toUpperCase() || "CM";
  }
  const word = words[0] ?? "";
  const capitals = [...word].filter((c) => c === c.toUpperCase() && c !== c.toLowerCase());
  if (capitals.length >= 2) return capitals.slice(0, 2).join("");
  const letters = [...word].filter((c) => /[\p{L}\p{N}]/u.test(c));
  return letters.slice(0, 2).join("").toUpperCase() || "CM";
}
