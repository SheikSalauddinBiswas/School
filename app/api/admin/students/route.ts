import { num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import {
  audit, createStudentAccount, fail, handleStoreError, nextStudentSeq, ok,
  requireUser,
} from "@/lib/api";
import { todayISO } from "@/lib/data";
import { getStore, type PromotionUpdate } from "@/lib/store";
import { studentCreateSchema, validationMessage } from "@/lib/validation";
import { z } from "zod";
import { invalidatePublic, PUBLIC_TAGS } from "@/lib/cache-invalidate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  const [students, classes] = await Promise.all([store.listStudents(), store.listClasses()]);
  const withNames = await Promise.all(students.map(async (s) => ({
    ...s, name: (await store.findUserById(s.userId))?.name ?? "—",
    email: (await store.findUserById(s.userId))?.email ?? "—",
  })));
  return ok({ students: withNames, classes });
}

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = studentCreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("শিক্ষার্থীর তথ্য ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
    const email = parsed.data.email.toLowerCase();
    if (await store.findUserByEmail(email)) {
      return fail(409, "email_exists", t("এই ইমেইলে আগেই অ্যাকাউন্ট আছে।"));
    }
    const classes = await store.listClasses();
    const cls = classes.find((c) => c.id === parsed.data.classId);
    if (!cls) return fail(400, "invalid_class", t("শ্রেণি পাওয়া যায়নি।"));
    const students = await store.listStudents();
    if (students.some((s) => s.classId === cls.id && s.rollNo === parsed.data.rollNo)) {
      return fail(409, "roll_exists", t("এই শ্রেণিতে এই রোল নম্বর আগেই আছে।"));
    }
    const guardianEmail = (parsed.data.guardianEmail ??
      `guardian.stu-${nextStudentSeq(students)}@campusmark.edu`).toLowerCase();
    if (await store.findUserByEmail(guardianEmail)) {
      return fail(409, "email_exists", t("অভিভাবকের ইমেইলে আগেই অ্যাকাউন্ট আছে।"));
    }
    const { student, credentials } = await createStudentAccount(store, {
      name: parsed.data.name,
      nameEn: parsed.data.nameEn,
      email,
      classRoom: cls,
      rollNo: parsed.data.rollNo,
      guardianName: parsed.data.guardianName,
      guardianNameEn: parsed.data.guardianNameEn,
      guardianPhone: parsed.data.guardianPhone,
      guardianEmail,
      bloodGroup: parsed.data.bloodGroup ?? null,
    });
    await audit(auth.user, "CREATE", "Student", student.id, student.studentCode);
    invalidatePublic(PUBLIC_TAGS.people);
    return ok({ student, credentials }, 201);
  } catch (e) {
    return handleStoreError(e, req);
  }
}

const promoteSchema = z.object({ classId: z.string().min(1) });

export async function PATCH(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = promoteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("শ্রেণি বেছে নিন।"));
  const store = await getStore();
  try {
    const classes = await store.listClasses();
    const from = classes.find((c) => c.id === parsed.data.classId);
    if (!from) return fail(400, "invalid_class", t("শ্রেণি পাওয়া যায়নি।"));
    const nextLevel = classes
      .filter((c) => c.level === from.level + 1)
      .sort((a, b) => a.section.localeCompare(b.section));
    const to = nextLevel.find((c) => c.section === from.section) ?? nextLevel[0];
    if (!to) return fail(400, "no_next_class", t("পরের শ্রেণি পাওয়া যায়নি।"));

    const all = await store.listStudents();
    const year = Number(todayISO().slice(0, 4));
    const inClass = all
      .filter((s) => s.classId === from.id)
      .sort((a, b) => a.rollNo - b.rollNo);
    // Skip students already promoted this calendar year (no double promotion).
    const eligible = inClass.filter((s) => s.lastPromotedYear !== year);
    const skipped = inClass.length - eligible.length;
    // Renumber continuing after the destination's current max roll.
    let nextRoll = Math.max(
      0, ...all.filter((s) => s.classId === to.id).map((s) => s.rollNo)) + 1;
    const updates: PromotionUpdate[] = eligible.map((s) => ({
      id: s.id, classId: to.id, section: to.section,
      rollNo: nextRoll++, lastPromotedYear: year,
    }));
    // All-or-nothing: computed fully first, applied in one store call.
    if (updates.length > 0) await store.promoteStudents(updates);
    await audit(auth.user, "PROMOTE", "ClassRoom", from.id,
      t("{from} -> {to}: {count} জন (বাদ {skipped} জন)", {
        from: from.name, to: to.name,
        count: num(updates.length, locale),
        skipped: num(skipped, locale),
      }));
    return ok({
      promoted: updates.length, skipped, to: to.name, toClassId: to.id,
    });
  } catch (e) {
    return handleStoreError(e, req);
  }
}
