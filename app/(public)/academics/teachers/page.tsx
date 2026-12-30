import type { Metadata } from "next";
import Link from "next/link";
import { TeachersFilter, type TeacherCardData } from "@/components/forms-public";
import { EmptyState, PageHead } from "@/components/ui";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { loc } from "@/lib/content-i18n";
import { listCachedTeacherCards } from "@/lib/public-data";


export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("শিক্ষকবৃন্দ"),
    description: t("বিভাগ অনুযায়ী শিক্ষকদের তালিকা — নাম, পদবি ও বিভাগ দিয়ে খুঁজুন।"),
  };
}

export default async function TeachersPage() {
  const locale = await getLocale();
  const t = translator(locale);
  const teachers = await listCachedTeacherCards();
  const cards: TeacherCardData[] = teachers
    .filter((teacher) => teacher.name)
    .map((teacher) => ({
      id: teacher.id,
      name: loc(locale, teacher.name, teacher.nameEn),
      designation: loc(locale, teacher.designation, teacher.designationEn),
      department: loc(locale, teacher.department, teacher.departmentEn),
      employeeId: teacher.employeeId,
    }));

  return (
    <div>
      <PageHead
        title={t("শিক্ষকবৃন্দ")}
        sub={t("অভিজ্ঞ ও প্রশিক্ষিত শিক্ষকমণ্ডলী — নাম বা বিভাগ দিয়ে খুঁজে নিন।")}
      />
      {cards.length === 0 ? (
        <EmptyState
          title={t("শিক্ষকের তথ্য এখনো যোগ হয়নি")}
          sub={t("তথ্যের জন্য অফিসে যোগাযোগ করুন।")}
          href="/contact"
          cta={t("যোগাযোগ করুন")}
        />
      ) : (
        <TeachersFilter teachers={cards} />
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/academics" className="btn">
          {t("← একাডেমিক পেজে ফিরুন")}
        </Link>
        <Link href="/admission" className="btn btn-primary">
          {t("ভর্তি আবেদন করুন")}
        </Link>
      </div>
    </div>
  );
}
