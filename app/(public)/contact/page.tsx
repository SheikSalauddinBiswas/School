import type { Metadata } from "next";
import { ContactForm } from "@/components/forms-public";
import { PageHead } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { translator } from "@/lib/i18n";
import { localizeDigits } from "@/lib/settings-i18n";
import { loc } from "@/lib/content-i18n";
import { getLocale } from "@/lib/i18n-server";


export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("যোগাযোগ"),
    description: t("ঠিকানা, ফোন, ইমেইল ও হটলাইন — অথবা অনলাইনে বার্তা পাঠান।"),
  };
}

export default async function ContactPage() {
  const locale = await getLocale();
  const t = translator(locale);
  const settings = await getSettings();
  const telHref = `tel:${localizeDigits(settings.phone, "en").replace(/[^+\d]/g, "")}`;

  const cards = [
    {
      icon: "📍",
      title: "ঠিকানা",
      lines: [settings.address],
      action: null as null | { href: string; label: string },
    },
    {
      icon: "📞",
      title: "ফোন / হটলাইন",
      lines: [loc(locale, settings.phone), "রবিবার–বৃহস্পতিবার, সকাল ৯টা – বিকেল ৪টা"],
      action: { href: telHref, label: "এখনই কল করুন" },
    },
    {
      icon: "✉️",
      title: "ইমেইল",
      lines: [settings.email, "সাধারণত ১ কর্মদিবসের মধ্যে উত্তর দেওয়া হয়"],
      action: { href: `mailto:${settings.email}`, label: "ইমেইল পাঠান" },
    },
    {
      icon: "🕘",
      title: "অফিস সময়",
      lines: ["রবিবার–বৃহস্পতিবার: সকাল ৯টা – বিকেল ৪টা", "শুক্র–শনি: সাপ্তাহিক ছুটি"],
      action: null,
    },
  ];

  return (
    <div>
      <PageHead
        title={t("যোগাযোগ করুন")}
        sub={t(
          "ভর্তি, ফি, রুটিন বা যেকোনো তথ্যের জন্য ফোন, ইমেইল অথবা নিচের ফর্মে বার্তা পাঠান।",
        )}
      />

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.title} className="card p-5">
            <div aria-hidden="true" className="text-3xl">
              {card.icon}
            </div>
            <h2 className="mt-3 font-bold">{t(card.title)}</h2>
            {card.lines.map((line) => (
              <p key={line} className="muted mt-1 text-sm font-semibold">
                {t(line)}
              </p>
            ))}
            {card.action ? (
              <a href={card.action.href} className="btn btn-sm mt-4">
                {t(card.action.label)}
              </a>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section
          aria-label={t("ক্যাম্পাসের অবস্থান")}
          className="card relative min-h-[340px] overflow-hidden p-6"
          style={{
            background:
              "linear-gradient(150deg, rgba(14,165,233,.16), rgba(99,102,241,.14) 55%, rgba(16,185,129,.16))",
          }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          />
          <div className="relative">
            <h2 className="text-2xl font-bold">
              <span className="grad-text">{t("ক্যাম্পাসের অবস্থান")}</span>
            </h2>
            <p className="muted mt-2 max-w-sm font-semibold">{settings.address}</p>
            <div className="mt-10 flex justify-center" aria-hidden="true">
              <div className="relative text-center">
                <span
                  className="mx-auto grid place-items-center rounded-full text-2xl text-white shadow-[var(--shadow)]"
                  style={{ width: 72, height: 72, background: "var(--grad)" }}
                >
                  📍
                </span>
                <span
                  className="absolute left-1/2 top-full mt-2 max-w-[240px] -translate-x-1/2 truncate whitespace-nowrap rounded-full px-4 py-1 text-sm font-bold text-white sm:max-w-none"
                  style={{ background: "#0B1120" }}
                >
                  {settings.schoolName}
                </span>
              </div>
            </div>
            <p className="muted mx-auto mt-16 max-w-md text-center text-sm">
              {t(
                "কলেজ রোডের প্রধান ফটক দিয়ে প্রবেশ করুন। অভিভাবকদের জন্য অফিস কক্ষ মূল ভবনের নিচতলায়। দিকনির্দেশনার জন্য হটলাইনে কল করুন: {phone}",
                { phone: loc(locale, settings.phone) },
              )}
            </p>
          </div>
        </section>

        <section aria-label={t("বার্তা পাঠান")} className="card p-5 sm:p-7">
          <h2 className="mb-1 text-2xl font-bold">{t("বার্তা পাঠান")}</h2>
          <p className="muted mb-5 text-sm">
            {t("ফর্মটি পূরণ করে পাঠান — অফিস থেকে আপনার ইমেইল বা ফোনে যোগাযোগ করা হবে।")}
          </p>
          <ContactForm />
        </section>
      </div>
    </div>
  );
}
