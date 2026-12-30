import { z } from "zod";
import { translator, type Locale } from "./i18n";

/* ------------------------------------------------------------------ */
/* Helpers (shared by schemas + routes)                                */
/* ------------------------------------------------------------------ */

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/**
 * Normalise a Bangladeshi phone number: Bengali digits -> ASCII, strip
 * spaces/hyphens/parens, +880 / 880 prefix -> leading 0.
 * e.g. "+880 1812-345678" -> "01812345678".
 */
export function normalizePhone(raw: string): string {
  let s = String(raw ?? "").trim();
  s = s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
  s = s.replace(/[\s\-()]/g, "");
  if (s.startsWith("+880")) s = "0" + s.slice(4);
  else if (s.startsWith("880") && s.length === 13) s = "0" + s.slice(3);
  return s;
}

export const BD_PHONE_RE = /^01[3-9]\d{8}$/;
export const isBdPhone = (raw: string) => BD_PHONE_RE.test(normalizePhone(raw));

/** Strict YYYY-MM-DD that is a real calendar date (2026-02-30 is rejected). */
export function isRealDateOnly(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Real date or datetime (date-only, or ISO-ish datetime that parses). */
export function isValidDateValue(value: string): boolean {
  if (isRealDateOnly(value)) return true;
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(value)) return false;
  if (!isRealDateOnly(value.slice(0, 10))) return false;
  return !Number.isNaN(Date.parse(value));
}

/** Valid date strictly in the past (for date of birth). */
export function isPastDateValue(value: string): boolean {
  if (!isValidDateValue(value)) return false;
  const t = Date.parse(value.length === 10 ? value + "T00:00:00Z" : value);
  return t < Date.now() && new Date(t).getUTCFullYear() >= 1900;
}

/** Today in Asia/Dhaka as YYYY-MM-DD (kept local to avoid import cycles). */
export function dhakaTodayISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

/** BD mobile: normalised, then 01[3-9]xxxxxxxx. */
const bdPhone = z.string().trim().max(30)
  .transform(normalizePhone)
  .pipe(z.string().regex(BD_PHONE_RE, "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)"));

const pastDate = z.string().trim().max(40)
  .refine(isPastDateValue, "সঠিক জন্মতারিখ দিন");

const dateValue = z.string().trim().min(10).max(40)
  .refine(isValidDateValue, "সঠিক তারিখ দিন");

const noDuplicateStudents = <T extends { rows: { studentId: string }[] }>(v: T) =>
  new Set(v.rows.map((r) => r.studentId)).size === v.rows.length;

/* ------------------------------------------------------------------ */
/* Localised validation messages                                       */
/*                                                                     */
/* Custom schema messages below are Bangla source strings (dictionary  */
/* keys in lib/i18n-dict/api.ts). Routes surface them through this     */
/* helper so English mode shows English; zod's built-in messages are  */
/* never shown (the route's own generic message is the fallback).     */
/* ------------------------------------------------------------------ */

const CUSTOM_MESSAGES = new Set([
  "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)",
  "সঠিক জন্মতারিখ দিন",
  "সঠিক তারিখ দিন",
  "ভবিষ্যতের তারিখে উপস্থিতি দেওয়া যাবে না",
  "একই শিক্ষার্থী একাধিকবার আছে",
  "ছবির লিংক /path অথবা https:// দিয়ে শুরু হতে হবে",
  "পরিবর্তনের জন্য অন্তত একটি তথ্য দিন",
]);

