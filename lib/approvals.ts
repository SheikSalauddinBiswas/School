import { translator, type Locale } from "./i18n";
import { uid, type Store } from "./store";
import { isPastDateValue, isRealDateOnly } from "./validation";

export type DecisionResult =
  | { ok: true }
  | { ok: false; status: number; code: string; message: string };

const conflict = (message: string): DecisionResult =>
  ({ ok: false, status: 409, code: "conflict", message });
const notFound = (message: string): DecisionResult =>
  ({ ok: false, status: 404, code: "not_found", message });

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

/** Inclusive YYYY-MM-DD range, capped at one year. */
function dateRange(from: string, to: string): string[] | null {
  const start = from.slice(0, 10);
  const end = to.slice(0, 10);
  if (!isRealDateOnly(start) || !isRealDateOnly(end) || end < start) return null;
  const days: string[] = [];
  const cur = new Date(start + "T00:00:00Z");
  const last = new Date(end + "T00:00:00Z");
  while (cur <= last) {
    days.push(cur.toISOString().slice(0, 10));
    if (days.length > 366) return null;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

/**
 * Decide a leave request. Approving a STUDENT's leave writes LEAVE
 * attendance rows for the whole range. Already-decided -> 409.
 */
export async function applyLeaveDecision(
  store: Store, id: string, status: "APPROVED" | "REJECTED", actorId: string,
  locale: Locale = "bn",
): Promise<DecisionResult> {
  const t = translator(locale);
  const leave = (await store.listLeave()).find((l) => l.id === id);
  if (!leave) return notFound(t("ছুটির আবেদন পাওয়া যায়নি।"));
  if (leave.status !== "PENDING") {
    return conflict(t("এই আবেদনের সিদ্ধান্ত আগেই হয়েছে।"));
  }
  if (status === "APPROVED" && leave.role === "STUDENT") {
    const student = await store.getStudentByUserId(leave.userId);
    if (student) {
      const days = dateRange(leave.fromDate, leave.toDate);
      if (!days) return conflict(t("ছুটির তারিখের পরিসর সঠিক নয়।"));
      await store.upsertAttendance(days.map((date) => ({
        id: uid("att"), studentId: student.id, date, status: "LEAVE" as const,
        markedById: actorId, note: t("অনুমোদিত ছুটি"),
      })));
    }
  }
  await store.updateLeaveStatus(id, status);
  return { ok: true };
}

/**
 * Decide a profile-change request. Approving actually applies the field
 * to the student record (with uniqueness/existence checks); conflicts
 * leave the request PENDING and return 409. Already-decided -> 409.
 */
export async function applyProfileDecision(
  store: Store, id: string, status: "APPROVED" | "REJECTED",
  locale: Locale = "bn",
): Promise<DecisionResult> {
  const t = translator(locale);
  const request = (await store.listProfileRequests()).find((r) => r.id === id);
  if (!request) return notFound(t("প্রোফাইল পরিবর্তনের অনুরোধ পাওয়া যায়নি।"));
  if (request.status !== "PENDING") {
    return conflict(t("এই অনুরোধের সিদ্ধান্ত আগেই হয়েছে।"));
  }
  if (status === "REJECTED") {
    await store.updateProfileRequestStatus(id, status);
    return { ok: true };
  }
  const student = await store.getStudent(request.studentId);
  if (!student) return notFound(t("শিক্ষার্থী পাওয়া যায়নি।"));
  const value = request.requestedValue.trim();

  if (request.field === "rollNo") {
    if (!/^\d+$/.test(value)) return conflict(t("রোল নম্বর সঠিক নয়।"));
    const rollNo = Number(value);
    if (rollNo < 1 || rollNo > 500) return conflict(t("রোল নম্বর সঠিক নয়।"));
    const clash = (await store.listStudents()).some(
      (s) => s.id !== student.id && s.classId === student.classId && s.rollNo === rollNo);
    if (clash) return conflict(t("এই শ্রেণিতে এই রোল নম্বর আগেই আছে।"));
    await store.updateStudent(student.id, { rollNo });
  } else if (request.field === "classId") {
    const cls = (await store.listClasses()).find((c) => c.id === value);
    if (!cls) return conflict(t("শ্রেণি পাওয়া যায়নি।"));
    const clash = (await store.listStudents()).some(
      (s) => s.id !== student.id && s.classId === cls.id && s.rollNo === student.rollNo);
    if (clash) {
      return conflict(t("নতুন শ্রেণিতে এই রোল নম্বর আগেই আছে — আগে রোল পরিবর্তন করুন।"));
    }
    await store.updateStudent(student.id, { classId: cls.id, section: cls.section });
  } else if (request.field === "dateOfBirth") {
    if (!isPastDateValue(value)) return conflict(t("জন্মতারিখ সঠিক নয়।"));
    const dob = value.length === 10 ? value + "T00:00:00.000Z" : new Date(value).toISOString();
    await store.updateStudent(student.id, { dateOfBirth: dob });
  } else if (request.field === "bloodGroup") {
    if (!BLOOD_GROUPS.includes(value.toUpperCase())) {
      return conflict(t("রক্তের গ্রুপ সঠিক নয়।"));
    }
    await store.updateStudent(student.id, { bloodGroup: value.toUpperCase() });
  } else {
    return conflict(t("অজানা ফিল্ড পরিবর্তন করা যাবে না।"));
  }
  await store.updateProfileRequestStatus(id, status);
  return { ok: true };
}
