import type {
  Admission, AppNotification, Assignment, Attendance, AttendanceStatus, AuditLog,
  ClassRoom, ContactMessage, Exam, FeeInvoice, GalleryItem, Guardian, LeaveRequest,
  LibraryLoan, Notice, Payment, ProfileChangeRequest, ResultRow, SchoolEvent,
  SiteSettings, Student, Subject, Submission, Teacher, User,
} from "./types";

export { isDemoMode } from "./env";

export type StoreMode = "database" | "demo";

/** Error with a machine-readable code (Prisma-style: P2002 unique, P2025 missing). */
export class StoreError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "StoreError";
    this.code = code;
  }
}
export const uniqueError = (what: string) =>
  new StoreError("P2002", `${what} already exists`);
export const notFoundError = (what: string) =>
  new StoreError("P2025", `${what} not found`);

/**
 * Everything the student dashboard renders, fetched as ONE store call.
 * Prisma implements it as a single relation query (one Neon round
 * trip); the previous path ran getStudentByUserId and then seven
 * parallel list queries, which serialise badly when the pooled
 * connection limit is low.
 */
export interface StudentDashboardData {
  student: Student;
  attendance: Attendance[];
  results: ResultRow[];
  invoices: FeeInvoice[];
  assignments: Assignment[];
  submissions: Submission[];
  /** Latest first, capped at what the dashboard shows. */
  notifications: AppNotification[];
}

export interface PromotionUpdate {
  id: string; classId: string; section: string;
  rollNo: number; lastPromotedYear: number;
}

export interface Store {
  readonly mode: StoreMode;
  ensureSeeded(): Promise<void>;
  getSettings(): Promise<SiteSettings>;
  updateSettings(patch: Partial<SiteSettings>): Promise<SiteSettings>;

  findUserByEmail(email: string): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  /** Batch lookup in one query (avoids N+1 on public teacher/student cards). */
  findUsersByIds(ids: string[]): Promise<User[]>;
  createUser(u: User): Promise<User>;
  deleteUser(id: string): Promise<void>;
  /**
   * Set a new password hash, bump tokenVersion (revokes other sessions)
   * and set mustChangePassword (default false = cleared).
   * Returns the updated user, or null if missing.
   */
  updateUserPassword(
    id: string, passwordHash: string,
    opts?: { mustChangePassword?: boolean },
  ): Promise<User | null>;
  updateUserProfile(id: string, patch: { name?: string; phone?: string | null }): Promise<void>;

  listClasses(): Promise<ClassRoom[]>;
  createClass(c: ClassRoom): Promise<ClassRoom>;
  listSubjects(): Promise<Subject[]>;
  createSubject(s: Subject): Promise<Subject>;
  listStudents(): Promise<Student[]>;
  getStudent(id: string): Promise<Student | null>;
  getStudentByUserId(userId: string): Promise<Student | null>;
  /** Dashboard bundle in one query; null when the user has no student profile. */
  getStudentDashboard(userId: string): Promise<StudentDashboardData | null>;
  createStudent(s: Student): Promise<Student>;
  updateStudent(id: string, patch: Partial<Student>): Promise<Student>;
  deleteStudent(id: string): Promise<void>;
  /** Apply all promotion moves atomically (transaction / validate-then-apply). */
  promoteStudents(updates: PromotionUpdate[]): Promise<void>;
  listTeachers(): Promise<Teacher[]>;
  createTeacher(t: Teacher): Promise<Teacher>;
  updateTeacherAssignments(
    teacherId: string, subjectIds: string[], classIds: string[],
  ): Promise<Teacher>;
  listGuardians(): Promise<Guardian[]>;
  createGuardian(g: Guardian): Promise<Guardian>;
  getTeacherByUserId(userId: string): Promise<Teacher | null>;
  getGuardianByUserId(userId: string): Promise<Guardian | null>;

  listNotices(): Promise<Notice[]>;
  getNotice(id: string): Promise<Notice | null>;
  createNotice(n: Notice): Promise<Notice>;
  deleteNotice(id: string): Promise<void>;
  listGallery(): Promise<GalleryItem[]>;
  createGalleryItem(g: GalleryItem): Promise<GalleryItem>;
  deleteGalleryItem(id: string): Promise<void>;
  listEvents(): Promise<SchoolEvent[]>;
  createEvent(e: SchoolEvent): Promise<SchoolEvent>;
  deleteEvent(id: string): Promise<void>;

  createAdmission(a: Admission): Promise<Admission>;
  listAdmissions(): Promise<Admission[]>;
  getAdmission(id: string): Promise<Admission | null>;
  getAdmissionByTracking(trackingId: string): Promise<Admission | null>;
  updateAdmission(id: string, patch: Partial<Admission>): Promise<Admission>;

  createMessage(m: ContactMessage): Promise<ContactMessage>;
  listMessages(): Promise<ContactMessage[]>;
  markMessageRead(id: string): Promise<void>;

  listAttendanceByStudent(studentId: string): Promise<Attendance[]>;
  listAttendanceByClassDate(classId: string, date: string): Promise<Attendance[]>;
  listAttendanceToday(date: string): Promise<Attendance[]>;
  upsertAttendance(rows: Attendance[]): Promise<void>;

