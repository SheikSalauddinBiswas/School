import { buildSeed, DEFAULT_SETTINGS, type SeedCollections } from "./seed-data";
import { fillMissingEnglishSettings } from "./settings-i18n";
import {
  notFoundError, uniqueError, type PromotionUpdate, type Store,
} from "./store";
import type {
  Attendance, ClassRoom, Exam, FeeInvoice, Guardian, Payment, ResultRow,
  Student, Subject, Submission, Teacher, User,
} from "./types";

/**
 * Demo-mode store: same seeded data, kept in server memory.
 * Used only when DATABASE_URL is not configured, so the deployed site
 * still works for client presentation. /api/health reports this honestly.
 * Data resets on server restart — connect Neon for production persistence.
 * Unique constraints mirror the Prisma schema and throw StoreError
 * with code "P2002" (unique) / "P2025" (missing), like Prisma.
 */
const globalKey = "__campusmarkMemoryStore";

export class MemoryStore implements Store {
  readonly mode = "demo" as const;
  private data: SeedCollections;
  private paymentRows: Payment[] = [];

  private constructor(data: SeedCollections) {
    this.data = data;
  }

  static async create(): Promise<MemoryStore> {
    const g = globalThis as unknown as
      Record<string, Promise<MemoryStore> | undefined>;
    // Cache the promise so concurrent first requests seed only once.
    if (!g[globalKey]) {
      g[globalKey] = buildSeed().then((data) => new MemoryStore(data));
    }
    return g[globalKey];
  }

  async ensureSeeded() {}
  async getSettings() {
    const merged = { ...DEFAULT_SETTINGS, ...this.data.settings };
    const { settings, patch } = fillMissingEnglishSettings(merged);
    Object.assign(this.data.settings, patch);
    return settings;
  }
  async updateSettings(patch: Partial<SeedCollections["settings"]>) {
    const { id: _id, ...rest } = patch;
    void _id;
    Object.assign(this.data.settings, rest);
    return { ...this.data.settings };
  }

  async findUserByEmail(email: string) {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
  }
  async findUserById(id: string) { return this.data.users.find((u) => u.id === id) ?? null; }
  async findUsersByIds(ids: string[]) {
    const wanted = new Set(ids);
    return this.data.users.filter((u) => wanted.has(u.id));
  }
  async createUser(u: User) {
    const user = { ...u, email: u.email.toLowerCase() };
    if (this.data.users.some((x) => x.id === user.id)) throw uniqueError("User id");
    if (this.data.users.some((x) => x.email.toLowerCase() === user.email)) {
      throw uniqueError("Email");
    }
    this.data.users.push(user);
    return user;
  }
  async deleteUser(id: string) {
    const before = this.data.users.length;
    this.data.users = this.data.users.filter((u) => u.id !== id);
    if (this.data.users.length === before) throw notFoundError("User");
  }
  async updateUserPassword(
    id: string, passwordHash: string, opts?: { mustChangePassword?: boolean },
  ) {
    const u = this.data.users.find((x) => x.id === id);
    if (!u) return null;
    u.passwordHash = passwordHash;
    u.tokenVersion += 1;
    u.mustChangePassword = opts?.mustChangePassword ?? false;
    return { ...u };
  }
  async updateUserProfile(id: string, patch: { name?: string; phone?: string | null }) {
    const u = this.data.users.find((x) => x.id === id);
    if (!u) throw notFoundError("User");
    if (patch.name !== undefined) u.name = patch.name;
    if (patch.phone !== undefined) u.phone = patch.phone;
  }

