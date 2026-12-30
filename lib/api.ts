import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { generateTempPassword, getSession } from "./auth";
import { getStore, uid, type Store } from "./store";
import type { ClassRoom, Role, SessionUser, Student } from "./types";
import { translator } from "./i18n";
import { localeFromRequest } from "./i18n-server";
import { normalizePhone } from "./validation";

export function ok(data: unknown, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}
export function fail(status: number, code: string, message: string) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

/**
 * Authenticate from the session cookie AND the stored user record:
 * missing/inactive users and stale tokenVersion (password changed/reset
 * since the token was issued) are rejected; role/name/email come from
 * the store, never from token claims alone.
 */
export async function requireUser(
  roles?: Role[],
  request?: Request,
): Promise<{ user: SessionUser } | { response: NextResponse }> {
  const t = translator(request ? localeFromRequest(request) : "bn");
  const session = await getSession();
  if (!session) return { response: fail(401, "unauthenticated", t("লগইন করুন।")) };
  const store = await getStore();
  const record = await store.findUserById(session.id);
  if (!record || !record.isActive) {
    return { response: fail(401, "unauthenticated", t("লগইন করুন।")) };
  }
  if ((session.tokenVersion ?? 0) !== record.tokenVersion) {
    return {
      response: fail(401, "session_revoked",
        t("পাসওয়ার্ড পরিবর্তন হয়েছে। আবার লগইন করুন।")),
    };
  }
  const user: SessionUser = {
    id: record.id, email: record.email, name: record.name, nameEn: record.nameEn, role: record.role,
    tokenVersion: record.tokenVersion,
    mustChangePassword: record.mustChangePassword,
  };
  if (roles && !roles.includes(user.role)) {
    return { response: fail(403, "forbidden", t("এই কাজের অনুমতি আপনার নেই।")) };
  }
  return { user };
}

/**
 * Map store errors to calm JSON: unique conflicts -> 409, missing
 * records -> 404, anything else -> 500 (details only in server logs).
 */
export function handleStoreError(e: unknown, request?: Request): NextResponse {
  const t = translator(request ? localeFromRequest(request) : "bn");
  const code = (e as { code?: unknown } | null)?.code;
  if (code === "P2002" || code === "UNIQUE_CONSTRAINT") {
    return fail(409, "conflict",
      t("এই তথ্য আগেই আছে (ডুপ্লিকেট)। তথ্য যাচাই করে আবার চেষ্টা করুন।"));
  }
  if (code === "P2025" || code === "NOT_FOUND") {
    return fail(404, "not_found", t("তথ্য পাওয়া যায়নি।"));
  }
  console.error("[api] store error", e);
  return fail(500, "server_error",
    t("সার্ভারে সমস্যা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।"));
}

export const isUniqueError = (e: unknown) => {
  const code = (e as { code?: unknown } | null)?.code;
  return code === "P2002" || code === "UNIQUE_CONSTRAINT";
};

