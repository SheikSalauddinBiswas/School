import { redirect } from "next/navigation";
import {
  PromoteForm, ResetPasswordButton, StudentCreateForm,
} from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { SectionCard } from "../../_shared";
import { locField, locName } from "@/lib/content-i18n";

export default async function AdminStudentsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/students");
  const locale = await getLocale();
  const t = translator(locale);
  const store = await getStore();
  const [students, classes] = await Promise.all([
    store.listStudents(),
    store.listClasses(),
  ]);

  const userOf = new Map<string, { name: string; email: string }>();
  await Promise.all(students.map(async (s) => {
    const u = await store.findUserById(s.userId);
    userOf.set(s.id, { name: u ? locName(locale, u) : "—", email: u?.email ?? "—" });
  }));

  const sortedClasses = [...classes].sort((a, b) => a.level - b.level);
  const sortedStudents = [...students].sort((a, b) => {
    const la = classes.find((c) => c.id === a.classId)?.level ?? 0;
    const lb = classes.find((c) => c.id === b.classId)?.level ?? 0;
    return la - lb || a.rollNo - b.rollNo;
  });

  return (
    <div>
      <PageHead
        title={t("শিক্ষার্থী ব্যবস্থাপনা")}
        sub={t("নতুন শিক্ষার্থী যুক্ত করুন, তালিকা দেখুন এবং শিক্ষাবর্ষ শেষে শ্রেণি প্রমোশন দিন।")}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
        <StatCard label={t("মোট শিক্ষার্থী")} value={num(students.length, locale)} />
        <StatCard label={t("শ্রেণি")} value={num(classes.length, locale)} />
        <StatCard label={t("গড় প্রতি শ্রেণি")}
          value={num(classes.length ? Math.round(students.length / classes.length) : 0, locale)} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
        <SectionCard title={t("নতুন শিক্ষার্থী যুক্ত করুন")}>
          <StudentCreateForm
            classes={sortedClasses.map((c) => ({ id: c.id, label: classLabel(classes, c.id, locale) }))}
          />
        </SectionCard>

        <SectionCard title={t("শ্রেণি প্রমোশন")}>
          <p className="muted text-sm mb-4">
            {t("একটি শ্রেণির সব শিক্ষার্থীকে পরের শ্রেণিতে তুলুন। এটি ফেরানো যাবে না — নিশ্চিত হয়ে করুন।")}
          </p>
          <ul className="space-y-4">
            {sortedClasses.map((c) => {
              const next = sortedClasses.find((x) => x.level === c.level + 1);
              const count = students.filter((s) => s.classId === c.id).length;
              return (
                <li key={c.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                  <div className="font-bold mb-2">
                    {classLabel(classes, c.id, locale)}
                    <span className="muted font-semibold text-sm">{t(" · {n} জন", { n: num(count, locale) })}</span>
                  </div>
                  <PromoteForm
                    classId={c.id}
                    classLabelText={classLabel(classes, c.id, locale)}
                    nextLabel={next ? classLabel(classes, next.id, locale) : null}
                    count={count}
                  />
                </li>
              );
            })}
          </ul>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={t("সব শিক্ষার্থী ({n} জন)", { n: num(students.length, locale) })}>
          {students.length === 0 ? (
            <EmptyState
              title={t("এখনো কোনো শিক্ষার্থী নেই")}
              sub={t("উপরের ফর্ম থেকে প্রথম শিক্ষার্থীটি যুক্ত করুন।")}
            />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t("নাম")}</th><th>{t("আইডি")}</th><th>{t("শ্রেণি")}</th><th>{t("রোল")}</th>
                    <th>{t("অভিভাবক")}</th><th>{t("মোবাইল")}</th><th>{t("ইমেইল")}</th><th>{t("কার্যক্রম")}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="font-semibold break-words">{userOf.get(s.id)?.name}</td>
                      <td>{s.studentCode}</td>
                      <td>{classLabel(classes, s.classId, locale)}</td>
                      <td>{num(s.rollNo, locale)}</td>
                      <td>{locField(locale, s, "guardianName")}</td>
                      <td>{s.guardianPhone}</td>
                      <td className="break-all">{userOf.get(s.id)?.email}</td>
                      <td>
                        <ResetPasswordButton
                          userId={s.userId}
                          name={userOf.get(s.id)?.name ?? t("শিক্ষার্থী")}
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
    </div>
  );
}
