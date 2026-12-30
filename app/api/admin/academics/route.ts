import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import { academicsSchema, validationMessage } from "@/lib/validation";
import { invalidatePublic, PUBLIC_TAGS } from "@/lib/cache-invalidate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  const [classes, subjects, exams] = await Promise.all([
    store.listClasses(), store.listSubjects(), store.listExams(),
  ]);
  return ok({ classes, subjects, exams });
}

/**
 * POST /api/admin/academics
 *  {kind:"class", name, section, level, room?, classTeacherId?}
 *  {kind:"subject", name, code, classLevel}
 *  {kind:"exam", name, term, year}
 */
export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = academicsSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("তথ্য ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
    const data = parsed.data;
    if (data.kind === "class") {
      if (data.classTeacherId) {
        const teachers = await store.listTeachers();
        if (!teachers.some((t) => t.id === data.classTeacherId)) {
          return fail(400, "invalid_teacher", t("শ্রেণি শিক্ষক পাওয়া যায়নি।"));
        }
      }
      const classes = await store.listClasses();
      if (classes.some((c) => c.name === data.name && c.section === data.section)) {
        return fail(409, "class_exists", t("এই নাম ও শাখার শ্রেণি আগেই আছে।"));
      }
      const classRoom = await store.createClass({
        id: uid("cls"), name: data.name, nameEn: data.nameEn, section: data.section,
        level: data.level, room: data.room ?? null,
        classTeacherId: data.classTeacherId ?? null,
      });
      await audit(auth.user, "CREATE", "ClassRoom", classRoom.id,
        `${data.name} (${data.section})`);
      invalidatePublic(PUBLIC_TAGS.academics, PUBLIC_TAGS.people);
      return ok({ classRoom, class: classRoom }, 201);
    }
    if (data.kind === "subject") {
      const code = data.code.trim().toUpperCase();
      const subjects = await store.listSubjects();
      if (subjects.some((s) => s.code.toUpperCase() === code)) {
        return fail(409, "subject_code_exists", t("এই বিষয় কোড আগেই আছে।"));
      }
      const subject = await store.createSubject({
        id: uid("sub"), name: data.name, nameEn: data.nameEn, code, classLevel: data.classLevel,
      });
      await audit(auth.user, "CREATE", "Subject", subject.id,
        `${data.name} (${code})`);
      invalidatePublic(PUBLIC_TAGS.academics, PUBLIC_TAGS.people);
      return ok({ subject }, 201);
    }
    const exams = await store.listExams();
    if (exams.some((e) => e.name === data.name && e.year === data.year)) {
      return fail(409, "exam_exists", t("এই নাম ও বছরের পরীক্ষা আগেই আছে।"));
    }
    const exam = await store.createExam({
      id: uid("exam"), name: data.name, nameEn: data.nameEn, term: data.term, termEn: data.termEn, year: data.year,
    });
    await audit(auth.user, "CREATE", "Exam", exam.id, `${data.name} ${data.year}`);
    invalidatePublic(PUBLIC_TAGS.academics);
    return ok({ exam }, 201);
  } catch (e) {
    return handleStoreError(e, req);
  }
}