/** First custom validation message in the request locale, else null. */
export function validationMessage(
  error: z.ZodError, locale: Locale,
): string | null {
  const t = translator(locale);
  for (const issue of error.issues) {
    if (CUSTOM_MESSAGES.has(issue.message)) return t(issue.message);
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Schemas                                                             */
/* ------------------------------------------------------------------ */

export const loginSchema = z.object({
  email: z.email().max(120),
  password: z.string().min(1).max(200),
});

export const admissionSchema = z.object({
  applicantName: text(2, 100),
  classApplied: text(2, 60),
  guardianName: text(2, 100),
  guardianPhone: bdPhone,
  email: z.email().max(120),
  dateOfBirth: pastDate.optional().nullable(),
  previousSchool: z.string().trim().max(150).optional().nullable(),
  previousResult: z.string().trim().max(60).optional().nullable(),
  photoName: z.string().trim().max(200).optional().nullable(),
  paymentMethod: z.enum(["bkash", "nagad", "card"]).default("bkash"),
});

export const admissionTrackSchema = z.object({
  trackingId: text(4, 40),
  // Normalised for comparison; format errors simply find nothing (404).
  guardianPhone: z.string().trim().min(6).max(30).transform(normalizePhone),
});

export const contactSchema = z.object({
  name: text(2, 100),
  email: z.email().max(120),
  phone: z.union([
    z.literal("").transform(() => null),
    bdPhone,
  ]).optional().nullable(),
  subject: text(2, 150),
  body: text(5, 3000),
});

export const attendanceSchema = z.object({
  classId: text(1, 80),
  date: z.string()
    .refine(isRealDateOnly, "সঠিক তারিখ দিন")
    .refine((d) => d <= dhakaTodayISO(), "ভবিষ্যতের তারিখে উপস্থিতি দেওয়া যাবে না"),
  rows: z.array(z.object({
    studentId: text(1, 80),
    status: z.enum(["PRESENT", "ABSENT", "LATE", "LEAVE"]),
  })).min(1).max(200),
}).refine(noDuplicateStudents, "একই শিক্ষার্থী একাধিকবার আছে");

export const marksSchema = z.object({
  examId: text(1, 80),
  subjectId: text(1, 80),
  rows: z.array(z.object({
    studentId: text(1, 80),
    marks: z.number().int().min(0).max(100),
  })).min(1).max(200),
}).refine(noDuplicateStudents, "একই শিক্ষার্থী একাধিকবার আছে");

export const feePaySchema = z.object({
  invoiceId: text(1, 80),
  method: z.enum(["bkash", "nagad", "card"]),
  idempotencyKey: text(8, 120),
});

export const noticeSchema = z.object({
  title: text(3, 200),
  titleEn: z.string().trim().max(200).default(""),
  body: text(5, 5000),
  bodyEn: z.string().trim().max(5000).default(""),
  category: z.enum(["EXAM", "HOLIDAY", "ADMISSION", "EVENT", "GENERAL"]),
  pinned: z.boolean().default(false),
});

export const gallerySchema = z.object({
  title: text(2, 150),
  titleEn: z.string().trim().max(150).default(""),
  album: text(2, 80),
  albumEn: z.string().trim().max(80).default(""),
  // Only a same-site path or an https URL — no javascript:/data:/http:.
  imageUrl: text(1, 500).refine(
    (u) => (u.startsWith("/") && !u.startsWith("//")) || u.startsWith("https://"),
    "ছবির লিংক /path অথবা https:// দিয়ে শুরু হতে হবে",
  ),
});

export const eventSchema = z.object({
  title: text(2, 150),
  titleEn: z.string().trim().max(150).default(""),
  description: text(2, 1000),
  descriptionEn: z.string().trim().max(1000).default(""),
  startsAt: dateValue,
  location: text(2, 150),
  locationEn: z.string().trim().max(150).default(""),
});

export const assignmentSchema = z.object({
  title: text(3, 200),
  titleEn: z.string().trim().max(200).default(""),
  description: text(3, 3000),
  descriptionEn: z.string().trim().max(3000).default(""),
  classId: text(1, 80),
  subjectId: text(1, 80),
  dueAt: dateValue,
  materialName: z.string().trim().max(200).optional().nullable(),
  // Admin may assign to a specific teacher; defaults to first teacher.
  teacherId: text(1, 80).optional(),
});

export const submissionSchema = z.object({
  assignmentId: text(1, 80),
  content: text(1, 5000),
});

export const feedbackSchema = z.object({
  submissionId: text(1, 80),
  feedback: text(1, 1000),
  feedbackEn: text(0, 1000).optional().default(""),
  grade: text(1, 10),
});

export const leaveSchema = z.object({
  fromDate: dateValue,
  toDate: dateValue,
  reason: text(3, 1000),
});

export const profileSchema = z.object({
  name: text(2, 100).optional(),
  // Empty string clears the phone; otherwise a valid BD number.
  phone: z.union([z.literal(""), bdPhone]).optional(),
  // Empty string clears the address.
  address: z.string().trim().max(300).optional(),
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().min(8).max(200).optional(),
});

export const profileRequestSchema = z.object({
  field: z.enum(["rollNo", "classId", "dateOfBirth", "bloodGroup"]),
  requestedValue: text(1, 100),
});

export const settingsSchema = z.object({
  schoolName: text(2, 100).optional(),
  tagline: z.string().trim().max(200).optional(),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.email().max(120).optional(),
  principalName: z.string().trim().max(100).optional(),
  principalMessage: z.string().trim().max(2000).optional(),
  heroTitle: z.string().trim().max(200).optional(),
  heroSubtitle: z.string().trim().max(600).optional(),
  tickerText: z.string().trim().max(600).optional(),
  taglineEn: z.string().trim().max(200).optional(),
  addressEn: z.string().trim().max(300).optional(),
  principalNameEn: z.string().trim().max(100).optional(),
  principalMessageEn: z.string().trim().max(2000).optional(),
  heroTitleEn: z.string().trim().max(200).optional(),
  heroSubtitleEn: z.string().trim().max(600).optional(),
  tickerTextEn: z.string().trim().max(600).optional(),
  admissionOpen: z.boolean().optional(),
  monthlyFeeDefault: z.number().int().min(0).max(1000000).optional(),
  statsStudents: z.number().int().min(0).max(1000000).optional(),
  statsTeachers: z.number().int().min(0).max(100000).optional(),
  statsPassRate: z.number().int().min(0).max(100).optional(),
}).refine(
  (v) => Object.values(v).some((x) => x !== undefined),
  "পরিবর্তনের জন্য অন্তত একটি তথ্য দিন",
);

export const invoiceGenerateSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
  amount: z.number().int().min(1).max(1000000).optional(),
  discount: z.number().int().min(0).max(1000000).optional(),
});

