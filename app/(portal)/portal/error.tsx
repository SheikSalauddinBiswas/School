"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useT } from "@/components/locale";

export default function PortalError({ error, reset }: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();
  useEffect(() => {
    console.error("[portal]", error);
  }, [error]);

  return (
    <div className="card p-8 text-center view-in">
      <div className="text-2xl font-bold">{t("কিছু একটা সমস্যা হয়েছে")}</div>
      <p className="muted mt-2 max-w-md mx-auto">
        {t("পেজটি লোড করা যায়নি। আপনার তথ্য নিরাপদ আছে — আবার চেষ্টা করুন, না হলে একটু পরে ফিরে আসুন।")}
      </p>
      {error.digest ? (
        <p className="muted mt-3 text-xs" dir="ltr">
          {t("ত্রুটি কোড")}: {error.digest}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-3 mt-5">
        <button type="button" className="btn btn-primary" onClick={() => reset()}>
          {t("আবার চেষ্টা করুন")}
        </button>
        <Link href="/portal" className="btn">{t("পোর্টালের হোমে যান")}</Link>
      </div>
    </div>
  );
}
