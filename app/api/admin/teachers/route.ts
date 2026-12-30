import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import bcrypt from "bcryptjs";
import { generateTempPassword } from "@/lib/auth";
import {
  audit, fail, handleStoreError, isUniqueError, ok, requireUser,
} from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import { teacherAssignmentSchema, teacherCreateSchema, validationMessage } from "@/lib/validation";
import { invalidatePublic, PUBLIC_TAGS } from "@/lib/cache-invalidate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  const [teachers, subjects, classes] = await Promise.all([
    store.listTeachers(), store.listSubjects(), store.listClasses(),
  ]);
  const withNames = await Promise.all(teachers.map(async (t) => ({
    ...t, name: (await store.findUserById(t.userId))?.name ?? "—",
    email: (await store.findUserById(t.userId))?.email ?? "—",
  })));
  return ok({ teachers: withNames, subjects, classes });
}

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = teacherCreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("শিক্ষকের তথ্য ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
    const email = parsed.data.email.toLowerCase();
    if (await store.findUserByEmail(email)) {
      return fail(409, "email_exists", t("এই ইমেইলে আগেই অ্যাকাউন্ট আছে।"));
    }
    const subjectIds = parsed.data.subjectIds ?? [];
    const classIds = parsed.data.classIds ?? [];
    const [subjects, classes] = await Promise.all([
      store.listSubjects(), store.listClasses(),
    ]);
    if (subjectIds.some((id) => !subjects.some((s) => s.id === id))) {
      return fail(400, "invalid_subject", t("একটি বিষয় পাওয়া যায়নি।"));
    }
    if (classIds.some((id) => !classes.some((c) => c.id === id))) {
      return fail(400, "invalid_class", t("একটি শ্রেণি পাওয়া যায়নি।"));
    }
    const userId = uid("usr");
    const tempPassword = generateTempPassword();
    await store.createUser({
      id: userId, email,
      passwordHash: await bcrypt.hash(tempPassword, 10),
      name: parsed.data.name, nameEn: parsed.data.nameEn, role: "TEACHER", phone: null,
      avatarUrl: null, isActive: true,
      tokenVersion: 0, mustChangePassword: true,
    });
    try {
      const teachers = await store.listTeachers();
      let seq = Math.max(1000, ...teachers.map((t) => {
        const m = /(\d+)$/.exec(t.employeeId);
        return m ? Number(m[1]) : 1000;
      })) + 1;
      let teacher = null;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 5 && !teacher; attempt++) {
        try {
          teacher = await store.createTeacher({
            id: uid("tch"), userId, employeeId: `EMP-${seq}`,
            designation: parsed.data.designation, designationEn: parsed.data.designationEn,
            department: parsed.data.department, departmentEn: parsed.data.departmentEn,
            joiningDate: new Date().toISOString(), subjectIds, classIds,
          });
        } catch (e) {
          lastError = e;
          if (!isUniqueError(e)) throw e;
          seq++;
        }
      }
      if (!teacher) throw lastError ?? new Error("Teacher creation failed");
      await audit(auth.user, "CREATE", "Teacher", teacher.id, parsed.data.name);
      invalidatePublic(PUBLIC_TAGS.people);
      return ok({
        teacher,
        credentials: { email, temporaryPassword: tempPassword },
      }, 201);
    } catch (e) {
      await store.deleteUser(userId).catch(() => {});
      throw e;
    }
  } catch (e) {
    return handleStoreError(e, req);
  }
}

/** PATCH /api/admin/teachers {teacherId, subjectIds, classIds} */
export async function PATCH(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = teacherAssignmentSchema.safeParse(
    await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("শিক্ষক, বিষয় ও শ্রেণি ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
    const { teacherId, subjectIds, classIds } = parsed.data;
    const teachers = await store.listTeachers();
    if (!teachers.some((t) => t.id === teacherId)) {
      return fail(404, "not_found", t("শিক্ষক পাওয়া যায়নি।"));
    }
    const [subjects, classes] = await Promise.all([
      store.listSubjects(), store.listClasses(),
    ]);
    if (subjectIds.some((id) => !subjects.some((s) => s.id === id))) {
      return fail(400, "invalid_subject", t("একটি বিষয় পাওয়া যায়নি।"));
    }
    if (classIds.some((id) => !classes.some((c) => c.id === id))) {
      return fail(400, "invalid_class", t("একটি শ্রেণি পাওয়া যায়নি।"));
    }
    const teacher = await store.updateTeacherAssignments(
      teacherId, subjectIds, classIds);
    await audit(auth.user, "UPDATE_ASSIGNMENTS", "Teacher", teacherId,
      t("বিষয়: {subjects}; শ্রেণি: {classes}",
        { subjects: subjectIds.join(","), classes: classIds.join(",") }));
    invalidatePublic(PUBLIC_TAGS.people);
    return ok({ teacher });
  } catch (e) {
    return handleStoreError(e, req);
  }
}
