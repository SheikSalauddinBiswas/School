import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import {
  audit, createStudentAccount, fail, handleStoreError, ok, requireUser,
  resolveClassApplied,
} from "@/lib/api";
import { getStore } from "@/lib/store";
import { admissionDecisionSchema, validationMessage } from "@/lib/validation";
import { invalidatePublic, PUBLIC_TAGS } from "@/lib/cache-invalidate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  return ok({ admissions: await store.listAdmissions() });
}

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = admissionDecisionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("সিদ্ধান্ত ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
    const admission = await store.getAdmission(parsed.data.admissionId);
    if (!admission) return fail(404, "not_found", t("আবেদন পাওয়া যায়নি।"));

    // Transitions: only PENDING/SHORTLISTED can move; APPROVED and
    // REJECTED are terminal.
    if (admission.status === "APPROVED" || admission.status === "REJECTED") {
      return fail(409, "already_decided",
        t("এই আবেদনের সিদ্ধান্ত আগেই হয়েছে।"));
    }

    if (parsed.data.decision !== "APPROVED") {
      const updated = await store.updateAdmission(admission.id, { status: parsed.data.decision });
      await audit(auth.user, parsed.data.decision, "Admission", admission.id, admission.applicantName);
      return ok({ admission: updated });
    }

    // Approve requires the admission fee to be PAID (simulated PAID in
    // demo mode counts; unpaid production applications cannot approve).
    if (admission.paymentStatus !== "PAID") {
      return fail(409, "payment_pending",
        t("ভর্তি ফি পরিশোধ হয়নি — আগে ফি নিশ্চিত করুন।"));
    }
    // Exact class match only — never a fallback class.
    const classes = await store.listClasses();
    const cls = resolveClassApplied(classes, admission.classApplied);
    if (!cls) {
      return fail(400, "invalid_class",
        t("আবেদনের শ্রেণি কোনো বিদ্যমান শ্রেণির সঙ্গে মেলেনি।"));
    }
    const email = admission.email.toLowerCase();
    if (await store.findUserByEmail(email)) {
      return fail(409, "email_exists", t("এই ইমেইলে আগেই একটি অ্যাকাউন্ট আছে।"));
    }
    const guardianEmail =
      `guardian.${admission.trackingId.toLowerCase()}@campusmark.edu`;
    if (await store.findUserByEmail(guardianEmail)) {
      return fail(409, "email_exists", t("অভিভাবকের অ্যাকাউন্ট আগেই আছে।"));
    }

    const { student, credentials } = await createStudentAccount(store, {
      name: admission.applicantName, nameEn: admission.applicantNameEn,
      email,
      classRoom: cls,
      guardianName: admission.guardianName, guardianNameEn: admission.guardianNameEn,
      guardianPhone: admission.guardianPhone,
      guardianEmail,
      dateOfBirth: admission.dateOfBirth,
    });
    let updated;
    try {
      updated = await store.updateAdmission(admission.id, {
        status: "APPROVED", studentId: student.id,
      });
    } catch (e) {
      // Roll back the freshly created accounts.
      await store.deleteStudent(student.id).catch(() => {});
      await store.deleteUser(student.userId).catch(() => {});
      const guardian = (await store.listGuardians())
        .find((g) => g.studentId === student.id);
      if (guardian) await store.deleteUser(guardian.userId).catch(() => {});
      throw e;
    }
    await audit(auth.user, "APPROVE", "Admission", admission.id,
      `${admission.applicantName} -> ${student.studentCode}`);
    invalidatePublic(PUBLIC_TAGS.people);
    return ok({
      admission: updated,
      student: {
        id: student.id, studentCode: student.studentCode,
        rollNo: student.rollNo, classId: cls.id,
      },
      credentials,
    });
  } catch (e) {
    return handleStoreError(e, req);
  }
}
