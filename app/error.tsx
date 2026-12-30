"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useT } from "@/components/locale";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();

  useEffect(() => {
    console.error("[app-error]", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1220px] items-center justify-center px-4 py-16">
      <section aria-label={t("ত্রুটি")} className="card view-in w-full max-w-lg p-8 text-center sm:p-10">
        <div aria-hidden="true" className="text-5xl">
          ⚠️
        </div>
        <h1 className="mt-4 text-2xl font-bold">{t("কিছু একটা ঠিকমতো হয়নি")}</h1>
        <p className="muted mx-auto mt-2 max-w-sm">
          {t(
            "সাময়িক সমস্যার কারণে পেজটি লোড করা যায়নি। আবার চেষ্টা করুন — সমস্যা থাকলে অফিসে যোগাযোগ করুন।",
          )}
        </p>
        {error.digest ? (
          <p className="muted mt-3 text-xs" style={{ fontFamily: "var(--font-en)" }}>
            Error ID: {error.digest}
          </p>
        ) : null}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn btn-primary" onClick={reset}>
            {t("আবার চেষ্টা করুন")}
          </button>
          <Link href="/" className="btn">
            {t("হোমে ফিরুন")}
          </Link>
        </div>
      </section>
    </main>
  );
}
