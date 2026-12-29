import { redirect } from "next/navigation";
import {
  ResetPasswordButton, TeacherAssignForm, TeacherCreateForm,
} from "@/components/forms-portal";
import { EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { bnDate } from "@/lib/format";
import { getStore } from "@/lib/store";
import { SectionCard, subjectName } from "../../_shared";

export default async function AdminTeachersPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/admin/teachers");
  const store = await getStore();
  const [teachers, classes, subjects] = await Promise.all([
    store.listTeachers(),
    store.listClasses(),
    store.listSubjects(),
  ]);

  const userOf = new Map<string, { name: string; email: string; phone: string | null }>();
  await Promise.all(teachers.map(async (t) => {
    const u = await store.findUserById(t.userId);
    userOf.set(t.id, {
      name: u?.name ?? "—", email: u?.email ?? "—", phone: u?.phone ?? null,
    });
  }));

  const departments = new Set(teachers.map((t) => t.department)).size;
  const unassigned = teachers.filter(
    (t) => t.classIds.length === 0 || t.subjectIds.length === 0,
  ).length;

  return (
    <div>
      <PageHead
        title="শিক্ষক ব্যবস্থাপনা"
        sub="নতুন শিক্ষক যুক্ত করুন এবং কার কোন শ্রেণি ও বিষয়ের দায়িত্ব আছে দেখুন।"
      />

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard label="মোট শিক্ষক" value={String(teachers.length)} />
        <StatCard label="বিভাগ" value={String(departments)} />
        <StatCard label="বরাদ্দ বাকি" value={String(unassigned)}
          hint={unassigned
            ? "নিচের “শ্রেণি ও বিষয় বরাদ্দ” অংশ থেকে বরাদ্দ দিন"
            : "সবার বরাদ্দ আছে"} />
      </div>

      <SectionCard title="নতুন শিক্ষক যুক্ত করুন">
        <TeacherCreateForm />
        <p className="muted text-sm mt-3">
          শিক্ষক যুক্ত করার পর নিচের “শ্রেণি ও বিষয় বরাদ্দ” অংশ থেকে তাঁর
          শ্রেণি ও বিষয় বেছে দিন — বরাদ্দ না পেলে তিনি উপস্থিতি ও নম্বর
          দিতে পারবেন না।
        </p>
      </SectionCard>

      <div className="mt-6">
        <SectionCard title={`সব শিক্ষক (${teachers.length} জন)`}>
          {teachers.length === 0 ? (
            <EmptyState
              title="এখনো কোনো শিক্ষক নেই"
              sub="উপরের ফর্ম থেকে প্রথম শিক্ষকটি যুক্ত করুন।"
            />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>নাম</th><th>পদবি / বিভাগ</th><th>বিষয়</th>
                    <th>শ্রেণি</th><th>যোগদান</th><th>যোগাযোগ</th><th>কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody>
                  {teachers.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <div className="font-semibold break-words">{userOf.get(t.id)?.name}</div>
                        <div className="muted text-sm">{t.employeeId}</div>
                      </td>
                      <td>{t.designation}<div className="muted text-sm">{t.department}</div></td>
                      <td>
                        {t.subjectIds.length
                          ? t.subjectIds.map((id) => subjectName(subjects, id)).join(", ")
                          : <span className="badge badge-amber">বরাদ্দ নেই</span>}
                      </td>
                      <td>
                        {t.classIds.length
                          ? t.classIds.map((id) => classLabel(classes, id)).join(", ")
                          : <span className="badge badge-amber">বরাদ্দ নেই</span>}
                      </td>
                      <td>{bnDate(t.joiningDate)}</td>
                      <td>
                        <div className="break-all">{userOf.get(t.id)?.email}</div>
                        {userOf.get(t.id)?.phone ? (
                          <div className="muted text-sm">{userOf.get(t.id)?.phone}</div>
                        ) : null}
                      </td>
                      <td>
                        <ResetPasswordButton
                          userId={t.userId}
                          name={userOf.get(t.id)?.name ?? "শিক্ষক"}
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
        <SectionCard title="শ্রেণি ও বিষয় বরাদ্দ">
          {teachers.length === 0 ? (
            <p className="muted">আগে শিক্ষক যুক্ত করুন, তারপর এখান থেকে বরাদ্দ দিন।</p>
          ) : (
            <div className="space-y-3">
              {teachers.map((t) => (
                <details key={t.id} className="rounded-2xl p-4"
                  style={{ background: "var(--chip)" }}>
                  <summary className="font-bold cursor-pointer break-words"
                    style={{ minHeight: 44 }}>
                    {userOf.get(t.id)?.name ?? "শিক্ষক"}
                    <span className="muted font-semibold text-sm">
                      {" "}· {t.subjectIds.length}টি বিষয় · {t.classIds.length}টি শ্রেণি
                      {t.subjectIds.length === 0 || t.classIds.length === 0
                        ? " · বরাদ্দ বাকি" : ""}
                    </span>
                  </summary>
                  <div className="mt-4">
                    <TeacherAssignForm
                      teacherId={t.id}
                      teacherName={userOf.get(t.id)?.name ?? "শিক্ষক"}
                      subjects={subjects.map((sub) => ({
                        id: sub.id, label: `${sub.name} (${sub.code})`,
                      }))}
                      classes={classes.map((c) => ({
                        id: c.id, label: classLabel(classes, c.id),
                      }))}
                      initialSubjectIds={t.subjectIds}
                      initialClassIds={t.classIds}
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