export async function audit(
  user: SessionUser | null,
  action: string,
  entity: string,
  entityId: string | null,
  detail: string,
) {
  try {
    const store = await getStore();
    await store.createAudit({
      id: uid("aud"),
      actorId: user?.id ?? null,
      actorName: user?.name ?? "System", actorNameEn: user?.nameEn ?? user?.name ?? "System",
      action, entity, entityId, detail, detailEn: detail,
      createdAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error("[audit] failed", e);
  }
}

/** Next student sequence from the max existing STU-<n> suffix (not row count). */
export function nextStudentSeq(students: Pick<Student, "studentCode">[]): number {
  let max = 1000;
  for (const s of students) {
    const m = /(\d+)$/.exec(s.studentCode);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

/**
 * Resolve an admission's classApplied to a real class: exact class name,
 * or "name (section)". No fuzzy matching, no fallback.
 */
export function resolveClassApplied(
  classes: ClassRoom[], classApplied: string,
): ClassRoom | null {
  const value = classApplied.trim();
  const exact = classes.filter((c) => c.name === value || c.nameEn === value);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null; // ambiguous without a section
  const m = /^(.*)\s*\(([^()]*)\)\s*$/.exec(value);
  if (m) {
    return classes.find(
      (c) => (c.name === m[1].trim() || c.nameEn === m[1].trim()) && c.section === m[2].trim()) ?? null;
  }
  return null;
}

export interface GuardianCredentials {
  guardianUserId: string;
  guardianEmail: string;
  guardianTemporaryPassword: string;
}

/**
 * Create a guardian login (temp password, mustChangePassword) + Guardian
 * link for a student. On failure after the user row exists, the orphan
 * user is removed before rethrowing.
 */
export async function createGuardianAccount(
  store: Store,
  opts: {
    studentId: string;
    guardianName: string;
    guardianNameEn?: string;
    guardianPhone: string;
    email: string;
    relation?: string;
    relationEn?: string;
  },
): Promise<GuardianCredentials> {
  const email = opts.email.toLowerCase();
  const temporaryPassword = generateTempPassword();
  const userId = uid("usr");
  await store.createUser({
    id: userId, email,
    passwordHash: await bcrypt.hash(temporaryPassword, 10),
    name: opts.guardianName, nameEn: opts.guardianNameEn ?? "", role: "GUARDIAN",
    phone: normalizePhone(opts.guardianPhone),
    avatarUrl: null, isActive: true,
    tokenVersion: 0, mustChangePassword: true,
  });
  try {
    await store.createGuardian({
      id: uid("grd"), userId, studentId: opts.studentId,
      relation: opts.relation ?? "অভিভাবক", relationEn: opts.relationEn ?? "Guardian",
    });
  } catch (e) {
    await store.deleteUser(userId).catch(() => {});
    throw e;
  }
  return { guardianUserId: userId, guardianEmail: email, guardianTemporaryPassword: temporaryPassword };
}


export interface StudentAccountResult {
  student: Student;
  credentials: {
    email: string;
    temporaryPassword: string;
    guardianEmail: string;
    guardianTemporaryPassword: string;
  };
}

/**
 * Create student login + student record + guardian login/link as one
 * unit: crypto temp passwords (mustChangePassword), studentCode from
 * max existing suffix with collision retry, and orphan cleanup
 * (deleteStudent/deleteUser) if any later step fails.
 * rollNo omitted -> next free roll in the class.
 */
export async function createStudentAccount(
  store: Store,
  opts: {
    name: string;
    nameEn?: string;
    email: string;
    classRoom: ClassRoom;
    rollNo?: number;
    guardianName: string;
    guardianNameEn?: string;
    guardianPhone: string;
    guardianEmail: string;
    bloodGroup?: string | null;
    dateOfBirth?: string | null;
  },
): Promise<StudentAccountResult> {
  const email = opts.email.toLowerCase();
  const temporaryPassword = generateTempPassword();
  const userId = uid("usr");
  const guardianPhone = normalizePhone(opts.guardianPhone);
  await store.createUser({
    id: userId, email,
    passwordHash: await bcrypt.hash(temporaryPassword, 10),
    name: opts.name, nameEn: opts.nameEn ?? "", role: "STUDENT", phone: guardianPhone,
    avatarUrl: null, isActive: true,
    tokenVersion: 0, mustChangePassword: true,
  });
  let student: Student | null = null;
  try {
    let seq = nextStudentSeq(await store.listStudents());
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 5 && !student; attempt++) {
      const students = await store.listStudents();
      const rollNo = opts.rollNo ?? (
        Math.max(0, ...students
          .filter((x) => x.classId === opts.classRoom.id)
          .map((x) => x.rollNo)) + 1);
      try {
        student = await store.createStudent({
          id: uid("stu"), userId, studentCode: `STU-${seq}`,
          rollNo,
          regNo: `REG-${new Date().getFullYear()}-${seq}`,
          classId: opts.classRoom.id, section: opts.classRoom.section,
          bloodGroup: opts.bloodGroup ?? null,
          dateOfBirth: opts.dateOfBirth ?? null,
          guardianName: opts.guardianName, guardianNameEn: opts.guardianNameEn ?? "", guardianPhone,
          address: null, addressEn: "", photoUrl: null, lastPromotedYear: null,
        });
      } catch (e) {
        lastError = e;
        if (!isUniqueError(e) || opts.rollNo !== undefined && attempt > 0) throw e;
        seq++; // studentCode/regNo/roll collision: try the next sequence
      }
    }
    if (!student) throw lastError ?? new Error("Student creation failed");
    const guardian = await createGuardianAccount(store, {
      studentId: student.id,
      guardianName: opts.guardianName,
      guardianNameEn: opts.guardianNameEn,
      guardianPhone,
      email: opts.guardianEmail,
    });
    return {
      student,
      credentials: {
        email, temporaryPassword,
        guardianEmail: guardian.guardianEmail,
        guardianTemporaryPassword: guardian.guardianTemporaryPassword,
      },
    };
  } catch (e) {
    if (student) await store.deleteStudent(student.id).catch(() => {});
    await store.deleteUser(userId).catch(() => {});
    throw e;
  }
}

/** Simple in-memory rate limiter (per server instance). */
const buckets = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= limit;
}

/** Wrong-password lockout: 5 failures -> 15 minute lock, per email. */
const failures = new Map<string, { count: number; lockedUntil: number }>();
export function loginLockRemainingMs(email: string): number {
  const f = failures.get(email.toLowerCase());
  if (!f) return 0;
  return Math.max(0, f.lockedUntil - Date.now());
}
export function recordLoginFailure(email: string): number {
  const key = email.toLowerCase();
  const f = failures.get(key) ?? { count: 0, lockedUntil: 0 };
  f.count++;
  if (f.count >= 5) {
    f.lockedUntil = Date.now() + 15 * 60 * 1000;
    f.count = 0;
  }
  failures.set(key, f);
  return Math.max(0, f.lockedUntil - Date.now());
}
export function clearLoginFailures(email: string) {
  failures.delete(email.toLowerCase());
}
