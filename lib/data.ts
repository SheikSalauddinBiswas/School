import { getStore } from "./store";
import { attendancePct, overallGpa } from "./grades";
import { getLocale } from "./i18n-server";
import { localizedSettings } from "./settings-i18n";
import type { Student } from "./types";

/**
 * Site settings rendered in the visitor's language: English mode swaps
 * in the *En CMS fields (Bangla fallback when empty). Admin CMS reads
 * the raw settings through the store so both languages stay editable.
 */
export async function getSettings() {
  const store = await getStore();
  const [settings, locale] = await Promise.all([
    store.getSettings(),
    getLocale(),
  ]);
  return localizedSettings(settings, locale);
}

export async function studentBundle(student: Student) {
  const store = await getStore();
  const [attendance, results, invoices, exams, subjects, classes, assignments, submissions, loans, notifications] =
    await Promise.all([
      store.listAttendanceByStudent(student.id),
      store.listResultsByStudent(student.id),
      store.listInvoicesByStudent(student.id),
      store.listExams(),
      store.listSubjects(),
      store.listClasses(),
      store.listAssignments(),
      store.listSubmissions(),
      store.listLibraryLoans(student.id),
      store.listNotifications(student.userId),
    ]);
  const due = invoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED");
  const dueTotal = due.reduce((s, i) => s + (i.amount - i.discount), 0);
  const byExam = exams.map((exam) => {
    const rows = results.filter((r) => r.examId === exam.id);
    return { exam, rows, gpa: overallGpa(rows) };
  }).filter((x) => x.rows.length > 0);
  return {
    student, attendance, attendancePct: attendancePct(attendance),
    results, invoices, due, dueTotal, exams, subjects, classes,
    assignments: assignments.filter((a) => a.classId === student.classId),
    submissions: submissions.filter((s) => s.studentId === student.id),
    loans, notifications, byExam,
    classRoom: classes.find((c) => c.id === student.classId) ?? null,
  };
}

export function classLabel(
  classes: { id: string; name: string; section: string }[],
  classId: string,
) {
  const c = classes.find((x) => x.id === classId);
  return c ? `${c.name} (${c.section})` : "—";
}

/** Today's date (YYYY-MM-DD) in Asia/Dhaka, regardless of server timezone. */
export function todayISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
