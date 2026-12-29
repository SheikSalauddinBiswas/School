import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { gradeFor } from "@/lib/grades";
import { getStore, uid } from "@/lib/store";
import { marksSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Existing marks for UI preload: GET /api/marks?examId&subjectId&classId */
export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN", "TEACHER"]);
  if ("response" in auth) return auth.response;
  const params = new URL(req.url).searchParams;
  const examId = params.get("examId") ?? "";
  const subjectId = params.get("subjectId") ?? "";
  const classId = params.get("classId") ?? "";
  if (!examId || !subjectId || !classId) {
    return fail(400, "invalid_input", "পরীক্ষা, বিষয় ও শ্রেণি বেছে নিন।");
  }
  const store = await getStore();
  try {
    const [exams, subjects, classes, students] = await Promise.all([
      store.listExams(), store.listSubjects(),
      store.listClasses(), store.listStudents(),
    ]);
    if (!exams.some((e) => e.id === examId)) {
      return fail(400, "invalid_reference", "পরীক্ষা পাওয়া যায়নি।");
    }
    if (!subjects.some((s) => s.id === subjectId)) {
      return fail(400, "invalid_reference", "বিষয় পাওয়া যায়নি।");
    }
    if (!classes.some((c) => c.id === classId)) {
      return fail(400, "invalid_reference", "শ্রেণি পাওয়া যায়নি।");
    }
    if (auth.user.role === "TEACHER") {
      const teacher = await store.getTeacherByUserId(auth.user.id);
      if (!teacher || !teacher.subjectIds.includes(subjectId) ||
          !teacher.classIds.includes(classId)) {
        return fail(403, "forbidden", "এই বিষয়/শ্রেণি আপনার দায়িত্বে নেই।");
      }
    }
    const inClass = new Set(
      students.filter((s) => s.classId === classId).map((s) => s.id));
    const results = (await store.listResults()).filter(
      (r) => r.examId === examId && r.subjectId === subjectId &&
        inClass.has(r.studentId));
    return ok({ results, rows: results, examId, subjectId, classId });
  } catch (e) {
    return handleStoreError(e);
  }
}

export async function POST(req: Request) {
  const auth = await requireUser(["ADMIN", "TEACHER"]);
  if ("response" in auth) return auth.response;
  const parsed = marksSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input", "নম্বর ০–১০০-এর মধ্যে ঠিকভাবে দিন।");
  const { examId, subjectId, rows } = parsed.data;
  const store = await getStore();
  try {
    const [exams, subjects, classes, students] = await Promise.all([
      store.listExams(), store.listSubjects(),
      store.listClasses(), store.listStudents(),
    ]);
    if (!exams.some((e) => e.id === examId)) {
      return fail(400, "invalid_reference", "পরীক্ষা পাওয়া যায়নি।");
    }
    const subject = subjects.find((s) => s.id === subjectId);
    if (!subject) return fail(400, "invalid_reference", "বিষয় পাওয়া যায়নি।");

    let teacherClassIds: string[] | null = null;
    if (auth.user.role === "TEACHER") {
      const teacher = await store.getTeacherByUserId(auth.user.id);
      if (!teacher || !teacher.subjectIds.includes(subjectId)) {
        return fail(403, "forbidden", "এই বিষয় আপনার দায়িত্বে নেই।");
      }
      teacherClassIds = teacher.classIds;
    }

    const studentById = new Map(students.map((s) => [s.id, s]));
    const classById = new Map(classes.map((c) => [c.id, c]));
    for (const row of rows) {
      const student = studentById.get(row.studentId);
      if (!student) {
        return fail(400, "invalid_student", "একজন শিক্ষার্থী পাওয়া যায়নি।");
      }
      if (teacherClassIds && !teacherClassIds.includes(student.classId)) {
        return fail(403, "forbidden",
          "একজন শিক্ষার্থী আপনার দায়িত্বের শ্রেণির নয়।");
      }
      const cls = classById.get(student.classId);
      if (!cls || cls.level !== subject.classLevel) {
        return fail(400, "subject_level_mismatch",
          "এই বিষয় শিক্ষার্থীর শ্রেণির জন্য নয়।");
      }
    }

    const computed = rows.map((r) => {
      const g = gradeFor(r.marks);
      return {
        id: uid("res"), studentId: r.studentId, examId, subjectId,
        marks: r.marks, grade: g.grade, gpa: g.gpa,
      };
    });
    await store.upsertResults(computed);
    await audit(auth.user, "UPSERT", "Result", examId,
      `${subjectId}: ${rows.length} জনের নম্বর`);
    return ok({ saved: computed.length, results: computed });
  } catch (e) {
    return handleStoreError(e);
  }
}