  listExams(): Promise<Exam[]>;
  createExam(e: Exam): Promise<Exam>;
  listResults(): Promise<ResultRow[]>;
  listResultsByStudent(studentId: string): Promise<ResultRow[]>;
  upsertResults(rows: ResultRow[]): Promise<void>;

  listInvoices(): Promise<FeeInvoice[]>;
  listInvoicesByStudent(studentId: string): Promise<FeeInvoice[]>;
  getInvoice(id: string): Promise<FeeInvoice | null>;
  createInvoice(inv: FeeInvoice): Promise<FeeInvoice>;
  /** Bulk insert skipping (student, month, year) duplicates; returns created count. */
  createInvoicesBulk(invs: FeeInvoice[]): Promise<number>;
  /**
   * Conditional: only DUE/OVERDUE invoices transition to PAID.
   * Returns the invoice as it stands after the attempt.
   */
  markInvoicePaid(id: string, trxId: string, method: string): Promise<FeeInvoice>;
  createPayment(p: Payment): Promise<Payment>;
  findPaymentByTrx(trxId: string): Promise<Payment | null>;
  listPayments(): Promise<Payment[]>;

  listAssignments(): Promise<Assignment[]>;
  listAssignmentsByClass(classId: string): Promise<Assignment[]>;
  listSubmissionsByStudent(studentId: string): Promise<Submission[]>;
  createAssignment(a: Assignment): Promise<Assignment>;
  listSubmissions(): Promise<Submission[]>;
  /** Resubmission clears previous feedback/grade. */
  upsertSubmission(s: Submission): Promise<Submission>;
  updateSubmissionFeedback(id: string, feedback: string, grade: string, feedbackEn?: string): Promise<void>;

  listLibraryLoans(studentId: string): Promise<LibraryLoan[]>;
  createLeave(l: LeaveRequest): Promise<LeaveRequest>;
  listLeave(): Promise<LeaveRequest[]>;
  updateLeaveStatus(id: string, status: string): Promise<void>;
  createProfileRequest(r: ProfileChangeRequest): Promise<ProfileChangeRequest>;
  listProfileRequests(): Promise<ProfileChangeRequest[]>;
  updateProfileRequestStatus(id: string, status: string): Promise<void>;

  createNotification(n: AppNotification): Promise<void>;
  listNotifications(userId: string): Promise<AppNotification[]>;
  createAudit(a: AuditLog): Promise<void>;
  listAudit(): Promise<AuditLog[]>;
  /** Complete backup: every collection, never password hashes. Same shape both modes. */
  exportAll(): Promise<Record<string, unknown>>;
}

let cached: Store | null = null;
let cachedPromise: Promise<Store> | null = null;

/**
 * Memoize an async job per instance, but CLEAR the memo when it
 * rejects so the next call retries. A plain `promise ??= job()` keeps
 * a rejected promise forever: one transient cold-start database
 * error then fails every later request on that instance (the portal
 * error page whose Retry button never recovers, while a fresh login
 * on a new instance works).
 */
export function retryableMemo<T>(job: () => Promise<T>): () => Promise<T> {
  let memo: Promise<T> | null = null;
  return () => {
    memo ??= job().catch((e) => {
      memo = null;
      throw e;
    });
    return memo;
  };
}

/**
 * Resolve the store. By default this waits for the one-per-instance
 * seed check, so first-run seeding is complete before any read.
 *
 * `waitForSeed: false` is for latency-critical reads (login, student
 * dashboard): the seed check (one Neon round trip on a cold instance)
 * starts in the background and the caller queries immediately. A
 * caller that finds nothing must `await store.ensureSeeded()` and
 * retry once, which preserves first-run behaviour on an empty
 * database while removing the seed round trip from the happy path.
 */
export async function getStore(
  options?: { waitForSeed?: boolean },
): Promise<Store> {
  const waitForSeed = options?.waitForSeed ?? true;
  if (cached) {
    if (waitForSeed) await cached.ensureSeeded();
    else void cached.ensureSeeded().catch(() => null);
    return cached;
  }
  // Dedupe concurrent cold-instance initialisation.
  cachedPromise ??= (async () => {
    try {
    const hasDb = Boolean(process.env.DATABASE_URL);
    if (hasDb) {
      const { PrismaStore } = await import("./prisma-store");
      cached = new PrismaStore();
    } else {
      const { MemoryStore } = await import("./memory-store");
      cached = await MemoryStore.create();
    }
    return cached;
    } catch (e) {
      cachedPromise = null; // do not poison the instance on a transient failure
      throw e;
    }
  })();
  const store = await cachedPromise;
  if (waitForSeed) await store.ensureSeeded();
  else void store.ensureSeeded().catch(() => null);
  return store;
}

export function storeMode(): StoreMode {
  return process.env.DATABASE_URL ? "database" : "demo";
}

export const uid = (prefix: string) => `${prefix}_${globalThis.crypto.randomUUID()}`;

export type { AttendanceStatus };
