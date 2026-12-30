import { redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { BarChart, EmptyState, PageHead, StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { classLabel, getSettings, studentBundle } from "@/lib/data";
import { num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { getStore } from "@/lib/store";
import { NoProfile, SectionCard, gpaText, subjectName } from "../../_shared";
import { loc, locField } from "@/lib/content-i18n";

export default async function StudentResultsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/student/results");
  const locale = await getLocale();
  const t = translator(locale);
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
        <PageHead title={t("আমার রেজাল্ট")}
          sub={t("{class} · রোল {roll}", {
            class: classLabel(bundle.classes, student.classId, locale),
            roll: num(student.rollNo, locale),
          })} />
        <EmptyState
          title={t("এখনো কোনো রেজাল্ট প্রকাশিত হয়নি")}
          sub={t("পরীক্ষার নম্বর প্রকাশিত হলে এখানে বিষয়ভিত্তিক নম্বর, গ্রেড ও GPA দেখতে পাবেন।")}
          href="/portal/student"
          cta={t("ড্যাশবোর্ডে ফিরুন")}
        />
      </div>
    );
  }

  return (
    <div>
      <div className="no-print">
        <PageHead
          title={t("আমার রেজাল্ট")}
          sub={t("{name} · {class} · রোল {roll} · {code}", {
            name: loc(locale, session.name, session.nameEn),
            class: classLabel(bundle.classes, student.classId, locale),
            roll: num(student.rollNo, locale), code: student.studentCode,
          })}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
          <StatCard label={t("সর্বশেষ GPA")} value={gpaText(latest.gpa, locale)}
            hint={locField(locale, latest.exam, "name")} />
          <StatCard label={t("পরীক্ষা হয়েছে")} value={num(bundle.byExam.length, locale)}
            hint={t("মোট প্রকাশিত রেজাল্ট")} />
          <StatCard label={t("সেরা GPA")}
            value={gpaText(Math.max(...bundle.byExam.map((x) => x.gpa)), locale)}
            hint={t("সব পরীক্ষার মধ্যে")} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 mb-6">
          <SectionCard title={t("GPA তুলনা")}>
            <BarChart
              data={bundle.byExam.map((x) => ({
                label: locField(locale, x.exam, "name"),
                value: x.gpa,
                max: 5,
              }))}
              locale={locale}
            />
          </SectionCard>
          <SectionCard title={t("মার্কশিট")}>
            <p className="muted">
              {t("সর্বশেষ পরীক্ষার ({exam}) মার্কশিট প্রিন্ট করুন বা PDF হিসেবে সংরক্ষণ করুন।", { exam: locField(locale, latest.exam, "name") })}
            </p>
            <div className="mt-4">
              <PrintButton label={t("মার্কশিট প্রিন্ট / PDF")} />
            </div>
          </SectionCard>
        </div>

        <div className="space-y-6">
          {[...bundle.byExam].reverse().map(({ exam, rows, gpa }) => (
            <SectionCard key={exam.id} title={`${locField(locale, exam, "name")} — GPA ${gpaText(gpa, locale)}`}>
              <div className="table-wrap">
                <table className="data" style={{ minWidth: 360 }}>
                  <thead>
                    <tr><th>{t("বিষয়")}</th><th>{t("নম্বর")}</th><th>{t("গ্রেড")}</th><th>GPA</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td>{subjectName(bundle.subjects, r.subjectId, locale)}</td>
                        <td>{num(r.marks, locale)}</td>
                        <td><span className="badge badge-blue">{r.grade}</span></td>
                        <td>{gpaText(r.gpa, locale)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td className="font-bold">{t("সর্বমোট")}</td>
                      <td className="font-bold">{num(rows.reduce((s, r) => s + r.marks, 0), locale)}</td>
                      <td />
                      <td className="font-bold">{gpaText(gpa, locale)}</td>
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
          <div>{settings.address} · {loc(locale, settings.phone)}</div>
          <div style={{ fontSize: 17, fontWeight: 700, marginTop: 8 }}>
            {t("মার্কশিট — {exam}", { exam: locField(locale, latest.exam, "name") })}
          </div>
        </div>
        <p>
          {t("নাম:")} <strong>{loc(locale, session.name, session.nameEn)}</strong> · {t("শ্রেণি:")}{" "}
          <strong>{classLabel(bundle.classes, student.classId, locale)}</strong> · {t("রোল:")}{" "}
          <strong>{num(student.rollNo, locale)}</strong> · {t("আইডি:")} <strong>{student.studentCode}</strong>
        </p>
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
          <thead>
            <tr>
              {["বিষয়", "নম্বর", "গ্রেড", "GPA"].map((h) => (
                <th key={h} style={{ border: "1px solid #999", padding: 8, textAlign: "left" }}>
                  {t(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {latest.rows.map((r) => (
              <tr key={r.id}>
                <td style={{ border: "1px solid #999", padding: 8 }}>
                  {subjectName(bundle.subjects, r.subjectId, locale)}
                </td>
                <td style={{ border: "1px solid #999", padding: 8 }}>{num(r.marks, locale)}</td>
                <td style={{ border: "1px solid #999", padding: 8 }}>{r.grade}</td>
                <td style={{ border: "1px solid #999", padding: 8 }}>{gpaText(r.gpa, locale)}</td>
              </tr>
            ))}
            <tr>
              <td style={{ border: "1px solid #999", padding: 8, fontWeight: 700 }}>{t("সর্বমোট / GPA")}</td>
              <td style={{ border: "1px solid #999", padding: 8, fontWeight: 700 }}>
                {num(latest.rows.reduce((s, r) => s + r.marks, 0), locale)}
              </td>
              <td style={{ border: "1px solid #999", padding: 8 }} />
              <td style={{ border: "1px solid #999", padding: 8, fontWeight: 700 }}>
                {gpaText(latest.gpa, locale)}
              </td>
            </tr>
          </tbody>
        </table>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 56 }}>
          <span>{t("শ্রেণি শিক্ষকের স্বাক্ষর")}</span>
          <span>{t("অধ্যক্ষের স্বাক্ষর")}</span>
        </div>
      </div>
    </div>
  );
}
