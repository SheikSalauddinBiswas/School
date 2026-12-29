import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "পেজ পাওয়া যায়নি",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1220px] items-center justify-center px-4 py-16">
      <section aria-label="পেজ পাওয়া যায়নি" className="card view-in w-full max-w-lg p-8 text-center sm:p-10">
        <div className="text-6xl font-bold" style={{ fontFamily: "var(--font-en)" }}>
          <span className="grad-text">404</span>
        </div>
        <h1 className="mt-4 text-2xl font-bold">দুঃখিত, এই পেজটি পাওয়া যায়নি</h1>
        <p className="muted mx-auto mt-2 max-w-sm">
          লিংকটি হয়তো বদলে গেছে অথবা পেজটি সরিয়ে ফেলা হয়েছে। নিচের লিংক থেকে আবার শুরু করুন।
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-primary">
            হোমে ফিরুন
          </Link>
          <Link href="/notices" className="btn">
            নোটিস দেখুন
          </Link>
          <Link href="/contact" className="btn">
            যোগাযোগ করুন
          </Link>
        </div>
      </section>
    </main>
  );
}