  async listClasses() { return [...this.data.classes].sort((a, b) => a.level - b.level); }
  async createClass(c: ClassRoom) {
    if (this.data.classes.some((x) => x.name === c.name && x.section === c.section)) {
      throw uniqueError("Class name+section");
    }
    this.data.classes.push(c);
    return c;
  }
  async listSubjects() { return [...this.data.subjects]; }
  async createSubject(s: Subject) {
    if (this.data.subjects.some((x) => x.code === s.code)) throw uniqueError("Subject code");
    this.data.subjects.push(s);
    return s;
  }
  async listStudents() { return [...this.data.students]; }
  async getStudent(id: string) { return this.data.students.find((s) => s.id === id) ?? null; }
  async getStudentByUserId(userId: string) {
    return this.data.students.find((s) => s.userId === userId) ?? null;
  }
  async getStudentDashboard(userId: string) {
    const student = this.data.students.find((s) => s.userId === userId);
    if (!student) return null;
    return {
      student,
      attendance: this.data.attendance
        .filter((a) => a.studentId === student.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
      results: this.data.results.filter((r) => r.studentId === student.id),
      invoices: this.data.invoices
        .filter((i) => i.studentId === student.id)
        .sort((a, b) => b.year - a.year || b.month - a.month),
      assignments: this.data.assignments
        .filter((a) => a.classId === student.classId)
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
      submissions: this.data.submissions
        .filter((s) => s.studentId === student.id)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
      notifications: this.data.notifications
        .filter((n) => n.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 8),
    };
  }
  private assertStudentUnique(s: Student, excludeId?: string) {
    const others = this.data.students.filter((x) => x.id !== excludeId);
    if (others.some((x) => x.classId === s.classId && x.rollNo === s.rollNo)) {
      throw uniqueError("Roll number in class");
    }
    if (others.some((x) => x.studentCode === s.studentCode)) throw uniqueError("Student code");
    if (others.some((x) => x.regNo === s.regNo)) throw uniqueError("Registration number");
    if (others.some((x) => x.userId === s.userId)) throw uniqueError("Student user");
  }
  async createStudent(s: Student) {
    this.assertStudentUnique(s);
    this.data.students.push(s);
    return s;
  }
  async updateStudent(id: string, patch: Partial<Student>) {
    const s = this.data.students.find((x) => x.id === id);
    if (!s) throw notFoundError("Student");
    const next = { ...s, ...patch, id: s.id };
    this.assertStudentUnique(next, id);
    Object.assign(s, next);
    return s;
  }
  async deleteStudent(id: string) {
    const before = this.data.students.length;
    this.data.students = this.data.students.filter((s) => s.id !== id);
    if (this.data.students.length === before) throw notFoundError("Student");
    this.data.guardians = this.data.guardians.filter((g) => g.studentId !== id);
  }
  async promoteStudents(updates: PromotionUpdate[]) {
    // Validate everything first so a failure applies nothing.
    const byId = new Map(this.data.students.map((s) => [s.id, s]));
    for (const u of updates) {
      if (!byId.has(u.id)) throw notFoundError("Student");
    }
    const finalKeys = new Map<string, string>();
    for (const s of this.data.students) {
      const u = updates.find((x) => x.id === s.id);
      const classId = u ? u.classId : s.classId;
      const rollNo = u ? u.rollNo : s.rollNo;
      const key = `${classId}:${rollNo}`;
      if (finalKeys.has(key)) throw uniqueError("Roll number in class");
      finalKeys.set(key, s.id);
    }
    for (const u of updates) {
      const s = byId.get(u.id)!;
      s.classId = u.classId;
      s.section = u.section;
      s.rollNo = u.rollNo;
      s.lastPromotedYear = u.lastPromotedYear;
    }
  }
  async listTeachers() { return [...this.data.teachers]; }
  async createTeacher(t: Teacher) {
    if (this.data.teachers.some((x) => x.employeeId === t.employeeId)) {
      throw uniqueError("Employee id");
    }
    if (this.data.teachers.some((x) => x.userId === t.userId)) {
      throw uniqueError("Teacher user");
    }
    this.data.teachers.push(t);
    return t;
  }
  async updateTeacherAssignments(teacherId: string, subjectIds: string[], classIds: string[]) {
    const t = this.data.teachers.find((x) => x.id === teacherId);
    if (!t) throw notFoundError("Teacher");
    t.subjectIds = [...new Set(subjectIds)];
    t.classIds = [...new Set(classIds)];
    return t;
  }
  async listGuardians() { return [...this.data.guardians]; }
  async createGuardian(g: Guardian) {
    if (this.data.guardians.some((x) => x.userId === g.userId)) {
      throw uniqueError("Guardian user");
    }
    this.data.guardians.push(g);
    return g;
  }
  async getTeacherByUserId(userId: string) {
    return this.data.teachers.find((t) => t.userId === userId) ?? null;
  }
  async getGuardianByUserId(userId: string) {
    return this.data.guardians.find((g) => g.userId === userId) ?? null;
  }

  async listNotices() {
    return [...this.data.notices].sort((a, b) =>
      Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt));
  }
  async getNotice(id: string) { return this.data.notices.find((n) => n.id === id) ?? null; }
  async createNotice(n: SeedCollections["notices"][number]) { this.data.notices.unshift(n); return n; }
  async deleteNotice(id: string) {
    const before = this.data.notices.length;
    this.data.notices = this.data.notices.filter((n) => n.id !== id);
    if (this.data.notices.length === before) throw notFoundError("Notice");
  }
  async listGallery() { return [...this.data.gallery]; }
  async createGalleryItem(g: SeedCollections["gallery"][number]) { this.data.gallery.unshift(g); return g; }
  async deleteGalleryItem(id: string) {
    const before = this.data.gallery.length;
    this.data.gallery = this.data.gallery.filter((g) => g.id !== id);
    if (this.data.gallery.length === before) throw notFoundError("Gallery item");
  }
  async listEvents() {
    return [...this.data.events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  async createEvent(e: SeedCollections["events"][number]) { this.data.events.push(e); return e; }
  async deleteEvent(id: string) {
    const before = this.data.events.length;
    this.data.events = this.data.events.filter((e) => e.id !== id);
    if (this.data.events.length === before) throw notFoundError("Event");
  }

  async createAdmission(a: SeedCollections["admissions"][number]) {
    if (this.data.admissions.some(
      (x) => x.trackingId.toUpperCase() === a.trackingId.toUpperCase())) {
      throw uniqueError("Tracking id");
    }
    this.data.admissions.unshift(a);
    return a;
  }
  async listAdmissions() { return [...this.data.admissions]; }
  async getAdmission(id: string) { return this.data.admissions.find((a) => a.id === id) ?? null; }
  async getAdmissionByTracking(trackingId: string) {
    return this.data.admissions.find(
      (a) => a.trackingId.toUpperCase() === trackingId.toUpperCase()) ?? null;
  }
  async updateAdmission(id: string, patch: Partial<SeedCollections["admissions"][number]>) {
    const a = this.data.admissions.find((x) => x.id === id);
    if (!a) throw notFoundError("Admission");
    if (patch.studentId && this.data.admissions.some(
      (x) => x.id !== id && x.studentId === patch.studentId)) {
      throw uniqueError("Admission student");
    }
    Object.assign(a, patch);
    return a;
  }

  async createMessage(m: SeedCollections["messages"][number]) { this.data.messages.unshift(m); return m; }
  async listMessages() { return [...this.data.messages]; }
  async markMessageRead(id: string) {
    const m = this.data.messages.find((x) => x.id === id);
    if (!m) throw notFoundError("Message");
    m.isRead = true;
  }

  async listAttendanceByStudent(studentId: string) {
    return this.data.attendance.filter((a) => a.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  async listAttendanceByClassDate(classId: string, date: string) {
    const ids = new Set(this.data.students.filter((s) => s.classId === classId).map((s) => s.id));
    return this.data.attendance.filter((a) => a.date === date && ids.has(a.studentId));
  }
  async listAttendanceToday(date: string) {
    return this.data.attendance.filter((a) => a.date === date);
  }
  async upsertAttendance(rows: Attendance[]) {
    for (const row of rows) {
      const i = this.data.attendance.findIndex(
        (a) => a.studentId === row.studentId && a.date === row.date);
      if (i >= 0) {
        this.data.attendance[i] = {
          ...this.data.attendance[i], status: row.status,
          markedById: row.markedById, note: row.note,
        };
      } else this.data.attendance.push(row);
    }
  }

  async listExams() { return [...this.data.exams]; }
  async createExam(e: Exam) {
    if (this.data.exams.some((x) => x.name === e.name && x.year === e.year)) {
      throw uniqueError("Exam name+year");
    }
    this.data.exams.push(e);
    return e;
  }
  async listResults() { return [...this.data.results]; }
  async listResultsByStudent(studentId: string) {
    return this.data.results.filter((r) => r.studentId === studentId);
  }
  async upsertResults(rows: ResultRow[]) {
    for (const row of rows) {
      const i = this.data.results.findIndex(
        (r) => r.studentId === row.studentId && r.examId === row.examId && r.subjectId === row.subjectId);
      if (i >= 0) this.data.results[i] = { ...this.data.results[i], marks: row.marks, grade: row.grade, gpa: row.gpa };
      else this.data.results.push(row);
    }
  }

  async listInvoices() { return [...this.data.invoices]; }
  async listInvoicesByStudent(studentId: string) {
    return this.data.invoices.filter((i) => i.studentId === studentId)
      .sort((a, b) => b.year - a.year || b.month - a.month);
  }
  async getInvoice(id: string) { return this.data.invoices.find((i) => i.id === id) ?? null; }
  private invoiceKey = (i: FeeInvoice) => `${i.studentId}:${i.month}:${i.year}`;
  async createInvoice(inv: FeeInvoice) {
    if (this.data.invoices.some((x) => this.invoiceKey(x) === this.invoiceKey(inv))) {
      throw uniqueError("Invoice for student/month/year");
    }
    this.data.invoices.push(inv);
    return inv;
  }
  async createInvoicesBulk(invs: FeeInvoice[]) {
    const existing = new Set(this.data.invoices.map((i) => this.invoiceKey(i)));
    let created = 0;
    for (const inv of invs) {
      const key = this.invoiceKey(inv);
      if (existing.has(key)) continue;
      existing.add(key);
      this.data.invoices.push(inv);
      created++;
    }
    return created;
  }
  async markInvoicePaid(id: string, trxId: string, method: string) {
    const inv = this.data.invoices.find((i) => i.id === id);
    if (!inv) throw notFoundError("Invoice");
    // Conditional transition: only DUE/OVERDUE can become PAID.
    if (inv.status === "DUE" || inv.status === "OVERDUE") {
      inv.status = "PAID"; inv.trxId = trxId; inv.method = method;
      inv.paidAt = new Date().toISOString();
    }
    return inv;
  }
  async createPayment(p: Payment) {
    if (this.paymentRows.some((x) => x.trxId === p.trxId)) {
      throw uniqueError("Payment transaction id");
    }
    this.paymentRows.push(p);
    return p;
  }
  async findPaymentByTrx(trxId: string) {
    return this.paymentRows.find((p) => p.trxId === trxId) ?? null;
  }
  async listPayments() { return [...this.paymentRows]; }

  async listAssignments() { return [...this.data.assignments]; }
  async createAssignment(a: SeedCollections["assignments"][number]) { this.data.assignments.unshift(a); return a; }
  async listAssignmentsByClass(classId: string) {
    return this.data.assignments.filter((a) => a.classId === classId);
  }
  async listSubmissionsByStudent(studentId: string) {
    return this.data.submissions.filter((s) => s.studentId === studentId);
  }
  async listSubmissions() { return [...this.data.submissions]; }
  async upsertSubmission(s: Submission) {
    const i = this.data.submissions.findIndex(
      (x) => x.assignmentId === s.assignmentId && x.studentId === s.studentId);
    if (i >= 0) {
      // Resubmission clears previous feedback/grade.
      this.data.submissions[i] = {
        ...this.data.submissions[i], content: s.content,
        submittedAt: s.submittedAt, feedback: null, grade: null,
      };
      return this.data.submissions[i];
    }
    this.data.submissions.push(s);
    return s;
  }
  async updateSubmissionFeedback(id: string, feedback: string, grade: string, feedbackEn = "") {
    const s = this.data.submissions.find((x) => x.id === id);
    if (!s) throw notFoundError("Submission");
    s.feedback = feedback; s.feedbackEn = feedbackEn; s.grade = grade;
  }

  async listLibraryLoans(studentId: string) {
    return this.data.libraryLoans.filter((l) => l.studentId === studentId);
  }
  async createLeave(l: SeedCollections["leaveRequests"][number]) { this.data.leaveRequests.unshift(l); return l; }
  async listLeave() { return [...this.data.leaveRequests]; }
  async updateLeaveStatus(id: string, status: string) {
    const l = this.data.leaveRequests.find((x) => x.id === id);
    if (!l) throw notFoundError("Leave request");
    l.status = status;
  }
  async createProfileRequest(r: SeedCollections["profileRequests"][number]) { this.data.profileRequests.unshift(r); return r; }
  async listProfileRequests() { return [...this.data.profileRequests]; }
  async updateProfileRequestStatus(id: string, status: string) {
    const r = this.data.profileRequests.find((x) => x.id === id);
    if (!r) throw notFoundError("Profile change request");
    r.status = status;
  }

  async createNotification(n: SeedCollections["notifications"][number]) { this.data.notifications.unshift(n); }
  async listNotifications(userId: string) {
    return this.data.notifications.filter((n) => n.userId === userId);
  }
  async createAudit(a: SeedCollections["auditLogs"][number]) { this.data.auditLogs.unshift(a); }
  async listAudit() { return [...this.data.auditLogs]; }
  async exportAll() {
    const d = this.data;
    return {
      exportedAt: new Date().toISOString(),
      mode: this.mode,
      settings: { ...d.settings },
      users: d.users.map((u) => {
        const { passwordHash, ...rest } = u;
        void passwordHash;
        return rest;
      }),
      classes: [...d.classes],
      subjects: [...d.subjects],
      students: [...d.students],
      teachers: [...d.teachers],
      guardians: [...d.guardians],
      attendance: [...d.attendance],
      exams: [...d.exams],
      results: [...d.results],
      invoices: [...d.invoices],
      payments: [...this.paymentRows],
      admissions: [...d.admissions],
      notices: [...d.notices],
      gallery: [...d.gallery],
      events: [...d.events],
      assignments: [...d.assignments],
      submissions: [...d.submissions],
      libraryLoans: [...d.libraryLoans],
      leaveRequests: [...d.leaveRequests],
      profileRequests: [...d.profileRequests],
      messages: [...d.messages],
      notifications: [...d.notifications],
      auditLogs: [...d.auditLogs],
    };
  }
}
