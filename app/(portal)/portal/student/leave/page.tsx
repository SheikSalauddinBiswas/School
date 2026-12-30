import { redirect } from "next/navigation";
import { LeaveForm } from "@/components/forms-portal";
import { PageHead } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { LeaveList, NoProfile, SectionCard } from "../../_shared";

export default async function StudentLeavePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student/leave");
  const t = translator(await getLocale());
  const store = await getStore();
  const student = await store.getStudentByUserId(session.id);
  if (!student) return <NoProfile what="শিক্ষার্থী" />;

  const mine = (await store.listLeave()).filter((l) => l.userId === session.id);

  return (
    <div>
      <PageHead
        title={t("ছুটির আবেদন")}
        sub={t("অসুস্থতা বা জরুরি প্রয়োজনে ছুটির আবেদন করুন। সিদ্ধান্ত হলে এখানেই দেখতে পাবেন।")}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
        <SectionCard title={t("নতুন আবেদন")}>
          <LeaveForm />
        </SectionCard>
        <SectionCard title={t("আমার আবেদনসমূহ")}>
          <LeaveList items={mine} />
        </SectionCard>
      </div>
    </div>
  );
}
