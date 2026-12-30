import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, PageHead } from "@/components/ui";
import { bnDate, num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { locField } from "@/lib/content-i18n";
import { listCachedNotices } from "@/lib/public-data";
import type { NoticeCategory } from "@/lib/types";


export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("নোটিস বোর্ড"),
    description: t("পরীক্ষা, ছুটি, ভর্তি ও ইভেন্ট সংক্রান্ত সব অফিসিয়াল নোটিস।"),
  };
}

const CATEGORIES: { value: NoticeCategory | "ALL"; label: string }[] = [
  { value: "ALL", label: "সব নোটিস" },
  { value: "EXAM", label: "পরীক্ষা" },
  { value: "ADMISSION", label: "ভর্তি" },
  { value: "HOLIDAY", label: "ছুটি" },
  { value: "EVENT", label: "ইভেন্ট" },
  { value: "GENERAL", label: "সাধারণ" },
];

const CATEGORY_LABEL: Record<NoticeCategory, string> = {
  EXAM: "পরীক্ষা",
  HOLIDAY: "ছুটি",
  ADMISSION: "ভর্তি",
  EVENT: "ইভেন্ট",
  GENERAL: "সাধারণ",
};

export default async function NoticesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const locale = await getLocale();
  const t = translator(locale);
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const category = CATEGORIES.some((c) => c.value === params.category)
    ? (params.category as NoticeCategory | "ALL")
    : "ALL";

  const notices = await listCachedNotices();

  const shown = [...notices]
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.publishedAt.localeCompare(a.publishedAt);
    })
    .filter((notice) => category === "ALL" || notice.category === category)
    .filter(
      (notice) =>
        !query ||
        `${notice.title} ${notice.body} ${notice.titleEn} ${notice.bodyEn}`.toLowerCase().includes(query.toLowerCase()),
    );

  const categoryHref = (value: string) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (value !== "ALL") search.set("category", value);
    const suffix = search.toString();
    return suffix ? `/notices?${suffix}` : "/notices";
  };

  return (
    <div>
      <PageHead
        title={t("নোটিস বোর্ড")}
        sub={t(
          "পরীক্ষা, ছুটি, ভর্তি ও ইভেন্ট — সব অফিসিয়াল ঘোষণা এখানে। পিন করা নোটিস সবার উপরে থাকে।",
        )}
      />

      <form method="get" action="/notices" className="card mb-5 p-4 sm:p-5" role="search">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label className="label" htmlFor="notice-search">
              {t("নোটিস খুঁজুন")}
            </label>
            <input
              id="notice-search"
              name="q"
              type="search"
              className="input"
              defaultValue={query}
              placeholder={t("শিরোনাম বা বিষয় লিখুন…")}
            />
          </div>
          <div className="sm:w-52">
            <label className="label" htmlFor="notice-category">
              {t("বিভাগ")}
            </label>
            <select id="notice-category" name="category" className="select" defaultValue={category}>
              {CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {t(item.label)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button type="submit" className="btn btn-primary" style={{ minHeight: 48 }}>
              {t("খুঁজুন")}
            </button>
            {query || category !== "ALL" ? (
              <Link href="/notices" className="btn" style={{ minHeight: 48 }}>
                {t("মুছুন")}
              </Link>
            ) : null}
          </div>
        </div>
      </form>

      <div className="mb-6 flex gap-2 overflow-x-auto pb-2" aria-label={t("বিভাগ অনুযায়ী নোটিস")}>
        {CATEGORIES.map((item) => (
          <Link
            key={item.value}
            href={categoryHref(item.value)}
            className={`chip ${category === item.value ? "active" : ""}`}
            style={{ minHeight: 44 }}
            aria-current={category === item.value ? "page" : undefined}
          >
            {t(item.label)}
          </Link>
        ))}
      </div>

      <p className="muted mb-4 text-sm font-semibold" aria-live="polite">
        {t("{n}টি নোটিস দেখানো হচ্ছে", { n: num(shown.length, locale) })}
        {query ? t(" — “{query}” অনুসন্ধানের ফলাফল", { query }) : ""}
      </p>

      {shown.length === 0 ? (
        <EmptyState
          title={t("কোনো নোটিস পাওয়া যায়নি")}
          sub={t("অন্য শব্দ বা বিভাগ দিয়ে খুঁজে দেখুন।")}
          href="/notices"
          cta={t("সব নোটিস দেখুন")}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {shown.map((notice) => (
            <li key={notice.id}>
              <Link href={`/notices/${notice.id}`} className="card block h-full p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="blue">{t(CATEGORY_LABEL[notice.category])}</Badge>
                  {notice.pinned ? <Badge tone="amber">{t("📌 পিন করা")}</Badge> : null}
                  {notice.fileName ? <Badge tone="green">{t("সংযুক্তি আছে")}</Badge> : null}
                  <span className="muted ml-auto text-sm">{bnDate(notice.publishedAt, locale)}</span>
                </div>
                <h2 className="mt-3 text-lg font-bold">{locField(locale, notice, "title")}</h2>
                <p className="muted mt-2 line-clamp-3 text-sm leading-relaxed">{locField(locale, notice, "body")}</p>
                <span className="mt-4 inline-block font-bold" style={{ color: "#4f46e5" }}>
                  {t("বিস্তারিত পড়ুন →")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
