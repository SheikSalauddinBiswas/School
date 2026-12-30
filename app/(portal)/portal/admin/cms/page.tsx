import { redirect } from "next/navigation";
import { CmsForms } from "@/components/forms-portal";
import { PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { SectionCard, sortNotices } from "../../_shared";
import { loc, locField } from "@/lib/content-i18n";

export default async function AdminCmsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/cms");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const [settings, notices, gallery, events, classes, subjects, exams] =
    await Promise.all([
      store.getSettings(),
      store.listNotices(),
      store.listGallery(),
      store.listEvents(),
      store.listClasses(),
      store.listSubjects(),
      store.listExams(),
    ]);

  return (
    <div>
      <PageHead
        title={t("ওয়েবসাইট CMS")}
        sub={t("প্রতিষ্ঠানের তথ্য, নোটিস, গ্যালারি, ইভেন্ট এবং শ্রেণি/বিষয়/পরীক্ষা এখান থেকে হালনাগাদ করুন — সংরক্ষণ করলেই পাবলিক ওয়েবসাইটে দেখা যাবে।")}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label={t("প্রতিষ্ঠান")} value={settings.schoolName}
          hint={settings.admissionOpen ? t("অনলাইন ভর্তি চালু") : t("অনলাইন ভর্তি বন্ধ")} />
        <StatCard label={t("নোটিস")} value={num(notices.length, locale)} />
        <StatCard label={t("গ্যালারির ছবি")} value={num(gallery.length, locale)} />
        <StatCard label={t("ইভেন্ট")} value={num(events.length, locale)} />
      </div>

      <SectionCard title={t("কনটেন্ট ব্যবস্থাপনা")}>
        <CmsForms
          settings={settings}
          notices={sortNotices(notices)}
          gallery={gallery}
          events={[...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt))}
          academics={{
            classes: [...classes]
              .sort((a, b) => a.level - b.level)
              .map((c) => ({ id: c.id, label: classLabel(classes, c.id, locale) })),
            subjects: subjects.map((sub) => ({
              id: sub.id, label: `${locField(locale, sub, "name")} (${sub.code})`,
            })),
            exams: exams.map((x) => ({
              id: x.id, label: `${locField(locale, x, "name")} — ${locField(locale, x, "term")} ${loc(locale, String(x.year))}`,
            })),
          }}
        />
      </SectionCard>
    </div>
  );
}