export const studentCreateSchema = z.object({
  name: text(2, 100),
  nameEn: z.string().trim().max(100).default(""),
  email: z.email().max(120),
  classId: text(1, 80),
  rollNo: z.number().int().min(1).max(500),
  guardianName: text(2, 100),
  guardianNameEn: z.string().trim().max(100).default(""),
  guardianPhone: bdPhone,
  guardianEmail: z.email().max(120).optional(),
  bloodGroup: z.string().trim().max(10).optional().nullable(),
});

export const teacherCreateSchema = z.object({
  name: text(2, 100),
  nameEn: z.string().trim().max(100).default(""),
  email: z.email().max(120),
  designation: text(2, 100),
  designationEn: z.string().trim().max(100).default(""),
  department: text(2, 100),
  departmentEn: z.string().trim().max(100).default(""),
  subjectIds: z.array(text(1, 80)).max(50).optional(),
  classIds: z.array(text(1, 80)).max(50).optional(),
});

export const teacherAssignmentSchema = z.object({
  teacherId: text(1, 80),
  subjectIds: z.array(text(1, 80)).max(50),
  classIds: z.array(text(1, 80)).max(50),
});

export const academicsSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("class"),
    name: text(2, 80),
    nameEn: z.string().trim().max(80).default(""),
    section: text(1, 20),
    level: z.number().int().min(1).max(12),
    room: z.string().trim().max(40).optional().nullable(),
    classTeacherId: text(1, 80).optional().nullable(),
  }),
  z.object({
    kind: z.literal("subject"),
    name: text(2, 100),
    nameEn: z.string().trim().max(100).default(""),
    code: text(1, 30),
    classLevel: z.number().int().min(1).max(12),
  }),
  z.object({
    kind: z.literal("exam"),
    name: text(2, 100),
    nameEn: z.string().trim().max(100).default(""),
    term: text(1, 60),
    termEn: z.string().trim().max(60).default(""),
    year: z.number().int().min(2020).max(2100),
  }),
]);

export const resetPasswordSchema = z.object({
  userId: text(1, 80),
});

export const admissionDecisionSchema = z.object({
  admissionId: text(1, 80),
  decision: z.enum(["SHORTLISTED", "APPROVED", "REJECTED"]),
});
