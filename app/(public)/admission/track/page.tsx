import type { Metadata } from "next";
import Link from "next/link";
import { TrackForm } from "@/components/forms-public";
import { PageHead } from "@/components/ui";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("আবেদন ট্র্যাক করুন"),
    description: t(
      "ট্র্যাকিং আইডি ও অভিভাবকের ফোন নম্বর দিয়ে ভর্তি আবেদনের অবস্থা জানুন।",
    ),
  };
}

export default async function AdmissionTrackPage() {
  const t = translator(await getLocale());
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead
        title={t("আবেদন ট্র্যাক করুন")}
        sub={t(
          "আবেদন জমা দেওয়ার সময় পাওয়া ট্র্যাকিং আইডি ও অভিভাবকের ফোন নম্বর দিয়ে আবেদনের বর্তমান অবস্থা জানুন।",
        )}
      />
      <section aria-label={t("আবেদন ট্র্যাক ফর্ম")} className="card p-5 sm:p-7">
        <TrackForm />
      </section>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/admission" className="btn btn-primary">
          {t("নতুন আবেদন করুন")}
        </Link>
        <Link href="/contact" className="btn">
          {t("সাহায্য লাগলে যোগাযোগ করুন")}
        </Link>
      </div>
    </div>
  );
}
