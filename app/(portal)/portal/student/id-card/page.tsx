import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/forms-portal";
import { PageHead } from "@/components/ui";
import { FlipIdCard } from "@/components/widgets";
import { getSession } from "@/lib/auth";
import { classLabel, getSettings, studentBundle } from "@/lib/data";
import { bnDate, num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard } from "../../_shared";

export default async function StudentIdCardPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student/id-card");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const student = await store.getStudentByUserId(session.id);
  if (!student) return <NoProfile what="শিক্ষার্থী" />;

  const [bundle, settings, user] = await Promise.all([
    studentBundle(student),
    getSettings(),
    store.findUserById(student.userId),
  ]);
  const name = user?.name ?? session.name;
  const cls = classLabel(bundle.classes, student.classId);

  const summary: [string, string][] = [
    [t("নাম"), name],
    [t("শিক্ষার্থী আইডি"), student.studentCode],
    [t("রেজিস্ট্রেশন নম্বর"), student.regNo],
    [t("শ্রেণি"), cls],
    [t("রোল"), num(student.rollNo, locale)],
    [t("রক্তের গ্রুপ"), student.bloodGroup ?? "—"],
    [t("জন্মতারিখ"), student.dateOfBirth ? bnDate(student.dateOfBirth, locale) : "—"],
    [t("অভিভাবক"), student.guardianName],
    [t("অভিভাবকের মোবাইল"), student.guardianPhone],
    [t("ইমেইল"), user?.email ?? session.email],
    [t("ঠিকানা"), student.address ?? "—"],
  ];

  return (
    <div>
      <PageHead
        title={t("ডিজিটাল আইডি কার্ড")}
        sub={t("কার্ডটিতে ক্লিক করলে পেছনের দিক (QR কোড ও জরুরি যোগাযোগ) দেখা যাবে।")}
      />

      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <div className="view-in">
          <FlipIdCard
            name={name}
            code={student.studentCode}
            classLabel={cls}
            roll={student.rollNo}
            blood={student.bloodGroup}
            guardianPhone={student.guardianPhone}
            schoolName={settings.schoolName}
          />
          <p className="muted text-sm text-center mt-3">
            {t("ক্যাম্পাসে প্রবেশ ও লাইব্রেরিতে এই কার্ডটি দেখান।")}
          </p>
        </div>

        <SectionCard title={t("প্রোফাইলের সারসংক্ষেপ")}>
          <dl className="space-y-2">
            {summary.map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2">
                <dt className="muted">{label}</dt>
                <dd className="font-semibold break-words text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("প্রোফাইল হালনাগাদ করুন")}>
          <ProfileForm
            initial={{
              name,
              phone: user?.phone ?? "",
              address: student.address ?? "",
            }}
          />
        </SectionCard>
      </div>
    </div>
  );
}
