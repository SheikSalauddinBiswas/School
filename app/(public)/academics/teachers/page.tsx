import type { Metadata } from "next";
import Link from "next/link";
import { TeachersFilter, type TeacherCardData } from "@/components/forms-public";
import { EmptyState, PageHead } from "@/components/ui";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("শিক্ষকবৃন্দ"),
    description: t("বিভাগ অনুযায়ী শিক্ষকদের তালিকা — নাম, পদবি ও বিভাগ দিয়ে খুঁজুন।"),
  };
}

export default async function TeachersPage() {
  const t = translator(await getLocale());
  const store = await getStore();
  const teachers = await store.listTeachers();

  const cards: TeacherCardData[] = (
    await Promise.all(
      teachers.map(async (teacher) => {
        const user = await store.findUserById(teacher.userId);
        if (!user) return null;
        return {
          id: teacher.id,
          name: user.name,
          designation: teacher.designation,
          department: teacher.department,
          employeeId: teacher.employeeId,
        };
      }),
    )
  ).filter((card): card is TeacherCardData => card !== null);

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
