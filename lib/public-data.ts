import { unstable_cache } from "next/cache";
import { overallGpa } from "./grades";
import { getStore } from "./store";

/**
 * Cached public-content reads.
 *
 * Every public navigation used to be a fresh server render hitting
 * Neon several times (layout settings + page queries + per-row user
 * lookups), which is the lag md felt on menu clicks. Public content
 * changes rarely, so it is cached server-side with tags and a short
 * revalidate window; CMS/admin writes invalidate the matching tag so
 * edits still appear immediately. Raw rows (both languages) are cached
 * and localisation happens at render, so there is no cross-locale
 * cache poisoning. Portal/auth/API user data is never cached here.
 */

export const PUBLIC_TAGS = {
  settings: "public-settings",
  notices: "public-notices",
  gallery: "public-gallery",
  events: "public-events",
  academics: "public-academics",
  people: "public-people",
} as const;

export type PublicTag = (typeof PUBLIC_TAGS)[keyof typeof PUBLIC_TAGS];

const REVALIDATE_SECONDS = 300;

function cached<T>(
  key: string,
  tag: PublicTag,
  fn: () => Promise<T>,
): () => Promise<T> {
  return unstable_cache(fn, [key], {
    revalidate: REVALIDATE_SECONDS,
    tags: [tag],
  });
}

export const getCachedRawSettings = cached(
  "raw-settings",
  PUBLIC_TAGS.settings,
  async () => (await getStore()).getSettings(),
);

export const listCachedNotices = cached(
  "notices",
  PUBLIC_TAGS.notices,
  async () => (await getStore()).listNotices(),
);

export const listCachedGallery = cached(
  "gallery",
  PUBLIC_TAGS.gallery,
  async () => (await getStore()).listGallery(),
);

export const listCachedEvents = cached(
  "events",
  PUBLIC_TAGS.events,
  async () => (await getStore()).listEvents(),
);

export const listCachedClasses = cached(
  "classes",
  PUBLIC_TAGS.academics,
  async () => (await getStore()).listClasses(),
);

export const listCachedSubjects = cached(
  "subjects",
  PUBLIC_TAGS.academics,
  async () => (await getStore()).listSubjects(),
);

export const listCachedExams = cached(
  "exams",
  PUBLIC_TAGS.academics,
  async () => (await getStore()).listExams(),
);

export interface TeacherCard {
  id: string;
  name: string;
  nameEn: string;
  designation: string;
  designationEn: string;
  department: string;
  departmentEn: string;
  employeeId: string;
  subjectIds: string[];
  classIds: string[];
}

/** Teachers joined with their user names in one cached pass (no N+1 per request). */
export const listCachedTeacherCards = cached(
  "teacher-cards",
  PUBLIC_TAGS.people,
  async (): Promise<TeacherCard[]> => {
    const store = await getStore();
    const teachers = await store.listTeachers();
    // One batched user query instead of one per teacher: on a cold
    // cache miss (first /academics visit after deploy) the N+1 round
    // trips to Neon were the slow path.
    const users = await store.findUsersByIds(teachers.map((t) => t.userId));
    const userById = new Map(users.map((u) => [u.id, u]));
    return teachers.map((teacher) => {
        const user = userById.get(teacher.userId);
        return {
          id: teacher.id,
          name: user?.name ?? "",
          nameEn: user?.nameEn ?? "",
          designation: teacher.designation,
          designationEn: teacher.designationEn,
          department: teacher.department,
          departmentEn: teacher.departmentEn,
          employeeId: teacher.employeeId,
          subjectIds: teacher.subjectIds,
          classIds: teacher.classIds,
        };
      });
  },
);

export interface TopStudent {
  id: string;
  name: string;
  nameEn: string;
  gpa: number;
  className: string;
  classNameEn: string;
  section: string;
}

/**
 * Home-page top students by GPA. Previously this ran two queries per
 * student on every home navigation; now one cached computation,
 * invalidated when marks or students change.
 */
export const listCachedTopStudents = cached(
  "top-students",
  PUBLIC_TAGS.people,
  async (): Promise<TopStudent[]> => {
    const store = await getStore();
    const [students, classes, allResults] = await Promise.all([
      store.listStudents(),
      store.listClasses(),
      store.listResults(),
    ]);
    const resultsByStudent = new Map<string, typeof allResults>();
    for (const row of allResults) {
      const list = resultsByStudent.get(row.studentId) ?? [];
      list.push(row);
      resultsByStudent.set(row.studentId, list);
    }
    const users = await store.findUsersByIds(students.map((st) => st.userId));
    const userById = new Map(users.map((u) => [u.id, u]));
    const ranked = students.map((student) => {
        const results = resultsByStudent.get(student.id) ?? [];
        const examIds = Array.from(new Set(results.map((r) => r.examId)));
        const gpas = examIds
          .map((examId) => results.filter((r) => r.examId === examId))
          .filter((rows) => rows.length >= 4)
          .map((rows) => overallGpa(rows));
        const user = userById.get(student.userId);
        const classRoom = classes.find((c) => c.id === student.classId);
        return {
          id: student.id,
          name: user?.name ?? "",
          nameEn: user?.nameEn ?? "",
          gpa: gpas.length ? Math.max(...gpas) : 0,
          className: classRoom?.name ?? "",
          classNameEn: classRoom?.nameEn ?? "",
          section: classRoom?.section ?? student.section,
        };
      });
    return ranked
      .filter((s) => s.gpa > 0)
      .sort((a, b) => b.gpa - a.gpa)
      .slice(0, 3);
  },
);
