import { prisma } from "./db";
import { shouldSeedDemoData } from "./env";
import { buildSeed, DEFAULT_SETTINGS, SEED_ENGLISH_PATCHES, type SeedCollections } from "./seed-data";
import { seededEn } from "./content-i18n";
import { fillMissingEnglishSettings } from "./settings-i18n";
import { notFoundError, retryableMemo, type PromotionUpdate, type Store } from "./store";
import type {
  Admission, Assignment, Attendance, ClassRoom, Exam, FeeInvoice, Guardian,
  Notice, Payment, ResultRow, SiteSettings, Student, Subject, Submission,
  Teacher, User,
} from "./types";

/**
 * Insert the demo seed if the database is empty (guarded on the settings
 * row), all in one transaction. Concurrent first-requests race safely:
 * the loser hits a unique conflict and treats the DB as seeded.
 * Callers must gate this behind DEMO_MODE / SEED_DEMO_DATA (see
 * PrismaStore.ensureSeeded); prisma/seed.ts calls it explicitly.
 */
export async function seedDatabaseIfEmpty(): Promise<boolean> {
  const existing = await prisma.siteSettings.findUnique({ where: { id: "main" } });
  if (existing) return false;
  const s = await buildSeed();
  try {
    await prisma.$transaction(async (tx) => {
    await tx.siteSettings.create({ data: s.settings });
    await tx.user.createMany({ data: s.users });
    await tx.classRoom.createMany({ data: s.classes });
      await tx.subject.createMany({ data: s.subjects });
      await tx.student.createMany({
      data: s.students.map((x) => ({ ...x, dateOfBirth: x.dateOfBirth ? new Date(x.dateOfBirth) : null })),
      });
      for (const t of s.teachers) {
      const { subjectIds, classIds, ...rest } = t;
      await tx.teacher.create({
        data: {
          ...rest, joiningDate: new Date(t.joiningDate),
          subjectLinks: { create: subjectIds.map((subjectId) => ({ subjectId })) },
          classLinks: { create: classIds.map((classId) => ({ classId })) },
        },
      });
      }
      await tx.guardian.createMany({ data: s.guardians });
      await tx.exam.createMany({ data: s.exams });
      await tx.attendance.createMany({
      data: s.attendance.map((a) => ({ ...a, date: new Date(a.date + "T00:00:00Z") })),
      });
      await tx.result.createMany({ data: s.results });
      await tx.feeInvoice.createMany({
      data: s.invoices.map((i) => ({
        ...i, dueDate: new Date(i.dueDate),
        paidAt: i.paidAt ? new Date(i.paidAt) : null,
      })),
      });
      await tx.admission.createMany({
      data: s.admissions.map((a) => ({
        ...a, dateOfBirth: a.dateOfBirth ? new Date(a.dateOfBirth) : null,
        createdAt: new Date(a.createdAt),
        paymentStatus: a.paymentStatus as "PAID",
      })),
      });
      await tx.notice.createMany({
      data: s.notices.map((n) => ({ ...n, publishedAt: new Date(n.publishedAt) })),
      });
      await tx.galleryItem.createMany({ data: s.gallery });
      await tx.event.createMany({
      data: s.events.map((e) => ({ ...e, startsAt: new Date(e.startsAt) })),
      });
      await tx.assignment.createMany({
      data: s.assignments.map((a) => ({
        ...a, dueAt: new Date(a.dueAt), createdAt: new Date(a.createdAt),
      })),
      });
      await tx.submission.createMany({
      data: s.submissions.map((x) => ({ ...x, submittedAt: new Date(x.submittedAt) })),
      });
      await tx.libraryLoan.createMany({
      data: s.libraryLoans.map((l) => ({
        ...l, borrowedAt: new Date(l.borrowedAt), dueAt: new Date(l.dueAt),
        returnedAt: l.returnedAt ? new Date(l.returnedAt) : null,
      })),
      });
      await tx.leaveRequest.createMany({
      data: s.leaveRequests.map((l) => ({
        ...l, fromDate: new Date(l.fromDate), toDate: new Date(l.toDate),
        createdAt: new Date(l.createdAt), status: l.status as "PENDING",
      })),
      });
      await tx.message.createMany({
      data: s.messages.map((m) => ({ ...m, createdAt: new Date(m.createdAt) })),
      });
    await tx.notification.createMany({
      data: s.notifications.map((n) => ({ ...n, createdAt: new Date(n.createdAt) })),
    });
    await tx.auditLog.createMany({
      data: s.auditLogs.map((a) => ({ ...a, createdAt: new Date(a.createdAt) })),
    });
      if (s.profileRequests.length > 0) {
        await tx.profileChangeRequest.createMany({
          data: s.profileRequests.map((r) => ({
            ...r, createdAt: new Date(r.createdAt), status: r.status as "PENDING",
          })),
        });
      }
    }, { timeout: 120000 });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return false; // lost the seed race
    throw e;
  }
  return true;
}

