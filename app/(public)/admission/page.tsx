import type { Metadata } from "next";
import Link from "next/link";
import { AdmissionForm } from "@/components/forms-public";
import { Badge, PageHead } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { num, taka } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { loc } from "@/lib/content-i18n";
import { listCachedClasses } from "@/lib/public-data";


export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("অনলাইন ভর্তি আবেদন"),
    description: t(
      "ছয়টি সহজ ধাপে অনলাইনে ভর্তি আবেদন করুন এবং ট্র্যাকিং আইডি দিয়ে অবস্থা জানুন।",
    ),
  };
}

const FALLBACK_CLASSES = [
  "ষষ্ঠ শ্রেণি",
  "সপ্তম শ্রেণি",
  "অষ্টম শ্রেণি",
  "নবম শ্রেণি",
  "দশম শ্রেণি",
  "একাদশ শ্রেণি",
];

const STEPS = [
  "শিক্ষার্থীর তথ্য ও আবেদনকৃত শ্রেণি",
  "অভিভাবকের নাম ও সচল মোবাইল নম্বর",
  "পূর্বের প্রতিষ্ঠান ও ফলাফল (থাকলে)",
  "পাসপোর্ট সাইজ ছবি বাছাই",
  "আবেদন ফি পরিশোধ (সিমুলেটেড)",
  "তথ্য যাচাই করে জমা — ট্র্যাকিং আইডি পাবেন",
];

export default async function AdmissionPage() {
  const locale = await getLocale();
  const t = translator(locale);
  const [settings, classes] = await Promise.all([getSettings(), listCachedClasses()]);

  const classOptions = Array.from(
    new Set(
      [...classes].sort((a, b) => a.level - b.level).map((classRoom) => loc(locale, classRoom.name, classRoom.nameEn)),
    ),
  );
  const options = classOptions.length > 0 ? classOptions : FALLBACK_CLASSES.map((c) => loc(locale, c));

  return (
    <div>
      <PageHead
        title={t("অনলাইন ভর্তি আবেদন")}
        sub={t(
          "{school}-এ ভর্তির আবেদন এখন সম্পূর্ণ অনলাইনে। আবেদন ফি {fee} (সিমুলেটেড পেমেন্ট), মাসিক ফি {monthly} থেকে শুরু।",
          {
            school: settings.schoolName,
            fee: taka(500, locale),
            monthly: taka(settings.monthlyFeeDefault, locale),
          },
        )}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="order-2 space-y-4 lg:order-1">
          <section aria-label={t("আবেদনের ধাপসমূহ")} className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{t("কীভাবে আবেদন করবেন")}</h2>
              <Badge tone={settings.admissionOpen ? "green" : "amber"}>
                {settings.admissionOpen ? t("ভর্তি চলছে") : t("ভর্তি বন্ধ")}
              </Badge>
            </div>
            <ol className="mt-4 space-y-3">
              {STEPS.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="grid shrink-0 place-items-center rounded-full text-sm font-bold text-white"
                    style={{ width: 28, height: 28, background: "var(--grad)" }}
                  >
                    {num(index + 1, locale)}
                  </span>
                  <span className="font-semibold">{t(step)}</span>
                </li>
              ))}
            </ol>
            <p className="muted mt-5 text-sm leading-relaxed">
              {t(
                "জমা দেওয়ার পর একটি ট্র্যাকিং আইডি পাবেন। সেই আইডি ও অভিভাবকের ফোন নম্বর দিয়ে যেকোনো সময় আবেদনের অবস্থা জানা যাবে।",
              )}
            </p>
            <Link href="/admission/track" className="btn mt-4 w-full">
              {t("আগের আবেদন ট্র্যাক করুন")}
            </Link>
          </section>

          <section aria-label={t("প্রয়োজনীয় কাগজপত্র")} className="card p-5 sm:p-6">
            <h2 className="text-lg font-bold">{t("ভর্তি নিশ্চিতের সময় লাগবে")}</h2>
            <ul className="muted mt-3 list-disc space-y-2 pl-5 text-sm font-semibold">
              <li>{t("জন্ম নিবন্ধন সনদের ফটোকপি")}</li>
              <li>{t("পূর্বের প্রতিষ্ঠানের ছাড়পত্র (প্রযোজ্য ক্ষেত্রে)")}</li>
              <li>{t("সর্বশেষ পরীক্ষার মার্কশিট")}</li>
              <li>{t("পাসপোর্ট সাইজ ছবি (২ কপি)")}</li>
              <li>{t("অভিভাবকের জাতীয় পরিচয়পত্রের ফটোকপি")}</li>
            </ul>
            <p className="muted mt-4 text-sm">
              {t("প্রশ্ন থাকলে")}{" "}
              <Link href="/contact" className="font-bold underline">
                {t("যোগাযোগ করুন")}
              </Link>{" "}
              {t("অথবা ফোন করুন {phone} নম্বরে।", { phone: loc(locale, settings.phone) })}
            </p>
          </section>
        </aside>

        <section aria-label={t("ভর্তি আবেদন ফর্ম")} className="card order-1 p-5 sm:p-7 lg:order-2">
          <AdmissionForm
            schoolName={settings.schoolName}
            admissionOpen={settings.admissionOpen}
            classOptions={options}
          />
        </section>
      </div>
    </div>
  );
}
