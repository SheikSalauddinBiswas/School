import type { Metadata } from "next";
import Link from "next/link";
import { AdmissionForm } from "@/components/forms-public";
import { Badge, PageHead } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { taka } from "@/lib/format";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "অনলাইন ভর্তি আবেদন",
  description: "ছয়টি সহজ ধাপে অনলাইনে ভর্তি আবেদন করুন এবং ট্র্যাকিং আইডি দিয়ে অবস্থা জানুন।",
};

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
  const store = await getStore();
  const [settings, classes] = await Promise.all([getSettings(), store.listClasses()]);

  const classOptions = Array.from(
    new Set(
      [...classes].sort((a, b) => a.level - b.level).map((classRoom) => classRoom.name),
    ),
  );
  const options = classOptions.length > 0 ? classOptions : FALLBACK_CLASSES;

  return (
    <div>
      <PageHead
        title="অনলাইন ভর্তি আবেদন"
        sub={`${settings.schoolName}-এ ভর্তির আবেদন এখন সম্পূর্ণ অনলাইনে। আবেদন ফি ${taka(500)} (সিমুলেটেড পেমেন্ট), মাসিক ফি ${taka(settings.monthlyFeeDefault)} থেকে শুরু।`}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <aside className="order-2 space-y-4 lg:order-1">
          <section aria-label="আবেদনের ধাপসমূহ" className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">কীভাবে আবেদন করবেন</h2>
              <Badge tone={settings.admissionOpen ? "green" : "amber"}>
                {settings.admissionOpen ? "ভর্তি চলছে" : "ভর্তি বন্ধ"}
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
                    {(index + 1).toLocaleString("bn-BD")}
                  </span>
                  <span className="font-semibold">{step}</span>
                </li>
              ))}
            </ol>
            <p className="muted mt-5 text-sm leading-relaxed">
              জমা দেওয়ার পর একটি ট্র্যাকিং আইডি পাবেন। সেই আইডি ও অভিভাবকের ফোন নম্বর দিয়ে যেকোনো
              সময় আবেদনের অবস্থা জানা যাবে।
            </p>
            <Link href="/admission/track" className="btn mt-4 w-full">
              আগের আবেদন ট্র্যাক করুন
            </Link>
          </section>

          <section aria-label="প্রয়োজনীয় কাগজপত্র" className="card p-5 sm:p-6">
            <h2 className="text-lg font-bold">ভর্তি নিশ্চিতের সময় লাগবে</h2>
            <ul className="muted mt-3 list-disc space-y-2 pl-5 text-sm font-semibold">
              <li>জন্ম নিবন্ধন সনদের ফটোকপি</li>
              <li>পূর্বের প্রতিষ্ঠানের ছাড়পত্র (প্রযোজ্য ক্ষেত্রে)</li>
              <li>সর্বশেষ পরীক্ষার মার্কশিট</li>
              <li>পাসপোর্ট সাইজ ছবি (২ কপি)</li>
              <li>অভিভাবকের জাতীয় পরিচয়পত্রের ফটোকপি</li>
            </ul>
            <p className="muted mt-4 text-sm">
              প্রশ্ন থাকলে{" "}
              <Link href="/contact" className="font-bold underline">
                যোগাযোগ করুন
              </Link>{" "}
              অথবা ফোন করুন {settings.phone} নম্বরে।
            </p>
          </section>
        </aside>

        <section aria-label="ভর্তি আবেদন ফর্ম" className="card order-1 p-5 sm:p-7 lg:order-2">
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