const d = (v: Date | null) => (v ? v.toISOString() : null);
const mapStudent = (s: Record<string, unknown>): Student => ({
  ...(s as unknown as Student),
  dateOfBirth: d(s.dateOfBirth as Date | null),
});
const mapTeacher = (t: Record<string, unknown>): Teacher => {
  const links = t as unknown as {
    subjectLinks?: { subjectId: string }[]; classLinks?: { classId: string }[];
    joiningDate: Date;
  };
  const rest = { ...t }; delete rest.subjectLinks; delete rest.classLinks;
  return {
    ...(rest as unknown as Teacher),
    joiningDate: (links.joiningDate as Date).toISOString(),
    subjectIds: (links.subjectLinks ?? []).map((x) => x.subjectId),
    classIds: (links.classLinks ?? []).map((x) => x.classId),
  };
};
const teacherInclude = { subjectLinks: true, classLinks: true } as const;


/**
 * Fill only empty *En columns on rows seeded before the English content
 * fields existed (live Neon data). Admin-entered English is never
 * overwritten: every update is guarded on the English field being empty,
 * and seeded patches only apply to the known seeded ids. One cheap
 * count query per server instance decides whether any work is needed.
 */
async function fillMissingContentEnglish(): Promise<void> {
  // Trigger ONLY on the known seeded rows. A prefix match also catches
  // admin-created rows (uid("ntc")/uid("usr")) whose English field was
  // left empty, which re-ran this whole multi-query job on every cold
  // serverless instance and blocked the first request (login) for many
  // seconds over Neon.
  const seededNoticeIds = Object.keys(SEED_ENGLISH_PATCHES.notice ?? {});
  const [noticeMissing, userMissing] = await Promise.all([
    prisma.notice.count({ where: { id: { in: seededNoticeIds }, titleEn: "" } }),
    prisma.user.count({ where: { id: "usr_admin", nameEn: "" } }),
  ]);
  if (noticeMissing === 0 && userMissing === 0) return;
  const db = prisma as unknown as Record<string, {
    updateMany: (args: unknown) => Promise<unknown>;
    findMany: (args: unknown) => Promise<Record<string, unknown>[]>;
  }>;
  const jobs: Promise<unknown>[] = [];
  for (const [model, rows] of Object.entries(SEED_ENGLISH_PATCHES)) {
    for (const [id, patch] of Object.entries(rows)) {
      for (const [field, value] of Object.entries(patch)) {
        jobs.push(db[model].updateMany({
          where: { id, [field]: "" }, data: { [field]: value },
        }));
      }
    }
  }
  // People/classes/subjects/etc: translate exact seeded strings.
  const byName: [string, string, string][] = [
    ["user", "name", "nameEn"], ["classRoom", "name", "nameEn"],
    ["subject", "name", "nameEn"], ["teacher", "designation", "designationEn"],
    ["teacher", "department", "departmentEn"],
    ["student", "guardianName", "guardianNameEn"],
    ["student", "address", "addressEn"],
    ["guardian", "relation", "relationEn"],
    ["admission", "applicantName", "applicantNameEn"],
    ["admission", "classApplied", "classAppliedEn"],
    ["admission", "guardianName", "guardianNameEn"],
    ["admission", "previousSchool", "previousSchoolEn"],
    ["message", "name", "nameEn"], ["message", "subject", "subjectEn"],
    ["message", "body", "bodyEn"],
    ["notification", "title", "titleEn"], ["notification", "body", "bodyEn"],
    ["leaveRequest", "reason", "reasonEn"],
    ["submission", "content", "contentEn"],
    ["submission", "feedback", "feedbackEn"],
    ["auditLog", "actorName", "actorNameEn"],
  ];
  for (const [model, bnField, enField] of byName) {
    jobs.push((async () => {
      const rows = await db[model].findMany({
        where: { [enField]: "" }, select: { id: true, [bnField]: true },
      });
      await Promise.all(rows.map(async (row) => {
        const bn = row[bnField];
        const en = typeof bn === "string" ? seededEn(bn) : undefined;
        if (!en) return;
        await db[model].updateMany({
          where: { id: row.id, [enField]: "" }, data: { [enField]: en },
        });
      }));
    })());
  }
  await Promise.all(jobs);
}

