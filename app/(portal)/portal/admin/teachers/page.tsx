import { redirect } from "next/navigation";
import {
  ResetPasswordButton, TeacherAssignForm, TeacherCreateForm,
} from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { bnDate, num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { SectionCard, subjectName } from "../../_shared";
import { loc, locField, locName } from "@/lib/content-i18n";

export default async function AdminTeachersPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/teachers");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const [teachers, classes, subjects] = await Promise.all([
    store.listTeachers(),
    store.listClasses(),
    store.listSubjects(),
  ]);

  const userOf = new Map<string, { name: string; email: string; phone: string | null }>();
  await Promise.all(teachers.map(async (tch) => {
    const u = await store.findUserById(tch.userId);
    userOf.set(tch.id, {
      name: u ? locName(locale, u) : "—", email: u?.email ?? "—", phone: u?.phone ?? null,
    });
  }));

  const departments = new Set(teachers.map((tch) => tch.department)).size;
  const unassigned = teachers.filter(
    (tch) => tch.classIds.length === 0 || tch.subjectIds.length === 0,
  ).length;

  return (
    <div>
      <PageHead
        title={t("শিক্ষক ব্যবস্থাপনা")}
        sub={t("নতুন শিক্ষক যুক্ত করুন এবং কার কোন শ্রেণি ও বিষয়ের দায়িত্ব আছে দেখুন।")}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
        <StatCard label={t("মোট শিক্ষক")} value={num(teachers.length, locale)} />
        <StatCard label={t("বিভাগ")} value={num(departments, locale)} />
        <StatCard label={t("বরাদ্দ বাকি")} value={num(unassigned, locale)}
          hint={unassigned
            ? t("নিচের “শ্রেণি ও বিষয় বরাদ্দ” অংশ থেকে বরাদ্দ দিন")
            : t("সবার বরাদ্দ আছে")} />
      </div>

      <SectionCard title={t("নতুন শিক্ষক যুক্ত করুন")}>
        <TeacherCreateForm />
        <p className="muted text-sm mt-3">
          {t("শিক্ষক যুক্ত করার পর নিচের “শ্রেণি ও বিষয় বরাদ্দ” অংশ থেকে তাঁর শ্রেণি ও বিষয় বেছে দিন — বরাদ্দ না পেলে তিনি উপস্থিতি ও নম্বর দিতে পারবেন না।")}
        </p>
      </SectionCard>

      <div className="mt-6">
        <SectionCard title={t("সব শিক্ষক ({n} জন)", { n: num(teachers.length, locale) })}>
          {teachers.length === 0 ? (
            <EmptyState
              title={t("এখনো কোনো শিক্ষক নেই")}
              sub={t("উপরের ফর্ম থেকে প্রথম শিক্ষকটি যুক্ত করুন।")}
            />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t("নাম")}</th><th>{t("পদবি / বিভাগ")}</th><th>{t("বিষয়")}</th>
                    <th>{t("শ্রেণি")}</th><th>{t("যোগদান")}</th><th>{t("যোগাযোগ")}</th><th>{t("কার্যক্রম")}</th>
                  </tr>
                </thead>
                <tbody>
                  {teachers.map((tch) => (
                    <tr key={tch.id}>
                      <td>
                        <div className="font-semibold break-words">{userOf.get(tch.id)?.name}</div>
                        <div className="muted text-sm">{tch.employeeId}</div>
                      </td>
                      <td>{locField(locale, tch, "designation")}<div className="muted text-sm">{locField(locale, tch, "department")}</div></td>
                      <td>
                        {tch.subjectIds.length
                          ? tch.subjectIds.map((id) => subjectName(subjects, id, locale)).join(", ")
                          : <span className="badge badge-amber">{t("বরাদ্দ নেই")}</span>}
                      </td>
                      <td>
                        {tch.classIds.length
                          ? tch.classIds.map((id) => classLabel(classes, id, locale)).join(", ")
                          : <span className="badge badge-amber">{t("বরাদ্দ নেই")}</span>}
                      </td>
                      <td>{bnDate(tch.joiningDate, locale)}</td>
                      <td>
                        <div className="break-all">{userOf.get(tch.id)?.email}</div>
                        {userOf.get(tch.id)?.phone ? (
                          <div className="muted text-sm">{loc(locale, userOf.get(tch.id)?.phone ?? "")}</div>
                        ) : null}
                      </td>
                      <td>
                        <ResetPasswordButton
                          userId={tch.userId}
                          name={userOf.get(tch.id)?.name ?? t("শিক্ষক")}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("শ্রেণি ও বিষয় বরাদ্দ")}>
          {teachers.length === 0 ? (
            <p className="muted">{t("আগে শিক্ষক যুক্ত করুন, তারপর এখান থেকে বরাদ্দ দিন।")}</p>
          ) : (
            <div className="space-y-3">
              {teachers.map((tch) => (
                <details key={tch.id} className="rounded-2xl p-4"
                  style={{ background: "var(--chip)" }}>
                  <summary className="font-bold cursor-pointer break-words"
                    style={{ minHeight: 44 }}>
                    {userOf.get(tch.id)?.name ?? t("শিক্ষক")}
                    <span className="muted font-semibold text-sm">
                      {" "}{t("· {subjects}টি বিষয় · {classes}টি শ্রেণি", { subjects: num(tch.subjectIds.length, locale), classes: num(tch.classIds.length, locale) })}
                      {tch.subjectIds.length === 0 || tch.classIds.length === 0
                        ? t(" · বরাদ্দ বাকি") : ""}
                    </span>
                  </summary>
                  <div className="mt-4">
                    <TeacherAssignForm
                      teacherId={tch.id}
                      teacherName={userOf.get(tch.id)?.name ?? t("শিক্ষক")}
                      subjects={subjects.map((sub) => ({
                        id: sub.id, label: `${locField(locale, sub, "name")} (${sub.code})`,
                      }))}
                      classes={classes.map((c) => ({
                        id: c.id, label: classLabel(classes, c.id, locale),
                      }))}
                      initialSubjectIds={tch.subjectIds}
                      initialClassIds={tch.classIds}
                    />
                  </div>
                </details>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
