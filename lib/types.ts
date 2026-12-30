export type Role = "ADMIN" | "TEACHER" | "STUDENT" | "GUARDIAN";
export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "LEAVE";
export type InvoiceStatus = "DUE" | "PAID" | "OVERDUE" | "WAIVED";
export type AdmissionStatus = "PENDING" | "SHORTLISTED" | "APPROVED" | "REJECTED";
export type NoticeCategory = "EXAM" | "HOLIDAY" | "ADMISSION" | "EVENT" | "GENERAL";

export interface User {
  id: string; email: string; passwordHash: string; name: string; nameEn: string; role: Role;
  phone: string | null; avatarUrl: string | null; isActive: boolean;
  tokenVersion: number; mustChangePassword: boolean;
}
export type PublicUser = Omit<User, "passwordHash">;

export interface ClassRoom {
  id: string; name: string; nameEn: string; section: string; level: number;
  room: string | null; classTeacherId: string | null;
}
export interface Subject { id: string; name: string; nameEn: string; code: string; classLevel: number; }

export interface Student {
  id: string; userId: string; studentCode: string; rollNo: number; regNo: string;
  classId: string; section: string; bloodGroup: string | null; dateOfBirth: string | null;
  guardianName: string; guardianNameEn: string; guardianPhone: string; address: string | null; addressEn: string; photoUrl: string | null;
  lastPromotedYear: number | null;
}
export interface Teacher {
  id: string; userId: string; employeeId: string; designation: string; designationEn: string;
  department: string; departmentEn: string; joiningDate: string; subjectIds: string[]; classIds: string[];
}
export interface Guardian { id: string; userId: string; studentId: string; relation: string; relationEn: string; }

export interface Attendance {
  id: string; studentId: string; date: string; status: AttendanceStatus;
  markedById: string; note: string | null;
}
export interface Exam { id: string; name: string; nameEn: string; term: string; termEn: string; year: number; }
export interface ResultRow {
  id: string; studentId: string; examId: string; subjectId: string;
  marks: number; grade: string; gpa: number;
}
export interface FeeInvoice {
  id: string; studentId: string; month: number; year: number; amount: number;
  discount: number; dueDate: string; status: InvoiceStatus;
  paidAt: string | null; trxId: string | null; method: string | null;
}
export interface Payment {
  id: string; invoiceId: string; studentId: string; amount: number;
  method: string; trxId: string; status: string; createdAt: string;
}
export interface Admission {
  id: string; trackingId: string; applicantName: string; applicantNameEn: string; classApplied: string; classAppliedEn: string;
  guardianName: string; guardianNameEn: string; guardianPhone: string; email: string; dateOfBirth: string | null;
  previousSchool: string | null; previousSchoolEn: string; previousResult: string | null; photoName: string | null;
  paymentStatus: string; status: AdmissionStatus; studentId: string | null; createdAt: string;
}
export interface Notice {
  id: string; title: string; titleEn: string; body: string; bodyEn: string; category: NoticeCategory;
  pinned: boolean; fileName: string | null; publishedAt: string;
}
export interface GalleryItem { id: string; title: string; titleEn: string; album: string; albumEn: string; imageUrl: string; kind: string; }
export interface SchoolEvent {
  id: string; title: string; titleEn: string; description: string; descriptionEn: string; startsAt: string; location: string; locationEn: string;
}
export interface Assignment {
  id: string; title: string; titleEn: string; description: string; descriptionEn: string; classId: string; subjectId: string;
  teacherId: string; dueAt: string; materialName: string | null; createdAt: string;
}
export interface Submission {
  id: string; assignmentId: string; studentId: string; content: string; contentEn: string;
  feedback: string | null; feedbackEn: string; grade: string | null; submittedAt: string;
}
export interface LibraryLoan {
  id: string; studentId: string; bookTitle: string; bookTitleEn: string;
  borrowedAt: string; dueAt: string; returnedAt: string | null;
}
export interface LeaveRequest {
  id: string; userId: string; role: Role; fromDate: string; toDate: string;
  reason: string; reasonEn: string; status: string; createdAt: string;
}
export interface ProfileChangeRequest {
  id: string; studentId: string; field: string; requestedValue: string;
  status: string; createdAt: string;
}
export interface ContactMessage {
  id: string; name: string; nameEn: string; email: string; phone: string | null;
  subject: string; subjectEn: string; body: string; bodyEn: string; isRead: boolean; createdAt: string;
}
export interface AppNotification {
  id: string; userId: string; title: string; titleEn: string; body: string; bodyEn: string; isRead: boolean; createdAt: string;
}
export interface AuditLog {
  id: string; actorId: string | null; actorName: string; actorNameEn: string; action: string;
  entity: string; entityId: string | null; detail: string; detailEn: string; createdAt: string;
}
export interface SiteSettings {
  id: string; schoolName: string; tagline: string; address: string; phone: string;
  email: string; principalName: string; principalMessage: string;
  heroTitle: string; heroSubtitle: string; tickerText: string;
  /* English counterparts of the seeded/CMS settings text above.
     Empty string = fall back to the Bangla field in English mode. */
  taglineEn: string; addressEn: string;
  principalNameEn: string; principalMessageEn: string;
  heroTitleEn: string; heroSubtitleEn: string; tickerTextEn: string;
  admissionOpen: boolean; monthlyFeeDefault: number;
  statsStudents: number; statsTeachers: number; statsPassRate: number;
}

export interface SessionUser {
  id: string; email: string; name: string; nameEn?: string; role: Role;
  tokenVersion?: number; mustChangePassword?: boolean;
}