export class PrismaStore implements Store {
  readonly mode = "database" as const;
  // Retryable memo: concurrent first requests on a cold instance
  // share one seed check, but a transient failure (Neon cold start /
  // pool timeout) clears the memo so the next request retries instead
  // of failing forever on this instance.
  private runSeedCheck = retryableMemo(async () => {
    // Demo data is seeded into a real database ONLY when explicitly
    // opted in (DEMO_MODE=true or SEED_DEMO_DATA=true).
    if (shouldSeedDemoData()) await seedDatabaseIfEmpty();
  });
  private fillPromise: Promise<void> | null = null;

  async ensureSeeded() {
    await this.runSeedCheck();
    // English backfill is cosmetic (rendering already falls back to the
    // seeded dictionary), so it must never block a request — least of
    // all login on a cold instance. Run it once per instance in the
    // background; it is idempotent and retries on the next instance.
    this.fillPromise ??= fillMissingContentEnglish().catch((e) => {
      console.error("[i18n] english fill failed", e);
      this.fillPromise = null; // retry on a later request/instance
    });
    void this.fillPromise;
  }

  async getSettings(): Promise<SiteSettings> {
    const s = await prisma.siteSettings.findUnique({ where: { id: "main" } });
    // Empty/unseeded database: serve defaults instead of throwing.
    if (!s) return { ...DEFAULT_SETTINGS };
    // Rows seeded before the English settings fields existed have empty
    // *En columns: fill only those from the defaults (admin-entered
    // English is never overwritten) and persist the fill once.
    const { settings, patch } = fillMissingEnglishSettings(s);
    if (Object.keys(patch).length > 0) {
      await prisma.siteSettings
        .update({ where: { id: "main" }, data: patch })
        .catch(() => null);
    }
    return settings;
  }
  async updateSettings(patch: Partial<SiteSettings>) {
    const { id: _id, ...rest } = patch;
    void _id;
    return prisma.siteSettings.upsert({
      where: { id: "main" },
      create: { ...DEFAULT_SETTINGS, ...rest, id: "main" },
      update: rest,
    });
  }

