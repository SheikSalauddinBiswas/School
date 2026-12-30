import { num, bnDate } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { todayISO } from "@/lib/data";
import { getStore, uid } from "@/lib/store";
import { attendanceSchema, isRealDateOnly, validationMessage } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN", "TEACHER"], req);
  if ("response" in auth) return auth.response;
  const params = new URL(req.url).searchParams;
  const classId = params.get("classId") ?? "";
  const date = params.get("date") ?? todayISO();
  if (!isRealDateOnly(date) || date > todayISO()) {
    return fail(400, "invalid_input", t("সঠিক তারিখ দিন।"));
  }
  const store = await getStore();
  try {
    if (auth.user.role === "TEACHER") {
      const teacher = await store.getTeacherByUserId(auth.user.id);
      if (!teacher || !teacher.classIds.includes(classId)) {
        return fail(403, "forbidden", t("এই শ্রেণি আপনার দায়িত্বে নেই।"));
      }
    }
    const [students, rows] = await Promise.all([
      store.listStudents(), store.listAttendanceByClassDate(classId, date),
    ]);
    const inClass = students
      .filter((s) => s.classId === classId)
      .sort((a, b) => a.rollNo - b.rollNo);
    // Minimal DTO only — no guardian/NID-style details leave this endpoint.
    const dto = await Promise.all(inClass.map(async (s) => ({
      id: s.id,
      name: (await store.findUserById(s.userId))?.name ?? "—",
      rollNo: s.rollNo,
      studentCode: s.studentCode,
    })));
    return ok({ date, students: dto, rows });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN", "TEACHER"], req);
  if ("response" in auth) return auth.response;
  const parsed = attendanceSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("উপস্থিতির তথ্য ঠিকভাবে দিন।"));
  const { classId, date, rows } = parsed.data;
  const store = await getStore();
  try {
    if (auth.user.role === "TEACHER") {
      const teacher = await store.getTeacherByUserId(auth.user.id);
      if (!teacher || !teacher.classIds.includes(classId)) {
        return fail(403, "forbidden", t("এই শ্রেণি আপনার দায়িত্বে নেই।"));
      }
    }
    const classes = await store.listClasses();
    if (!classes.some((c) => c.id === classId)) {
      return fail(400, "invalid_class", t("শ্রেণি পাওয়া যায়নি।"));
    }
    const students = await store.listStudents();
    const inClass = new Map(
      students.filter((s) => s.classId === classId).map((s) => [s.id, s]));
    for (const row of rows) {
      if (!inClass.has(row.studentId)) {
        return fail(400, "invalid_student", t("একজন শিক্ষার্থী এই শ্রেণির নয়।"));
      }
    }
    // Compare with existing rows: notify guardians only when a student
    // newly becomes ABSENT (re-saving the same absence stays quiet).
    const existing = await store.listAttendanceByClassDate(classId, date);
    const existingStatus = new Map(existing.map((a) => [a.studentId, a.status]));
    await store.upsertAttendance(rows.map((r) => ({
      id: uid("att"), studentId: r.studentId, date, status: r.status,
      markedById: auth.user.id, note: null,
    })));
    const absent = rows.filter((r) => r.status === "ABSENT");
    const newlyAbsent = absent.filter(
      (r) => existingStatus.get(r.studentId) !== "ABSENT");
    if (newlyAbsent.length > 0) {
      const guardians = await store.listGuardians(); // fetched once
      const guardianByStudent = new Map(guardians.map((g) => [g.studentId, g]));
      for (const row of newlyAbsent) {
        const student = inClass.get(row.studentId)!;
        const guardian = guardianByStudent.get(student.id);
        await store.createNotification({
          id: uid("notif"), userId: guardian?.userId ?? student.userId,
          title: "অনুপস্থিতির তথ্য",
          titleEn: "Absence information",
          body: `${bnDate(date, "bn")} তারিখে অনুপস্থিত হিসেবে চিহ্নিত করা হয়েছে।`,
          bodyEn: `Marked absent on ${bnDate(date, "en")}.`,
          isRead: false, createdAt: new Date().toISOString(),
        });
      }
    }
    await audit(auth.user, "UPSERT", "Attendance", classId,
      t("{date}: {total} জন, অনুপস্থিত {absent} জন",
        { date, total: num(rows.length, locale), absent: num(absent.length, locale) }));
    return ok({ saved: rows.length, absent: absent.length, notified: newlyAbsent.length });
  } catch (e) {
    return handleStoreError(e, req);
  }
}
