import { redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { BarChart, EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, getSettings, studentBundle } from "@/lib/data";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard, subjectName } from "../../_shared";

export default async function StudentResultsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student/results");
  const store = await getStore();
  const student = await store.getStudentByUserId(session.id);
  if (!student) return <NoProfile what="শিক্ষার্থী" />;

  const [bundle, settings] = await Promise.all([
    studentBundle(student),
    getSettings(),
  ]);
  const latest = bundle.byExam[bundle.byExam.length - 1];

  if (bundle.byExam.length === 0) {
    return (
      <div>
        <PageHead title="আমার রেজাল্ট" sub={`${classLabel(bundle.classes, student.classId)} · রোল ${student.rollNo}`} />
        <EmptyState
          title="এখনো কোনো রেজাল্ট প্রকাশিত হয়নি"
          sub="পরীক্ষার নম্বর প্রকাশিত হলে এখানে বিষয়ভিত্তিক নম্বর, গ্রেড ও GPA দেখতে পাবেন।"
          href="/portal/student"
          cta="ড্যাশবোর্ডে ফিরুন"
        />
      </div>
    );
  }

  return (
    <div>
      <div className="no-print">
        <PageHead
          title="আমার রেজাল্ট"
          sub={`${session.name} · ${classLabel(bundle.classes, student.classId)} · রোল ${student.rollNo} · ${student.studentCode}`}
        />

        <div className="grid gap-4 sm:grid-cols-3 mb-6">
          <StatCard label="সর্বশেষ GPA" value={latest.gpa.toFixed(2)}
            hint={latest.exam.name} />
          <StatCard label="পরীক্ষা হয়েছে" value={String(bundle.byExam.length)}
            hint="মোট প্রকাশিত রেজাল্ট" />
          <StatCard label="সেরা GPA"
            value={Math.max(...bundle.byExam.map((x) => x.gpa)).toFixed(2)}
            hint="সব পরীক্ষার মধ্যে" />
        </div>

        <div className="grid gap-4 lg:grid-cols-2 mb-6">
          <SectionCard title="GPA তুলনা">
            <BarChart
              data={bundle.byExam.map((x) => ({
                label: x.exam.name,
                value: x.gpa,
                max: 5,
              }))}
            />
          </SectionCard>
          <SectionCard title="মার্কশিট">
            <p className="muted">
              সর্বশেষ পরীক্ষার ({latest.exam.name}) মার্কশিট প্রিন্ট করুন বা PDF হিসেবে সংরক্ষণ করুন।
            </p>
            <div className="mt-4">
              <PrintButton label="মার্কশিট প্রিন্ট / PDF" />
            </div>
          </SectionCard>
        </div>

        <div className="space-y-6">
          {[...bundle.byExam].reverse().map(({ exam, rows, gpa }) => (
            <SectionCard key={exam.id} title={`${exam.name} — GPA ${gpa.toFixed(2)}`}>
              <div className="table-wrap">
                <table className="data" style={{ minWidth: 360 }}>
                  <thead>
                    <tr><th>বিষয়</th><th>নম্বর</th><th>গ্রেড</th><th>GPA</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td>{subjectName(bundle.subjects, r.subjectId)}</td>
                        <td>{r.marks}</td>
                        <td><span className="badge badge-blue">{r.grade}</span></td>
                        <td>{r.gpa.toFixed(2)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td className="font-bold">সর্বমোট</td>
                      <td className="font-bold">{rows.reduce((s, r) => s + r.marks, 0)}</td>
                      <td />
                      <td className="font-bold">{gpa.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </SectionCard>
          ))}
        </div>
      </div>

      {/* printable marksheet (latest exam) */}
      <div className="print-area">
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{settings.schoolName}</div>
          <div>{settings.address} · {settings.phone}</div>
          <div style={{ fontSize: 17, fontWeight: 700, marginTop: 8 }}>
            মার্কশিট — {latest.exam.name}
          </div>
        </div>
        <p>
          নাম: <strong>{session.name}</strong> · শ্রেণি:{" "}
          <strong>{classLabel(bundle.classes, student.classId)}</strong> · রোল:{" "}
          <strong>{student.rollNo}</strong> · আইডি: <strong>{student.studentCode}</strong>
        </p>
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
          <thead>
            <tr>
              {["বিষয়", "নম্বর", "গ্রেড", "GPA"].map((h) => (
                <th key={h} style={{ border: "1px solid #999", padding: 8, textAlign: "left" }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {latest.rows.map((r) => (
              <tr key={r.id}>
                <td style={{ border: "1px solid #999", padding: 8 }}>
                  {subjectName(bundle.subjects, r.subjectId)}
                </td>
                <td style={{ border: "1px solid #999", padding: 8 }}>{r.marks}</td>
                <td style={{ border: "1px solid #999", padding: 8 }}>{r.grade}</td>
                <td style={{ border: "1px solid #999", padding: 8 }}>{r.gpa.toFixed(2)}</td>
              </tr>
            ))}
            <tr>
              <td style={{ border: "1px solid #999", padding: 8, fontWeight: 700 }}>সর্বমোট / GPA</td>
              <td style={{ border: "1px solid #999", padding: 8, fontWeight: 700 }}>
                {latest.rows.reduce((s, r) => s + r.marks, 0)}
              </td>
              <td style={{ border: "1px solid #999", padding: 8 }} />
              <td style={{ border: "1px solid #999", padding: 8, fontWeight: 700 }}>
                {latest.gpa.toFixed(2)}
              </td>
            </tr>
          </tbody>
        </table>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 56 }}>
          <span>শ্রেণি শিক্ষকের স্বাক্ষর</span>
          <span>অধ্যক্ষের স্বাক্ষর</span>
        </div>
      </div>
    </div>
  );
}