  async findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email: email.toLowerCase() } }) as Promise<User | null>;
  }
  async findUserById(id: string) {
    return prisma.user.findUnique({ where: { id } }) as Promise<User | null>;
  }
  async findUsersByIds(ids: string[]) {
    if (ids.length === 0) return [];
    return prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
    }) as Promise<User[]>;
  }
  async createUser(u: User) {
    return prisma.user.create({
      data: { ...u, email: u.email.toLowerCase() },
    }) as Promise<User>;
  }
  async deleteUser(id: string) { await prisma.user.delete({ where: { id } }); }
  async updateUserPassword(
    id: string, passwordHash: string, opts?: { mustChangePassword?: boolean },
  ) {
    try {
      const r = await prisma.user.update({
        where: { id },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
          mustChangePassword: opts?.mustChangePassword ?? false,
        },
      });
      return r as User;
    } catch (e) {
      if ((e as { code?: string }).code === "P2025") return null;
      throw e;
    }
  }
  async updateUserProfile(id: string, patch: { name?: string; phone?: string | null }) {
    await prisma.user.update({ where: { id }, data: patch });
  }

  async listClasses() { return prisma.classRoom.findMany({ orderBy: { level: "asc" } }); }
  async createClass(c: ClassRoom) { return prisma.classRoom.create({ data: c }); }
  async listSubjects() { return prisma.subject.findMany({ orderBy: [{ classLevel: "asc" }, { code: "asc" }] }); }
  async createSubject(s: Subject) { return prisma.subject.create({ data: s }); }
  async listStudents() {
    const rows = await prisma.student.findMany({ orderBy: [{ classId: "asc" }, { rollNo: "asc" }] });
    return rows.map((r) => mapStudent(r as unknown as Record<string, unknown>));
  }
  async getStudent(id: string) {
    const r = await prisma.student.findUnique({ where: { id } });
    return r ? mapStudent(r as unknown as Record<string, unknown>) : null;
  }
  async getStudentByUserId(userId: string) {
    const r = await prisma.student.findUnique({ where: { userId } });
    return r ? mapStudent(r as unknown as Record<string, unknown>) : null;
  }
  async getStudentDashboard(userId: string) {
    // One relation query = one Neon round trip for the whole student
    // dashboard, instead of student + seven parallel list queries
    // (which serialise when the pooled connection limit is low).
    const r = await prisma.student.findUnique({
      where: { userId },
      include: {
        attendance: { orderBy: { date: "desc" } },
        results: true,
        feeInvoices: { orderBy: [{ year: "desc" }, { month: "desc" }] },
        submissions: { orderBy: { submittedAt: "desc" } },
        classRoom: {
          select: { assignments: { orderBy: { dueAt: "asc" } } },
        },
        user: {
          select: {
            notifications: { orderBy: { createdAt: "desc" }, take: 8 },
          },
        },
      },
    });
    if (!r) return null;
    const { attendance, results, feeInvoices, submissions, classRoom, user, ...student } = r;
    return {
      student: mapStudent(student as unknown as Record<string, unknown>),
      attendance: attendance.map((a) =>
        this.mapAttendance(a as unknown as Record<string, unknown>)),
      results: results as unknown as ResultRow[],
      invoices: feeInvoices.map((i) =>
        this.mapInvoice(i as unknown as Record<string, unknown>)),
      assignments: (classRoom?.assignments ?? []).map((a) =>
        this.mapAssignment(a as unknown as Record<string, unknown>)),
      submissions: submissions.map((s) => ({
        ...s, submittedAt: s.submittedAt.toISOString(),
      })) as Submission[],
      notifications: (user?.notifications ?? []).map((n) => ({
        ...n, createdAt: n.createdAt.toISOString(),
      })),
    };
  }
  async createStudent(s: Student) {
    const r = await prisma.student.create({
      data: { ...s, dateOfBirth: s.dateOfBirth ? new Date(s.dateOfBirth) : null },
    });
    return mapStudent(r as unknown as Record<string, unknown>);
  }
  async updateStudent(id: string, patch: Partial<Student>) {
    const { dateOfBirth, ...rest } = patch;
    const r = await prisma.student.update({
      where: { id },
      data: { ...rest, ...(dateOfBirth !== undefined
        ? { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null } : {}) },
    });
    return mapStudent(r as unknown as Record<string, unknown>);
  }
  async deleteStudent(id: string) { await prisma.student.delete({ where: { id } }); }
  async promoteStudents(updates: PromotionUpdate[]) {
    await prisma.$transaction(updates.map((u) =>
      prisma.student.update({
        where: { id: u.id },
        data: {
          classId: u.classId, section: u.section,
          rollNo: u.rollNo, lastPromotedYear: u.lastPromotedYear,
        },
      })));
  }
  async listTeachers() {
    const rows = await prisma.teacher.findMany({ include: teacherInclude, orderBy: { employeeId: "asc" } });
    return rows.map((r) => mapTeacher(r as unknown as Record<string, unknown>));
  }
  async createTeacher(t: Teacher) {
    const { subjectIds, classIds, ...rest } = t;
    const r = await prisma.teacher.create({
      data: {
        ...rest, joiningDate: new Date(t.joiningDate),
        subjectLinks: { create: subjectIds.map((subjectId) => ({ subjectId })) },
        classLinks: { create: classIds.map((classId) => ({ classId })) },
      },
      include: teacherInclude,
    });
    return mapTeacher(r as unknown as Record<string, unknown>);
  }
  async updateTeacherAssignments(teacherId: string, subjectIds: string[], classIds: string[]) {
    await prisma.$transaction([
      prisma.teacherSubject.deleteMany({ where: { teacherId } }),
      prisma.teacherClass.deleteMany({ where: { teacherId } }),
      prisma.teacherSubject.createMany({
        data: [...new Set(subjectIds)].map((subjectId) => ({ teacherId, subjectId })),
      }),
      prisma.teacherClass.createMany({
        data: [...new Set(classIds)].map((classId) => ({ teacherId, classId })),
      }),
    ]);
    const r = await prisma.teacher.findUnique({
      where: { id: teacherId }, include: teacherInclude,
    });
    if (!r) throw notFoundError("Teacher");
    return mapTeacher(r as unknown as Record<string, unknown>);
  }
  async listGuardians() { return prisma.guardian.findMany(); }
  async createGuardian(g: Guardian) { return prisma.guardian.create({ data: g }); }
  async getTeacherByUserId(userId: string) {
    const r = await prisma.teacher.findUnique({ where: { userId }, include: teacherInclude });
    return r ? mapTeacher(r as unknown as Record<string, unknown>) : null;
  }
  async getGuardianByUserId(userId: string) {
    return prisma.guardian.findUnique({ where: { userId } });
  }

  async listNotices() {
    const rows = await prisma.notice.findMany({
      orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
    });
    return rows.map((n) => ({ ...n, publishedAt: n.publishedAt.toISOString() })) as Notice[];
  }
  async getNotice(id: string) {
    const n = await prisma.notice.findUnique({ where: { id } });
    return n ? ({ ...n, publishedAt: n.publishedAt.toISOString() } as Notice) : null;
  }
  async createNotice(n: Notice) {
    const r = await prisma.notice.create({
      data: { ...n, publishedAt: new Date(n.publishedAt) },
    });
    return { ...r, publishedAt: r.publishedAt.toISOString() } as Notice;
  }
  async deleteNotice(id: string) { await prisma.notice.delete({ where: { id } }); }
  async listGallery() { return prisma.galleryItem.findMany(); }
  async createGalleryItem(g: SeedCollections["gallery"][number]) {
    return prisma.galleryItem.create({ data: g });
  }
  async deleteGalleryItem(id: string) {
    await prisma.galleryItem.delete({ where: { id } });
  }
  async listEvents() {
    const rows = await prisma.event.findMany({ orderBy: { startsAt: "asc" } });
    return rows.map((e) => ({ ...e, startsAt: e.startsAt.toISOString() }));
  }
  async createEvent(e: SeedCollections["events"][number]) {
    const r = await prisma.event.create({ data: { ...e, startsAt: new Date(e.startsAt) } });
    return { ...r, startsAt: r.startsAt.toISOString() };
  }
  async deleteEvent(id: string) { await prisma.event.delete({ where: { id } }); }

  private mapAdmission(a: Record<string, unknown>): Admission {
    return {
      ...(a as unknown as Admission),
      dateOfBirth: d(a.dateOfBirth as Date | null),
      createdAt: (a.createdAt as Date).toISOString(),
    };
  }
  async createAdmission(a: Admission) {
    const r = await prisma.admission.create({
      data: {
        ...a,
        dateOfBirth: a.dateOfBirth ? new Date(a.dateOfBirth) : null,
        createdAt: new Date(a.createdAt),
        paymentStatus: a.paymentStatus as "PAID" | "PENDING" | "FAILED",
      },
    });
    return this.mapAdmission(r as unknown as Record<string, unknown>);
  }
  async listAdmissions() {
    const rows = await prisma.admission.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => this.mapAdmission(r as unknown as Record<string, unknown>));
  }
  async getAdmission(id: string) {
    const r = await prisma.admission.findUnique({ where: { id } });
    return r ? this.mapAdmission(r as unknown as Record<string, unknown>) : null;
  }
  async getAdmissionByTracking(trackingId: string) {
    const r = await prisma.admission.findUnique({
      where: { trackingId: trackingId.toUpperCase() },
    });
    return r ? this.mapAdmission(r as unknown as Record<string, unknown>) : null;
  }
  async updateAdmission(id: string, patch: Partial<Admission>) {
    const { dateOfBirth, paymentStatus, ...rest } = patch; delete (rest as Record<string, unknown>).createdAt;
    const r = await prisma.admission.update({
      where: { id },
      data: {
        ...rest,
        ...(dateOfBirth !== undefined
          ? { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null } : {}),
        ...(paymentStatus ? { paymentStatus: paymentStatus as "PAID" | "PENDING" | "FAILED" } : {}),
      },
    });
    return this.mapAdmission(r as unknown as Record<string, unknown>);
  }

  async createMessage(m: SeedCollections["messages"][number]) {
    const r = await prisma.message.create({ data: { ...m, createdAt: new Date(m.createdAt) } });
    return { ...r, createdAt: r.createdAt.toISOString() };
  }
  async listMessages() {
    const rows = await prisma.message.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }));
  }
  async markMessageRead(id: string) {
    await prisma.message.update({ where: { id }, data: { isRead: true } });
  }

  private mapAttendance(a: Record<string, unknown>): Attendance {
    return {
      ...(a as unknown as Attendance),
      date: (a.date as Date).toISOString().slice(0, 10),
    };
  }
  async listAttendanceByStudent(studentId: string) {
    const rows = await prisma.attendance.findMany({
      where: { studentId }, orderBy: { date: "desc" },
    });
    return rows.map((r) => this.mapAttendance(r as unknown as Record<string, unknown>));
  }
  async listAttendanceByClassDate(classId: string, date: string) {
    const rows = await prisma.attendance.findMany({
      where: { date: new Date(date + "T00:00:00Z"), student: { classId } },
    });
    return rows.map((r) => this.mapAttendance(r as unknown as Record<string, unknown>));
  }
  async listAttendanceToday(date: string) {
    const rows = await prisma.attendance.findMany({
      where: { date: new Date(date + "T00:00:00Z") },
    });
    return rows.map((r) => this.mapAttendance(r as unknown as Record<string, unknown>));
  }
  async upsertAttendance(rows: Attendance[]) {
    await prisma.$transaction(rows.map((row) =>
      prisma.attendance.upsert({
        where: { studentId_date: { studentId: row.studentId, date: new Date(row.date + "T00:00:00Z") } },
        create: { ...row, date: new Date(row.date + "T00:00:00Z") },
        update: { status: row.status, markedById: row.markedById },
      })));
  }

  async listExams() { return prisma.exam.findMany(); }
  async createExam(e: Exam) { return prisma.exam.create({ data: e }); }
  async listResults() {
    return prisma.result.findMany() as Promise<ResultRow[]>;
  }
  async listResultsByStudent(studentId: string) {
    return prisma.result.findMany({ where: { studentId } }) as Promise<ResultRow[]>;
  }
  async upsertResults(rows: ResultRow[]) {
    await prisma.$transaction(rows.map((row) =>
      prisma.result.upsert({
        where: {
          studentId_examId_subjectId: {
            studentId: row.studentId, examId: row.examId, subjectId: row.subjectId,
          },
        },
        create: row,
        update: { marks: row.marks, grade: row.grade, gpa: row.gpa },
      })));
  }

  private mapInvoice(i: Record<string, unknown>): FeeInvoice {
    return {
      ...(i as unknown as FeeInvoice),
      dueDate: (i.dueDate as Date).toISOString(),
      paidAt: d(i.paidAt as Date | null),
    };
  }
  async listInvoices() {
    const rows = await prisma.feeInvoice.findMany({ orderBy: [{ year: "desc" }, { month: "desc" }] });
    return rows.map((r) => this.mapInvoice(r as unknown as Record<string, unknown>));
  }
  async listInvoicesByStudent(studentId: string) {
    const rows = await prisma.feeInvoice.findMany({
      where: { studentId }, orderBy: [{ year: "desc" }, { month: "desc" }],
    });
    return rows.map((r) => this.mapInvoice(r as unknown as Record<string, unknown>));
  }
  async getInvoice(id: string) {
    const r = await prisma.feeInvoice.findUnique({ where: { id } });
    return r ? this.mapInvoice(r as unknown as Record<string, unknown>) : null;
  }
  async createInvoice(inv: FeeInvoice) {
    const r = await prisma.feeInvoice.create({
      data: {
        ...inv, dueDate: new Date(inv.dueDate),
        paidAt: inv.paidAt ? new Date(inv.paidAt) : null,
      },
    });
    return this.mapInvoice(r as unknown as Record<string, unknown>);
  }
  async createInvoicesBulk(invs: FeeInvoice[]) {
    if (invs.length === 0) return 0;
    const r = await prisma.feeInvoice.createMany({
      data: invs.map((inv) => ({
        ...inv, dueDate: new Date(inv.dueDate),
        paidAt: inv.paidAt ? new Date(inv.paidAt) : null,
      })),
      skipDuplicates: true,
    });
    return r.count;
  }
  async markInvoicePaid(id: string, trxId: string, method: string) {
    // Conditional transition: only DUE/OVERDUE can become PAID.
    await prisma.feeInvoice.updateMany({
      where: { id, status: { in: ["DUE", "OVERDUE"] } },
      data: { status: "PAID", trxId, method, paidAt: new Date() },
    });
    const r = await prisma.feeInvoice.findUnique({ where: { id } });
    if (!r) throw notFoundError("Invoice");
    return this.mapInvoice(r as unknown as Record<string, unknown>);
  }
  async createPayment(p: Payment) {
    const r = await prisma.payment.create({
      data: {
        id: p.id, invoiceId: p.invoiceId, studentId: p.studentId,
        amount: p.amount, method: p.method, trxId: p.trxId,
        status: (p.status as "PAID") ?? "PAID",
      },
    });
    return { ...r, createdAt: r.createdAt.toISOString() };
  }
  async findPaymentByTrx(trxId: string) {
    const r = await prisma.payment.findUnique({ where: { trxId } });
    return r ? { ...r, createdAt: r.createdAt.toISOString() } : null;
  }
  async listPayments(): Promise<Payment[]> {
    const rows = await prisma.payment.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) as Payment[];
  }

  private mapAssignment(a: Record<string, unknown>): Assignment {
    return {
      ...(a as unknown as Assignment),
      dueAt: (a.dueAt as Date).toISOString(),
      createdAt: (a.createdAt as Date).toISOString(),
    };
  }
  async listAssignments() {
    const rows = await prisma.assignment.findMany({ orderBy: { dueAt: "asc" } });
    return rows.map((r) => this.mapAssignment(r as unknown as Record<string, unknown>));
  }
  async createAssignment(a: Assignment) {
    const r = await prisma.assignment.create({
      data: { ...a, dueAt: new Date(a.dueAt), createdAt: new Date(a.createdAt) },
    });
    return this.mapAssignment(r as unknown as Record<string, unknown>);
  }
  async listAssignmentsByClass(classId: string) {
    const rows = await prisma.assignment.findMany({
      where: { classId }, orderBy: { dueAt: "asc" },
    });
    return rows.map((r) => this.mapAssignment(r as unknown as Record<string, unknown>));
  }
  async listSubmissionsByStudent(studentId: string) {
    const rows = await prisma.submission.findMany({
      where: { studentId }, orderBy: { submittedAt: "desc" },
    });
    return rows.map((s) => ({ ...s, submittedAt: s.submittedAt.toISOString() })) as Submission[];
  }
  async listSubmissions() {
    const rows = await prisma.submission.findMany({ orderBy: { submittedAt: "desc" } });
    return rows.map((s) => ({ ...s, submittedAt: s.submittedAt.toISOString() })) as Submission[];
  }
  async upsertSubmission(s: Submission) {
    const r = await prisma.submission.upsert({
      where: { assignmentId_studentId: { assignmentId: s.assignmentId, studentId: s.studentId } },
      create: { ...s, submittedAt: new Date(s.submittedAt) },
      update: { content: s.content, submittedAt: new Date(s.submittedAt), feedback: null, grade: null },
    });
    return { ...r, submittedAt: r.submittedAt.toISOString() } as Submission;
  }
  async updateSubmissionFeedback(id: string, feedback: string, grade: string, feedbackEn = "") {
    await prisma.submission.update({ where: { id }, data: { feedback, feedbackEn, grade } });
  }

  async listLibraryLoans(studentId: string) {
    const rows = await prisma.libraryLoan.findMany({ where: { studentId } });
    return rows.map((l) => ({
      ...l, borrowedAt: l.borrowedAt.toISOString(), dueAt: l.dueAt.toISOString(),
      returnedAt: d(l.returnedAt),
    }));
  }
  async createLeave(l: SeedCollections["leaveRequests"][number]) {
    const r = await prisma.leaveRequest.create({
      data: {
        ...l, fromDate: new Date(l.fromDate), toDate: new Date(l.toDate),
        createdAt: new Date(l.createdAt), status: l.status as "PENDING",
      },
    });
    return {
      ...r, fromDate: r.fromDate.toISOString(), toDate: r.toDate.toISOString(),
      createdAt: r.createdAt.toISOString(),
    };
  }
  async listLeave() {
    const rows = await prisma.leaveRequest.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((l) => ({
      ...l, fromDate: l.fromDate.toISOString(), toDate: l.toDate.toISOString(),
      createdAt: l.createdAt.toISOString(),
    }));
  }
  async updateLeaveStatus(id: string, status: string) {
    await prisma.leaveRequest.update({
      where: { id }, data: { status: status as "APPROVED" | "REJECTED" },
    });
  }
  async createProfileRequest(r: SeedCollections["profileRequests"][number]) {
    const row = await prisma.profileChangeRequest.create({
      data: { ...r, createdAt: new Date(r.createdAt), status: r.status as "PENDING" },
    });
    return { ...row, createdAt: row.createdAt.toISOString() };
  }
  async listProfileRequests() {
    const rows = await prisma.profileChangeRequest.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
  }
  async updateProfileRequestStatus(id: string, status: string) {
    await prisma.profileChangeRequest.update({
      where: { id }, data: { status: status as "APPROVED" | "REJECTED" },
    });
  }

  async createNotification(n: SeedCollections["notifications"][number]) {
    await prisma.notification.create({
      data: { ...n, createdAt: new Date(n.createdAt) },
    });
  }
  async listNotifications(userId: string) {
    const rows = await prisma.notification.findMany({
      where: { userId }, orderBy: { createdAt: "desc" },
    });
    return rows.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() }));
  }
  async createAudit(a: SeedCollections["auditLogs"][number]) {
    await prisma.auditLog.create({ data: { ...a, createdAt: new Date(a.createdAt) } });
  }
  async listAudit() {
    const rows = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" }, take: 200,
    });
    return rows.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }));
  }
  async exportAll() {
    const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
    const [
      settings, users, classes, subjects, students, teachers, guardians,
      attendance, exams, results, invoices, payments, admissions, notices,
      gallery, events, assignments, submissions, libraryLoans, leaveRequests,
      profileRequests, messages, notifications, auditLogs,
    ] = await Promise.all([
      this.getSettings(),
      prisma.user.findMany({
        select: {
          id: true, email: true, name: true, role: true, phone: true,
          avatarUrl: true, isActive: true, tokenVersion: true,
          mustChangePassword: true,
        },
      }),
      this.listClasses(), this.listSubjects(), this.listStudents(),
      this.listTeachers(), this.listGuardians(),
      prisma.attendance.findMany(), this.listExams(), this.listResults(),
      this.listInvoices(), this.listPayments(), this.listAdmissions(),
      this.listNotices(), this.listGallery(), this.listEvents(),
      this.listAssignments(), this.listSubmissions(),
      prisma.libraryLoan.findMany(), this.listLeave(),
      this.listProfileRequests(), this.listMessages(),
      prisma.notification.findMany(), this.listAudit(),
    ]);
    return {
      exportedAt: new Date().toISOString(), mode: this.mode,
      settings, users, classes, subjects, students, teachers, guardians,
      attendance: plain(attendance), exams, results, invoices, payments,
      admissions, notices, gallery, events, assignments, submissions,
      libraryLoans: plain(libraryLoans), leaveRequests, profileRequests,
      messages, notifications: plain(notifications), auditLogs,
    };
  }
}
