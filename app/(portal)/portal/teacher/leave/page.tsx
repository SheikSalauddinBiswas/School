import { redirect } from "next/navigation";
import { LeaveForm } from "@/components/forms-portal";
import { PageHead } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel } from "@/lib/data";
import { getStore } from "@/lib/store";
import { LeaveList, NoProfile, RoutineTable, SectionCard, subjectName } from "../../_shared";

export default async function TeacherLeavePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/teacher/leave");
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
        title="ছুটি ও আমার সময়সূচি"
        sub="ছুটির আবেদন করুন এবং আপনার শ্রেণি ও বিষয়ের সময়সূচি দেখুন।"
      />
      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <SectionCard title="ছুটির আবেদন">
          <LeaveForm />
        </SectionCard>
        <SectionCard title="আমার আবেদনসমূহ">
          <LeaveList items={mine} />
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="আমার ক্লাসের সময়সূচি">
          {ownClasses.length === 0 ? (
            <p className="muted">
              আপনার নামে কোনো শ্রেণি বরাদ্দ নেই। অ্যাডমিনকে শ্রেণি বরাদ্দ করতে বলুন।
            </p>
          ) : (
            <div className="space-y-5">
              <div className="table-wrap">
                <table className="data" style={{ minWidth: 420 }}>
                  <thead>
                    <tr><th>শ্রেণি</th><th>কক্ষ</th><th>আমার বিষয়</th><th>ভূমিকা</th></tr>
                  </thead>
                  <tbody>
                    {ownClasses.map((c) => (
                      <tr key={c.id}>
                        <td className="font-semibold">{classLabel(classes, c.id)}</td>
                        <td>{c.room ?? "—"}</td>
                        <td>
                          {ownSubjects.length
                            ? ownSubjects.map((s) => subjectName(subjects, s.id)).join(", ")
                            : "বরাদ্দ নেই"}
                        </td>
                        <td>
                          {c.classTeacherId === teacher.id ? (
                            <span className="badge badge-green">শ্রেণি শিক্ষক</span>
                          ) : (
                            <span className="badge badge-blue">বিষয় শিক্ষক</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h3 className="font-bold mb-3">আজকের পিরিয়ড রুটিন</h3>
                <RoutineTable subjects={ownSubjects.length ? ownSubjects : subjects} />
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
