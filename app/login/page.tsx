import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/chrome";
import { LoginForm, type DemoAccount } from "@/components/forms-public";
import { monogram } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { isDemoMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "পোর্টাল লগইন",
  description: "শিক্ষার্থী, শিক্ষক, অভিভাবক ও অ্যাডমিন পোর্টালে নিরাপদে লগইন করুন।",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [session, settings, params] = await Promise.all([
    getSession(),
    getSettings(),
    searchParams,
  ]);
  if (session) redirect("/portal");

  // Demo one-click accounts exist only in demo mode (no DATABASE_URL);
  // defined server-side so passwords never ship in the client bundle
  // of a real deployment.
  const demoAccounts: DemoAccount[] | undefined =
    isDemoMode()
      ? [
          { role: "অ্যাডমিন", email: "admin@campusmark.edu", password: "admin123" },
          { role: "শিক্ষক", email: "teacher@campusmark.edu", password: "teacher123" },
          { role: "শিক্ষার্থী", email: "student@campusmark.edu", password: "student123" },
          { role: "অভিভাবক", email: "guardian@campusmark.edu", password: "guardian123" },
        ]
      : undefined;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1220px] flex-col px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="btn btn-sm">
          ← হোমে ফিরুন
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 items-center justify-center py-10">
        <section
          aria-label="পোর্টাল লগইন"
          className="glass view-in w-full max-w-md rounded-[28px] p-6 shadow-[var(--shadow)] sm:p-8"
        >
          <div className="text-center">
            <span
              aria-hidden="true"
              className="mx-auto grid place-items-center rounded-[24px] text-xl font-bold text-white"
              style={{ width: 72, height: 72, background: "var(--grad)", fontFamily: "var(--font-en)" }}
            >
              {monogram(settings.schoolName)}
            </span>
            <h1 className="mt-4 text-2xl font-bold" style={{ fontFamily: "var(--font-en)" }}>
              {settings.schoolName}
            </h1>
            <p className="muted mt-1 text-sm font-semibold">{settings.tagline}</p>
            <h2 className="mt-5 text-xl font-bold">
              <span className="grad-text">পোর্টালে লগইন করুন</span>
            </h2>
            <p className="muted mt-1 text-sm">
              শিক্ষার্থী, শিক্ষক, অভিভাবক ও অ্যাডমিন — সবার জন্য একটাই নিরাপদ লগইন।
            </p>
          </div>

          <div className="mt-6">
            <LoginForm next={params.next} demoAccounts={demoAccounts} />
          </div>

          <p className="muted mt-6 text-center text-sm">
            নতুন শিক্ষার্থী?{" "}
            <Link href="/admission" className="font-bold underline">
              অনলাইনে ভর্তি আবেদন করুন
            </Link>
          </p>
        </section>
      </div>

      <footer className="pb-2 text-center text-sm">
        <p className="muted">
          © {new Date().getFullYear()} {settings.schoolName} · Design &amp; Developed by Dhara Dev
        </p>
      </footer>
    </main>
  );
}
