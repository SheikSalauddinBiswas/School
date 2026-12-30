import { redirect } from "next/navigation";
import { LeaveForm } from "@/components/forms-portal";
import { PageHead } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { LeaveList, NoProfile, RoutineTable, SectionCard, subjectName } from "../../_shared";

export default async function TeacherLeavePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/teacher/leave");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const teacher = await store.getTeacherByUserId(session.id);
  if (!teacher) return <NoProfile what="শিক্ষক" />;

  const [classes, subjects, leave] = await Promise.all([
    store.listClasses(),
    store.listSubjects(),
    store.listLeave(),
  ]);
  const mine = leave.filter((l) => l.userId === session.id);
  const ownClasses = classes.filter((c) => teacher.classIds.includes(c.id));
  const ownSubjects = subjects.filter((s) => teacher.subjectIds.includes(s.id));

  return (
    <div>
      <PageHead
        title={t("ছুটি ও আমার সময়সূচি")}
        sub={t("ছুটির আবেদন করুন এবং আপনার শ্রেণি ও বিষয়ের সময়সূচি দেখুন।")}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
        <SectionCard title={t("ছুটির আবেদন")}>
          <LeaveForm />
        </SectionCard>
        <SectionCard title={t("আমার আবেদনসমূহ")}>
          <LeaveList items={mine} />
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("আমার ক্লাসের সময়সূচি")}>
          {ownClasses.length === 0 ? (
            <p className="muted">
              {t("আপনার নামে কোনো শ্রেণি বরাদ্দ নেই। অ্যাডমিনকে শ্রেণি বরাদ্দ করতে বলুন।")}
            </p>
          ) : (
            <div className="space-y-5">
              <div className="table-wrap">
                <table className="data" style={{ minWidth: 420 }}>
                  <thead>
                    <tr><th>{t("শ্রেণি")}</th><th>{t("কক্ষ")}</th><th>{t("আমার বিষয়")}</th><th>{t("ভূমিকা")}</th></tr>
                  </thead>
                  <tbody>
                    {ownClasses.map((c) => (
                      <tr key={c.id}>
                        <td className="font-semibold">{classLabel(classes, c.id, locale)}</td>
                        <td>{c.room ?? "—"}</td>
                        <td>
                          {ownSubjects.length
                            ? ownSubjects.map((s) => subjectName(subjects, s.id, locale)).join(", ")
                            : t("বরাদ্দ নেই")}
                        </td>
                        <td>
                          {c.classTeacherId === teacher.id ? (
                            <span className="badge badge-green">{t("শ্রেণি শিক্ষক")}</span>
                          ) : (
                            <span className="badge badge-blue">{t("বিষয় শিক্ষক")}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h3 className="font-bold mb-3">{t("আজকের পিরিয়ড রুটিন")}</h3>
                <RoutineTable subjects={ownSubjects.length ? ownSubjects : subjects} />
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
