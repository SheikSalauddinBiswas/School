import { cache } from "react";
import { getStore } from "./store";
import { getCachedRawSettings, listCachedClasses, listCachedExams, listCachedSubjects } from "./public-data";
import { attendancePct, overallGpa } from "./grades";
import { getLocale } from "./i18n-server";
import { localizedSettings } from "./settings-i18n";
import type { Student } from "./types";

/**
 * Site settings rendered in the visitor's language: English mode swaps
 * in the *En CMS fields (Bangla fallback when empty). Admin CMS reads
 * the raw settings through the store so both languages stay editable.
 */
export const getSettings = cache(async () => {
  const [settings, locale] = await Promise.all([
    getCachedRawSettings(),
    getLocale(),
  ]);
  return localizedSettings(settings, locale);
});

export async function studentBundle(student: Student) {
  const store = await getStore();
  const [attendance, results, invoices, exams, subjects, classes, assignments, submissions, loans, notifications] =
    await Promise.all([
      store.listAttendanceByStudent(student.id),
      store.listResultsByStudent(student.id),
      store.listInvoicesByStudent(student.id),
      listCachedExams(),
      listCachedSubjects(),
      listCachedClasses(),
      store.listAssignmentsByClass(student.classId),
      store.listSubmissionsByStudent(student.id),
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
    assignments, submissions,
    loans, notifications, byExam,
    classRoom: classes.find((c) => c.id === student.classId) ?? null,
  };
}

/**
 * Student dashboard data in as few round trips as possible: one store
 * query for the student's own rows, in parallel with the cached
 * exams/subjects/classes. The seed check runs in the background; a
 * miss (empty first-run database) waits for it and retries once.
 */
/** Cached reference data is decorative on the dashboard: a cold-cache
 *  failure degrades that section to empty instead of erroring the
 *  whole portal page. The student's own rows are NOT degraded. */
async function safeCached<T>(label: string, fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[portal] cached ${label} failed, rendering without it`, e);
    return [];
  }
}

export async function studentDashboardBundle(userId: string) {
  const store = await getStore({ waitForSeed: false });
  const [dashboard, exams, subjects, classes] = await Promise.all([
    (async () => {
      let first;
      try {
        first = await store.getStudentDashboard(userId);
      } catch (e) {
        // One retry for a transient cold-connection failure; a second
        // failure is real and reaches the error boundary (with digest).
        console.error("[portal] student dashboard query failed, retrying once", e);
        first = await store.getStudentDashboard(userId);
      }
      if (first) return first;
      try {
        await store.ensureSeeded();
      } catch (e) {
        console.error("[portal] seed check failed on dashboard miss", e);
        return null;
      }
      return store.getStudentDashboard(userId);
    })(),
    safeCached("exams", listCachedExams),
    safeCached("subjects", listCachedSubjects),
    safeCached("classes", listCachedClasses),
  ]);
  if (!dashboard) return null;
  const { student, attendance, results, invoices } = dashboard;
  const due = invoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED");
  const dueTotal = due.reduce((s, i) => s + (i.amount - i.discount), 0);
  const byExam = exams.map((exam) => {
    const rows = results.filter((r) => r.examId === exam.id);
    return { exam, rows, gpa: overallGpa(rows) };
  }).filter((x) => x.rows.length > 0);
  return {
    ...dashboard,
    attendancePct: attendancePct(attendance),
    due, dueTotal, exams, subjects, classes, byExam,
    classRoom: classes.find((c) => c.id === student.classId) ?? null,
  };
}

export function classLabel(
  classes: { id: string; name: string; nameEn?: string; section: string }[],
  classId: string,
  locale: "bn" | "en" = "bn",
) {
  const c = classes.find((x) => x.id === classId);
  if (!c) return "—";
  const name = locale === "en" && c.nameEn ? c.nameEn : c.name;
  return `${name} (${c.section})`;
}

/** Today's date (YYYY-MM-DD) in Asia/Dhaka, regardless of server timezone. */
export function todayISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
