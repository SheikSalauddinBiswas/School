import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { Badge } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { bnDate } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import type { NoticeCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const CATEGORY_LABEL: Record<NoticeCategory, string> = {
  EXAM: "পরীক্ষা",
  HOLIDAY: "ছুটি",
  ADMISSION: "ভর্তি",
  EVENT: "ইভেন্ট",
  GENERAL: "সাধারণ",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const t = translator(await getLocale());
  const store = await getStore();
  const notice = await store.getNotice(id);
  if (!notice) return { title: t("নোটিস পাওয়া যায়নি") };
  return {
    title: notice.title,
    description: notice.body.slice(0, 160),
    openGraph: {
      type: "article",
      title: notice.title,
      description: notice.body.slice(0, 160),
      publishedTime: notice.publishedAt,
    },
  };
}

export default async function NoticeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const [notice, settings, allNotices] = await Promise.all([
    store.getNotice(id),
    getSettings(),
    store.listNotices(),
  ]);
  if (!notice) notFound();

  const related = allNotices
    .filter((item) => item.id !== notice.id && item.category === notice.category)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 3);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/notices" className="btn btn-sm">
          {t("← সব নোটিসে ফিরুন")}
        </Link>
        <PrintButton label={t("নোটিস প্রিন্ট / PDF")} />
      </div>

      <article className="card view-in p-6 sm:p-8">
        <header className="border-b pb-5 text-center" style={{ borderColor: "var(--border)" }}>
          <div className="text-xl font-bold" style={{ fontFamily: "var(--font-en)" }}>
            {settings.schoolName}
          </div>
          <div className="muted mt-1 text-sm font-semibold">
            {settings.address} · {settings.phone}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Badge tone="blue">{t(CATEGORY_LABEL[notice.category])}</Badge>
            {notice.pinned ? <Badge tone="amber">{t("📌 পিন করা নোটিস")}</Badge> : null}
            <span className="muted text-sm font-semibold">
              {t("প্রকাশ: {date}", { date: bnDate(notice.publishedAt, locale) })}
            </span>
          </div>
        </header>

        <h1 className="mt-6 text-2xl font-bold leading-snug sm:text-3xl">{notice.title}</h1>
        <div className="mt-4 space-y-4 leading-relaxed">
          {notice.body.split(/\n+/).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>

        {notice.fileName ? (
          <p className="mt-6 rounded-2xl px-4 py-3 text-sm font-semibold" style={{ background: "var(--chip)" }}>
            {t("📎 সংযুক্ত ফাইল:")}{" "}
            <span style={{ fontFamily: "var(--font-en)" }}>{notice.fileName}</span>
            <span className="muted block font-normal">
              {t("সংযুক্তির কপি পেতে অফিসে যোগাযোগ করুন অথবা পোর্টালে লগইন করুন।")}
            </span>
          </p>
        ) : null}

        <footer className="mt-8 border-t pt-5" style={{ borderColor: "var(--border)" }}>
          <p className="font-bold">{settings.principalName}</p>
          <p className="muted text-sm font-semibold">
            {t("অধ্যক্ষ, {school}", { school: settings.schoolName })}
          </p>
        </footer>
      </article>

      {related.length > 0 ? (
        <section aria-label={t("একই বিভাগের অন্য নোটিস")} className="no-print mt-10">
          <h2 className="mb-4 text-2xl font-bold">
            <span className="grad-text">{t("একই বিভাগের অন্য নোটিস")}</span>
          </h2>
          <ul className="grid gap-4 sm:grid-cols-3">
            {related.map((item) => (
              <li key={item.id}>
                <Link href={`/notices/${item.id}`} className="card block h-full p-5">
                  <span className="muted text-sm">{bnDate(item.publishedAt, locale)}</span>
                  <h3 className="mt-2 font-bold">{item.title}</h3>
                  <span className="mt-3 inline-block font-bold" style={{ color: "#4f46e5" }}>
                    {t("পড়ুন →")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
