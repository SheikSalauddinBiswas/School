import { describe, expect, it } from "vitest";
import { nextStudentSeq, resolveClassApplied } from "@/lib/api";
import { createSessionToken, generateTempPassword } from "@/lib/auth";
import { isDemoMode } from "@/lib/env";
import { attendancePct } from "@/lib/grades";
import { MemoryStore } from "@/lib/memory-store";
import {
  admissionSchema, attendanceSchema, contactSchema, gallerySchema,
  invoiceGenerateSchema, normalizePhone, settingsSchema,
} from "@/lib/validation";

describe("phone + date validation", () => {
  it("normalises +880 and Bengali digits", () => {
    expect(normalizePhone("+880 1812-345678")).toBe("01812345678");
    expect(normalizePhone("০১৮১২৩৪৫৬৭৮")).toBe("01812345678");
    const parsed = admissionSchema.safeParse({
      applicantName: "Test", classApplied: "নবম শ্রেণি",
      guardianName: "Guardian", guardianPhone: "+8801812345678",
      email: "g@example.com",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.guardianPhone).toBe("01812345678");
  });
  it("rejects bad BD phones and future DOB", () => {
    expect(admissionSchema.safeParse({
      applicantName: "Test", classApplied: "নবম শ্রেণি",
      guardianName: "Guardian", guardianPhone: "01212345678",
      email: "g@example.com",
    }).success).toBe(false);
    expect(admissionSchema.safeParse({
      applicantName: "Test", classApplied: "নবম শ্রেণি",
      guardianName: "Guardian", guardianPhone: "01812345678",
      email: "g@example.com", dateOfBirth: "2999-01-01",
    }).success).toBe(false);
    expect(contactSchema.safeParse({
      name: "Test", email: "a@b.edu", phone: "123",
      subject: "Hi there", body: "Hello world",
    }).success).toBe(false);
  });
  it("rejects duplicate attendance rows and future dates", () => {
    expect(attendanceSchema.safeParse({
      classId: "cls_9a", date: "2026-01-05",
      rows: [
        { studentId: "stu_1", status: "PRESENT" },
        { studentId: "stu_1", status: "ABSENT" },
      ],
    }).success).toBe(false);
    expect(attendanceSchema.safeParse({
      classId: "cls_9a", date: "2999-01-05",
      rows: [{ studentId: "stu_1", status: "PRESENT" }],
    }).success).toBe(false);
    expect(attendanceSchema.safeParse({
      classId: "cls_9a", date: "2026-02-30",
      rows: [{ studentId: "stu_1", status: "PRESENT" }],
    }).success).toBe(false);
  });
  it("gallery URL, empty settings, zero invoice amount", () => {
    expect(gallerySchema.safeParse({
      title: "Fair", album: "Event", imageUrl: "javascript:alert(1)",
    }).success).toBe(false);
    expect(gallerySchema.safeParse({
      title: "Fair", album: "Event", imageUrl: "/gallery/x.svg",
    }).success).toBe(true);
    expect(settingsSchema.safeParse({}).success).toBe(false);
    expect(settingsSchema.safeParse({ schoolName: "New Name" }).success).toBe(true);
    expect(invoiceGenerateSchema.safeParse(
      { month: 1, year: 2027, amount: 0 }).success).toBe(false);
  });
});

describe("attendancePct with LEAVE", () => {
  it("excludes leave from the denominator", () => {
    expect(attendancePct([
      { status: "PRESENT" }, { status: "LATE" },
      { status: "ABSENT" }, { status: "LEAVE" },
    ])).toBe(67);
    expect(attendancePct([{ status: "LEAVE" }])).toBe(0);
  });
});

describe("temp passwords + demo gating + auth secret", () => {
  it("generates >=12 char unique temp passwords", () => {
    const a = generateTempPassword();
    const b = generateTempPassword();
    expect(a.length).toBeGreaterThanOrEqual(12);
    expect(a).not.toBe(b);
  });
  it("isDemoMode follows DATABASE_URL / DEMO_MODE", () => {
    const prevDb = process.env.DATABASE_URL;
    const prevDemo = process.env.DEMO_MODE;
    try {
      delete process.env.DATABASE_URL;
      delete process.env.DEMO_MODE;
      expect(isDemoMode()).toBe(true);
      process.env.DATABASE_URL = "postgresql://x";
      expect(isDemoMode()).toBe(false);
      process.env.DEMO_MODE = "true";
      expect(isDemoMode()).toBe(true);
    } finally {
      if (prevDb === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prevDb;
      if (prevDemo === undefined) delete process.env.DEMO_MODE;
      else process.env.DEMO_MODE = prevDemo;
    }
  });
  it("fails closed without a strong AUTH_SECRET in production DB mode", async () => {
    const prev = { ...process.env };
    try {
      (process.env as Record<string, string>).NODE_ENV = "production";
      process.env.DATABASE_URL = "postgresql://x";
      delete process.env.DEMO_MODE;
      delete process.env.AUTH_SECRET;
      await expect(createSessionToken({
        id: "u", email: "a@b.edu", name: "A", role: "ADMIN",
      })).rejects.toThrow(/AUTH_SECRET/);
      process.env.AUTH_SECRET = "short";
      await expect(createSessionToken({
        id: "u", email: "a@b.edu", name: "A", role: "ADMIN",
      })).rejects.toThrow(/AUTH_SECRET/);
    } finally {
      process.env = prev;
    }
  });
});

describe("class resolution + student sequence", () => {
  const classes = [
    { id: "c9a", name: "নবম শ্রেণি", nameEn: "Class Nine", section: "A", level: 9, room: null, classTeacherId: null },
    { id: "c9b", name: "নবম শ্রেণি", nameEn: "Class Nine", section: "B", level: 9, room: null, classTeacherId: null },
    { id: "c6a", name: "ষষ্ঠ শ্রেণি", nameEn: "Class Six", section: "A", level: 6, room: null, classTeacherId: null },
  ];
  it("exact name, name (section), ambiguous and unknown", () => {
    expect(resolveClassApplied(classes, "ষষ্ঠ শ্রেণি")?.id).toBe("c6a");
    expect(resolveClassApplied(classes, "নবম শ্রেণি (B)")?.id).toBe("c9b");
    expect(resolveClassApplied(classes, "নবম শ্রেণি")).toBeNull();
    expect(resolveClassApplied(classes, "নবম")).toBeNull();
    expect(resolveClassApplied(classes, "দ্বাদশ শ্রেণি")).toBeNull();
  });
  it("sequence comes from max suffix, not row count", () => {
    expect(nextStudentSeq([
      { studentCode: "STU-1001" }, { studentCode: "STU-1050" },
      { studentCode: "STU-1002" },
    ])).toBe(1051);
  });
});

describe("seed integrity + memory store constraints", () => {
  it("unique rolls, class 12, subjects for levels 6-12, unique hashes", async () => {
    const store = await MemoryStore.create();
    const [classes, subjects, students] = await Promise.all([
      store.listClasses(), store.listSubjects(), store.listStudents(),
    ]);
    expect(classes.some((c) => c.id === "cls_12a" && c.level === 12)).toBe(true);
    const keys = students.map((s) => `${s.classId}:${s.rollNo}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (let level = 6; level <= 12; level++) {
      expect(subjects.filter((s) => s.classLevel === level).length)
        .toBeGreaterThanOrEqual(8);
    }
    expect(subjects.find((s) => s.id === "sub_math")?.code).toBe("MATH-9");
    expect(new Set(subjects.map((s) => s.code)).size).toBe(subjects.length);
    const s1 = await store.findUserByEmail("student@campusmark.edu");
    const s2 = await store.findUserByEmail("student2@campusmark.edu");
    expect(s1!.passwordHash).not.toBe(s2!.passwordHash);
    expect(s1!.tokenVersion).toBe(0);
    expect(s1!.mustChangePassword).toBe(false);
  });

  it("enforces unique email with a coded error", async () => {
    const store = await MemoryStore.create();
    await expect(store.createUser({
      id: "usr_dup_test", email: "admin@campusmark.edu", passwordHash: "x",
      name: "Dup", nameEn: "Dup", role: "ADMIN", phone: null, avatarUrl: null,
      isActive: true, tokenVersion: 0, mustChangePassword: false,
    })).rejects.toMatchObject({ code: "P2002" });
  });

  it("markInvoicePaid is conditional; bulk skips duplicates", async () => {
    const store = await MemoryStore.create();
    const waived = await store.createInvoice({
      id: "inv_test_waived", studentId: "stu_3", month: 3, year: 2031,
      amount: 3000, discount: 0, dueDate: new Date().toISOString(),
      status: "WAIVED", paidAt: null, trxId: null, method: null,
    });
    const after = await store.markInvoicePaid(waived.id, "TRX1", "bkash");
    expect(after.status).toBe("WAIVED");

    const bulk = [1, 2].map((month) => ({
      id: `inv_test_bulk_${month}`, studentId: "stu_3", month, year: 2032,
      amount: 3000, discount: 0, dueDate: new Date().toISOString(),
      status: "DUE" as const, paidAt: null, trxId: null, method: null,
    }));
    expect(await store.createInvoicesBulk(bulk)).toBe(2);
    expect(await store.createInvoicesBulk(bulk)).toBe(0);
  });

  it("promoteStudents is all-or-nothing on roll conflict", async () => {
    const store = await MemoryStore.create();
    const before = await store.listStudents();
    const a = before.find((s) => s.id === "stu_15")!;
    const b = before.find((s) => s.id === "stu_16")!;
    await expect(store.promoteStudents([
      { id: a.id, classId: "cls_12a", section: "A", rollNo: 99, lastPromotedYear: 2030 },
      { id: b.id, classId: "cls_12a", section: "A", rollNo: 99, lastPromotedYear: 2030 },
    ])).rejects.toMatchObject({ code: "P2002" });
    const after = await store.listStudents();
    expect(after.find((s) => s.id === "stu_15")?.classId).toBe(a.classId);
    expect(after.find((s) => s.id === "stu_16")?.rollNo).toBe(b.rollNo);
  });

  it("exportAll is complete and hash-free", async () => {
    const store = await MemoryStore.create();
    const backup = await store.exportAll();
    for (const key of [
      "settings", "users", "classes", "subjects", "students", "teachers",
      "guardians", "attendance", "exams", "results", "invoices", "payments",
      "admissions", "notices", "gallery", "events", "assignments",
      "submissions", "libraryLoans", "leaveRequests", "profileRequests",
      "messages", "notifications", "auditLogs",
    ]) {
      expect(backup, key).toHaveProperty(key);
    }
    expect(JSON.stringify(backup)).not.toContain("passwordHash");
  });
});
