/**
 * Smoke test against a running production server.
 * Usage: BASE=http://localhost:3100 node scripts/smoke.mjs
 * Drives real user paths: public routes, role logins, admission -> admin
 * approve, attendance -> student view, marks -> GPA, fee pay -> receipt,
 * notice CMS -> public, contact -> admin, wrong password, wrong role,
 * unauthenticated writes.
 */
const BASE = process.env.BASE ?? "http://localhost:3100";
let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, extra = "") {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; failures.push(name); console.log(`  ✗ ${name} ${extra}`); }
}

async function req(path, { method = "GET", body, cookie } = {}) {
  const r = await fetch(BASE + path, {
    method,
    redirect: "manual",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  const setCookie = r.headers.get("set-cookie") ?? "";
  return { status: r.status, text, json, cookie: setCookie.split(";")[0] || cookie };
}

async function login(email, password) {
  const r = await req("/api/auth/login", { method: "POST", body: { email, password } });
  return r;
}

console.log(`Smoke test against ${BASE}`);

// --- public routes ---
console.log("Public routes");
for (const path of ["/", "/about", "/academics", "/academics/teachers",
  "/notices", "/gallery", "/admission", "/admission/track", "/contact", "/login"]) {
  const r = await req(path);
  check(`GET ${path} 200`, r.status === 200, `got ${r.status}`);
  check(`GET ${path} no hash-route links`, !r.text.includes('href="#/'));
}
const home = await req("/");
check("home shows institution + ticker", home.text.includes("CampusMark") && home.text.includes("LIVE"));
const notices = await req("/api/notices");
check("api notices", notices.json?.ok && notices.json.data.notices.length > 0);
const firstNoticeId = notices.json.data.notices[0].id;
const noticePage = await req(`/notices/${firstNoticeId}`);
check("notice detail 200", noticePage.status === 200);
const health = await req("/api/health");
check("health ok + honest mode", health.json?.ok && ["connected", "demo"].includes(health.json.data.database),
  JSON.stringify(health.json?.data));
console.log(`  (database mode: ${health.json?.data?.database})`);
if (health.json?.data?.database === "demo") {
  check("demo-mode health flags demo + simulated gateway",
    health.json.data.demo === true &&
    health.json.data.paymentGateway === "simulated");
}
const search = await req("/api/search?q=" + encodeURIComponent("ভর্তি"));
check("search returns items", search.json?.ok && search.json.data.items.length > 0);
const chat = await req("/api/chat", { method: "POST", body: { message: "মাসিক ফি কত?" } });
check("chatbot answers fee question", chat.json?.ok && chat.json.data.reply.includes("ফি"));

// --- login page demo presentation: student demo only ---
for (const [label, cookie] of [["bangla", undefined], ["english", "cm_locale=en"]]) {
  const loginPage = await req("/login", { cookie });
  check(`login page (${label}) shows student demo only`,
    loginPage.text.includes("student@campusmark.edu") &&
    !loginPage.text.includes("admin@campusmark.edu") &&
    !loginPage.text.includes("teacher@campusmark.edu") &&
    !loginPage.text.includes("guardian@campusmark.edu") &&
    !loginPage.text.includes("admin123") &&
    !loginPage.text.includes("teacher123") &&
    !loginPage.text.includes("guardian123"));
}

// --- auth guards ---
console.log("Auth guards");
const unauthPortal = await req("/portal/student");
check("unauthenticated /portal/student redirects to login",
  unauthPortal.status >= 300 && unauthPortal.status < 400);
const unauthWrite = await req("/api/notices", {
  method: "POST", body: { title: "Hack", body: "should fail", category: "GENERAL" },
});
check("unauthenticated API write rejected", unauthWrite.status === 401);
const wrongPw = await login("admin@campusmark.edu", "wrong-password");
check("wrong password rejected", wrongPw.status === 401);

const admin = await login("admin@campusmark.edu", "admin123");
check("admin login", admin.json?.ok && admin.cookie.includes("cm_session"));
const teacher = await login("teacher@campusmark.edu", "teacher123");
check("teacher login", teacher.json?.ok);
const student = await login("student@campusmark.edu", "student123");
check("student login", student.json?.ok);
check("login returns portal destination",
  student.json?.data?.destination === "/portal/student",
  JSON.stringify(student.json?.data?.destination));
const guardian = await login("guardian@campusmark.edu", "guardian123");
check("guardian login", guardian.json?.ok);

const wrongRole = await req("/api/admin/admissions", { cookie: student.cookie });
check("student blocked from admin API", wrongRole.status === 403);
const wrongPortal = await req("/portal/admin", { cookie: student.cookie });
check("student redirected from /portal/admin",
  wrongPortal.status >= 300 && wrongPortal.status < 400);

// --- portal pages ---
console.log("Portal pages");
for (const [path, cookie] of [
  ["/portal/student", student.cookie], ["/portal/student/results", student.cookie],
  ["/portal/student/fees", student.cookie], ["/portal/student/id-card", student.cookie],
  ["/portal/student/assignments", student.cookie], ["/portal/student/leave", student.cookie],
  ["/portal/teacher", teacher.cookie], ["/portal/teacher/attendance", teacher.cookie],
  ["/portal/teacher/marks", teacher.cookie], ["/portal/teacher/assignments", teacher.cookie],
  ["/portal/teacher/leave", teacher.cookie],
  ["/portal/guardian", guardian.cookie],
  ["/portal/admin", admin.cookie], ["/portal/admin/admissions", admin.cookie],
  ["/portal/admin/students", admin.cookie], ["/portal/admin/teachers", admin.cookie],
  ["/portal/admin/finance", admin.cookie], ["/portal/admin/cms", admin.cookie],
  ["/portal/admin/audit", admin.cookie],
]) {
  const r = await req(path, { cookie });
  check(`GET ${path} 200`, r.status === 200, `got ${r.status}`);
  check(`GET ${path} no undefined/NaN`, !/>undefined<|NaN/.test(r.text));
}

// --- admission -> admin approve ---
console.log("Admission flow");
const adm = await req("/api/admissions", {
  method: "POST",
  body: {
    applicantName: "স্মোক টেস্ট শিক্ষার্থী", classApplied: "নবম শ্রেণি",
    guardianName: "স্মোক অভিভাবক", guardianPhone: "01899999999",
    email: `smoke${Date.now()}@example.com`, paymentMethod: "bkash",
  },
});
check("admission created with tracking id",
  adm.status === 201 && adm.json.data.admission.trackingId.startsWith("ADM-"));
const trackingId = adm.json.data.admission.trackingId;
const trackOk = await req("/api/admissions/track", {
  method: "POST", body: { trackingId, guardianPhone: "01899999999" },
});
check("tracking with correct phone", trackOk.json?.ok && trackOk.json.data.admission.status === "PENDING");
const trackBad = await req("/api/admissions/track", {
  method: "POST", body: { trackingId, guardianPhone: "01000000000" },
});
check("tracking with wrong phone hidden", trackBad.status === 404);
const approve = await req("/api/admin/admissions", {
  method: "POST", cookie: admin.cookie,
  body: { admissionId: adm.json.data.admission.id, decision: "APPROVED" },
});
check("admin approve creates student + credentials",
  approve.json?.ok && approve.json.data.student.studentCode.startsWith("STU-") &&
  Boolean(approve.json.data.credentials.temporaryPassword));
check("approve also creates guardian credentials",
  approve.json?.data?.credentials?.guardianEmail ===
    `guardian.${trackingId.toLowerCase()}@campusmark.edu` &&
  approve.json.data.credentials.guardianTemporaryPassword.length >= 12 &&
  approve.json.data.credentials.temporaryPassword.length >= 12);

// --- attendance -> student view ---
console.log("Attendance flow");
const today = new Date().toISOString().slice(0, 10);
const attGet = await req(`/api/attendance?classId=cls_9a&date=${today}`, { cookie: teacher.cookie });
check("teacher loads class attendance", attGet.json?.ok && attGet.json.data.students.length > 0);
check("attendance students are minimal DTOs with names",
  attGet.json.data.students.every((s) => s.name && s.rollNo && s.studentCode &&
    !("guardianPhone" in s) && !("dateOfBirth" in s)));
const rows = attGet.json.data.students.map((s, i) => ({
  studentId: s.id, status: i === 1 ? "ABSENT" : "PRESENT",
}));
const attPost = await req("/api/attendance", {
  method: "POST", cookie: teacher.cookie,
  body: { classId: "cls_9a", date: today, rows },
});
check("attendance saved", attPost.json?.ok && attPost.json.data.saved === rows.length);
const studentDash = await req("/portal/student", { cookie: student.cookie });
check("student dashboard renders after attendance", studentDash.status === 200);

// --- marks -> GPA ---
console.log("Marks flow");
const marks = await req("/api/marks", {
  method: "POST", cookie: teacher.cookie,
  body: {
    examId: "exam_final", subjectId: "sub_math",
    rows: [{ studentId: "stu_1", marks: 85 }],
  },
});
check("marks saved with server grade A+",
  marks.json?.ok && marks.json.data.results[0].grade === "A+" && marks.json.data.results[0].gpa === 5);
const resultsPage = await req("/portal/student/results", { cookie: student.cookie });
check("student results page shows GPA", resultsPage.status === 200 && resultsPage.text.includes("GPA"));

// --- fee pay -> receipt (idempotent) ---
console.log("Fee flow");
const feesPage = await req("/portal/student/fees", { cookie: student.cookie });
check("fees page renders", feesPage.status === 200);
const finance = await req("/api/admin/finance", { cookie: admin.cookie });
const dueInvoice = finance.json.data.invoices.find(
  (i) => i.studentId === "stu_1" && i.status === "DUE");
check("demo student has due invoice", Boolean(dueInvoice));
if (dueInvoice) {
  const key = `smoke-${Date.now()}`;
  const pay1 = await req("/api/fees/pay", {
    method: "POST", cookie: student.cookie,
    body: { invoiceId: dueInvoice.id, method: "bkash", idempotencyKey: key },
  });
  check("fee paid with trx", pay1.json?.ok && pay1.json.data.invoice.status === "PAID" && Boolean(pay1.json.data.trxId));
  const pay2 = await req("/api/fees/pay", {
    method: "POST", cookie: student.cookie,
    body: { invoiceId: dueInvoice.id, method: "bkash", idempotencyKey: key },
  });
  check("duplicate pay is idempotent (alreadyPaid)", pay2.json?.ok && pay2.json.data.alreadyPaid === true);
  const otherPay = await req("/api/fees/pay", {
    method: "POST", cookie: guardian.cookie,
    body: { invoiceId: dueInvoice.id, method: "nagad", idempotencyKey: `smoke-other-${Date.now()}` },
  });
  check("guardian can access own child invoice endpoint", otherPay.json?.ok === true);
}

// --- CMS notice -> public ---
console.log("CMS + contact flow");
const noticeTitle = `স্মোক নোটিস ${Date.now()}`;
const cms = await req("/api/admin/cms", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "notice", title: noticeTitle, body: "স্মোক টেস্ট নোটিসের বিবরণ।", category: "GENERAL", pinned: false },
});
check("admin creates notice", cms.status === 201);
const publicNotices = await req("/notices");
check("notice appears on public board", publicNotices.text.includes(noticeTitle));

const contact = await req("/api/contact", {
  method: "POST",
  body: { name: "স্মোক", email: "smoke@example.com", subject: "স্মোক বার্তা", body: "এটি একটি স্মোক টেস্ট বার্তা।" },
});
check("contact message saved", contact.status === 201);
const messages = await req("/api/admin/messages", { cookie: admin.cookie });
check("admin sees contact message",
  messages.json?.ok && messages.json.data.messages.some((m) => m.subject === "স্মোক বার্তা"));

const audit = await req("/api/admin/audit", { cookie: admin.cookie });
check("audit log has entries", audit.json?.ok && audit.json.data.audit.length > 3);
const backup = await req("/api/admin/audit?export=1", { cookie: admin.cookie });
check("backup export has no password hashes",
  backup.json?.ok && !JSON.stringify(backup.json.data.backup).includes("passwordHash"));
check("backup export is complete",
  ["users", "classes", "subjects", "students", "teachers", "guardians",
   "attendance", "exams", "results", "invoices", "payments", "admissions",
   "notices", "gallery", "events", "assignments", "submissions",
   "libraryLoans", "leaveRequests", "profileRequests", "messages",
   "notifications", "auditLogs"]
    .every((k) => k in backup.json.data.backup));

// --- backend hardening (fresh demo server assumed) ---
console.log("Hardening: assignments scoping");
const guardianAsg = await req("/api/assignments", { cookie: guardian.cookie });
check("guardian sees only own child's submissions",
  guardianAsg.json?.ok &&
  guardianAsg.json.data.submissions.every((s) => s.studentId === "stu_1") &&
  guardianAsg.json.data.assignments.every((a) => a.classId === "cls_9a"));
const teacherAsg = await req("/api/assignments", { cookie: teacher.cookie });
check("teacher sees only own assignments + their submissions",
  teacherAsg.json?.ok &&
  teacherAsg.json.data.assignments.every((a) => a.teacherId === "tch_1") &&
  teacherAsg.json.data.submissions.every(
    (s) => typeof s.late === "boolean"));
const badFeedback = await req("/api/assignments", {
  method: "POST", cookie: teacher.cookie,
  body: { kind: "feedback", submissionId: "subm_nope", feedback: "x", grade: "A" },
});
check("feedback on nonexistent submission 404", badFeedback.status === 404);

console.log("Hardening: marks ownership + preload");
const wrongClassMarks = await req("/api/marks", {
  method: "POST", cookie: teacher.cookie,
  body: { examId: "exam_final", subjectId: "sub_math",
    rows: [{ studentId: "stu_11", marks: 50 }] },
});
check("teacher marks for wrong class rejected",
  wrongClassMarks.status === 403 || wrongClassMarks.status === 400,
  `got ${wrongClassMarks.status}`);
const levelMismatch = await req("/api/marks", {
  method: "POST", cookie: admin.cookie,
  body: { examId: "exam_final", subjectId: "sub_math_10",
    rows: [{ studentId: "stu_1", marks: 50 }] },
});
check("subject level mismatch rejected", levelMismatch.status === 400);
const dupMarks = await req("/api/marks", {
  method: "POST", cookie: teacher.cookie,
  body: { examId: "exam_final", subjectId: "sub_math",
    rows: [{ studentId: "stu_1", marks: 50 }, { studentId: "stu_1", marks: 60 }] },
});
check("duplicate marks rows rejected", dupMarks.status === 400);
const preload = await req(
  "/api/marks?examId=exam_final&subjectId=sub_math&classId=cls_9a",
  { cookie: teacher.cookie });
check("marks GET preload returns existing rows",
  preload.json?.ok &&
  preload.json.data.results.some((r) => r.studentId === "stu_1"));

console.log("Hardening: fees bulk + duplicate key");
const genBad = await req("/api/admin/finance", {
  method: "POST", cookie: admin.cookie,
  body: { month: 1, year: 2030, amount: 1000, discount: 2000 },
});
check("discount > amount generate rejected", genBad.status === 400);
const genZero = await req("/api/admin/finance", {
  method: "POST", cookie: admin.cookie,
  body: { month: 1, year: 2030, amount: 0 },
});
check("zero amount generate rejected", genZero.status === 400);
const gen1 = await req("/api/admin/finance", {
  method: "POST", cookie: admin.cookie,
  body: { month: 1, year: 2030, amount: 3000, discount: 500 },
});
check("bulk invoice generate creates", gen1.json?.ok && gen1.json.data.created > 0);
const gen2 = await req("/api/admin/finance", {
  method: "POST", cookie: admin.cookie,
  body: { month: 1, year: 2030, amount: 3000, discount: 500 },
});
check("bulk invoice generate is duplicate-safe",
  gen2.json?.ok && gen2.json.data.created === 0);
const finance2 = await req("/api/admin/finance", { cookie: admin.cookie });
const inv2030 = finance2.json.data.invoices.filter(
  (i) => i.month === 1 && i.year === 2030 && i.status === "DUE");
const dupKey = `smoke-dup-${Date.now()}`;
const payA = await req("/api/fees/pay", {
  method: "POST", cookie: admin.cookie,
  body: { invoiceId: inv2030[0].id, method: "bkash", idempotencyKey: dupKey },
});
check("first pay with key succeeds", payA.json?.ok && payA.json.data.invoice.status === "PAID");
const payB = await req("/api/fees/pay", {
  method: "POST", cookie: admin.cookie,
  body: { invoiceId: inv2030[1].id, method: "bkash", idempotencyKey: dupKey },
});
check("same key on different invoice 409", payB.status === 409,
  `got ${payB.status}`);

console.log("Hardening: profile + leave approvals apply");
const profReq = await req("/api/profile", {
  method: "POST", cookie: student.cookie,
  body: { field: "bloodGroup", requestedValue: "AB-" },
});
check("profile change request created", profReq.status === 201);
const profApprove = await req("/api/admin/approvals", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "profile", id: profReq.json.data.request.id, status: "APPROVED" },
});
check("profile approval succeeds", profApprove.json?.ok);
const studentsAfter = await req("/api/admin/students", { cookie: admin.cookie });
check("profile approval actually applied bloodGroup",
  studentsAfter.json.data.students.find((s) => s.id === "stu_1")?.bloodGroup === "AB-");
const profAgain = await req("/api/admin/approvals", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "profile", id: profReq.json.data.request.id, status: "APPROVED" },
});
check("already-decided profile request 409", profAgain.status === 409);
const rollReq = await req("/api/profile", {
  method: "POST", cookie: student.cookie,
  body: { field: "rollNo", requestedValue: "2" },
});
const rollApprove = await req("/api/admin/approvals", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "profile", id: rollReq.json.data.request.id, status: "APPROVED" },
});
check("roll conflict approval 409", rollApprove.status === 409);
await req("/api/admin/approvals", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "profile", id: rollReq.json.data.request.id, status: "REJECTED" },
});
const leaveReq = await req("/api/leave", {
  method: "POST", cookie: student.cookie,
  body: { fromDate: "2026-01-05", toDate: "2026-01-06", reason: "অসুস্থতা" },
});
check("leave request created", leaveReq.status === 201);
const leaveApprove = await req("/api/admin/approvals", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "leave", id: leaveReq.json.data.leave.id, status: "APPROVED" },
});
check("leave approval succeeds", leaveApprove.json?.ok);
const leaveAtt = await req("/api/attendance?classId=cls_9a&date=2026-01-05",
  { cookie: teacher.cookie });
check("leave approval writes LEAVE attendance",
  leaveAtt.json?.data?.rows?.some(
    (r) => r.studentId === "stu_1" && r.status === "LEAVE"));

console.log("Hardening: admission dedupe + guardian login");
const dedupeEmail = `dedupe${Date.now()}@example.com`;
const admBody = {
  applicantName: "ডিডুপ শিক্ষার্থী", classApplied: "নবম শ্রেণি",
  guardianName: "ডিডুপ অভিভাবক", guardianPhone: "+880 1899-999998",
  email: dedupeEmail, paymentMethod: "bkash",
};
const adm1 = await req("/api/admissions", { method: "POST", body: admBody });
check("admission with +880 phone normalised",
  adm1.status === 201 && adm1.json.data.admission.guardianPhone === "01899999998" &&
  /^ADM-\d{4}-[A-Z0-9]{8}$/.test(adm1.json.data.admission.trackingId));
const adm2 = await req("/api/admissions", { method: "POST", body: admBody });
check("duplicate admission 409", adm2.status === 409, `got ${adm2.status}`);
const admBadClass = await req("/api/admissions", {
  method: "POST",
  body: { ...admBody, email: `bad${Date.now()}@example.com`, classApplied: "নবম" },
});
check("non-exact classApplied 400", admBadClass.status === 400);
const admApprove = await req("/api/admin/admissions", {
  method: "POST", cookie: admin.cookie,
  body: { admissionId: adm1.json.data.admission.id, decision: "APPROVED" },
});
check("dedupe admission approves with guardian credentials",
  admApprove.json?.ok &&
  Boolean(admApprove.json.data.credentials.guardianTemporaryPassword));
const guardianLogin = await login(
  admApprove.json.data.credentials.guardianEmail,
  admApprove.json.data.credentials.guardianTemporaryPassword);
check("guardian credentials login works + mustChangePassword",
  guardianLogin.json?.ok && guardianLogin.json.data.mustChangePassword === true);
const newStudentLogin = await login(
  admApprove.json.data.credentials.email,
  admApprove.json.data.credentials.temporaryPassword);
check("student credentials login works + mustChangePassword",
  newStudentLogin.json?.ok && newStudentLogin.json.data.mustChangePassword === true);
const admReject = await req("/api/admissions", {
  method: "POST",
  body: { ...admBody, email: `rej${Date.now()}@example.com` },
});
await req("/api/admin/admissions", {
  method: "POST", cookie: admin.cookie,
  body: { admissionId: admReject.json.data.admission.id, decision: "REJECTED" },
});
const admRevive = await req("/api/admin/admissions", {
  method: "POST", cookie: admin.cookie,
  body: { admissionId: admReject.json.data.admission.id, decision: "APPROVED" },
});
check("REJECTED admission is terminal", admRevive.status === 409);

console.log("Hardening: reset password revokes sessions");
const student2 = await login("student2@campusmark.edu", "student123");
check("student2 login before reset", student2.json?.ok);
const stu2Row = studentsAfter.json.data.students.find((s) => s.id === "stu_2");
const reset = await req("/api/admin/users/reset-password", {
  method: "POST", cookie: admin.cookie, body: { userId: stu2Row.userId },
});
check("admin reset returns temp password once",
  reset.json?.ok && reset.json.data.temporaryPassword.length >= 12);
const meOld = await req("/api/auth/me", { cookie: student2.cookie });
check("old session revoked after reset", meOld.status === 401);
const student2New = await login(
  "student2@campusmark.edu", reset.json.data.temporaryPassword);
check("temp password login + mustChangePassword",
  student2New.json?.ok && student2New.json.data.mustChangePassword === true);

console.log("Hardening: teacher assignment + academics + CMS delete");
const assignPatch = await req("/api/admin/teachers", {
  method: "PATCH", cookie: admin.cookie,
  body: { teacherId: "tch_2", subjectIds: ["sub_bangla", "sub_bangla_7"],
    classIds: ["cls_9a", "cls_7a"] },
});
check("teacher assignment PATCH", assignPatch.json?.ok &&
  assignPatch.json.data.teacher.subjectIds.includes("sub_bangla_7"));
const assignBad = await req("/api/admin/teachers", {
  method: "PATCH", cookie: admin.cookie,
  body: { teacherId: "tch_2", subjectIds: ["sub_nope"], classIds: [] },
});
check("teacher assignment invalid subject 400", assignBad.status === 400);
const subjCode = `SMK-${Date.now()}`;
const subjCreate = await req("/api/admin/academics", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "subject", name: "স্মোক বিষয়", code: subjCode, classLevel: 9 },
});
check("academics create subject", subjCreate.status === 201);
const subjDup = await req("/api/admin/academics", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "subject", name: "স্মোক বিষয় ২", code: subjCode, classLevel: 9 },
});
check("academics duplicate subject code 409", subjDup.status === 409);
const classDup = await req("/api/admin/academics", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "class", name: "ষষ্ঠ শ্রেণি", section: "A", level: 6 },
});
check("academics duplicate class 409", classDup.status === 409);
const galCreate = await req("/api/admin/cms", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "gallery", title: "স্মোক ছবি", album: "স্মোক",
    imageUrl: "/gallery/science.svg" },
});
const galDelete = await req("/api/admin/cms", {
  method: "DELETE", cookie: admin.cookie,
  body: { kind: "gallery", id: galCreate.json.data.item.id },
});
check("CMS delete gallery by kind", galDelete.json?.ok);
const evtCreate = await req("/api/admin/cms", {
  method: "POST", cookie: admin.cookie,
  body: { kind: "event", title: "স্মোক ইভেন্ট", description: "স্মোক বিবরণ",
    startsAt: new Date(Date.now() + 86400000).toISOString(), location: "মাঠ" },
});
const evtDelete = await req("/api/admin/cms", {
  method: "DELETE", cookie: admin.cookie,
  body: { kind: "event", id: evtCreate.json.data.event.id },
});
check("CMS delete event by kind", evtDelete.json?.ok);
const emptySettings = await req("/api/admin/cms", {
  method: "POST", cookie: admin.cookie, body: { kind: "settings" },
});
check("empty settings patch rejected", emptySettings.status === 400);

console.log("Hardening: profile password verified before changes");
const meBefore = await req("/api/auth/me", { cookie: student.cookie });
const badProfile = await req("/api/profile", {
  method: "PATCH", cookie: student.cookie,
  body: { name: "বদলে যাওয়া নাম", currentPassword: "wrong-password",
    newPassword: "newpassword123" },
});
check("wrong current password 401", badProfile.status === 401);
const meAfter = await req("/api/auth/me", { cookie: student.cookie });
check("no profile change applied on password failure",
  meAfter.json.data.user.name === meBefore.json.data.user.name);
const clearPhone = await req("/api/profile", {
  method: "PATCH", cookie: student.cookie, body: { phone: "" },
});
check("empty phone clears field", clearPhone.json?.ok);

console.log("Hardening: promotion renumber + no double");
const promote11 = await req("/api/admin/students", {
  method: "PATCH", cookie: admin.cookie, body: { classId: "cls_11a" },
});
check("promote 11 -> 12", promote11.json?.ok &&
  promote11.json.data.promoted === 1 && promote11.json.data.skipped === 0);
const promote10 = await req("/api/admin/students", {
  method: "PATCH", cookie: admin.cookie, body: { classId: "cls_10a" },
});
check("promote 10 -> 11", promote10.json?.ok && promote10.json.data.promoted === 1);
const promoteAgain = await req("/api/admin/students", {
  method: "PATCH", cookie: admin.cookie, body: { classId: "cls_11a" },
});
check("no double promotion same year",
  promoteAgain.json?.ok && promoteAgain.json.data.promoted === 0 &&
  promoteAgain.json.data.skipped === 1);
const studentsFinal = await req("/api/admin/students", { cookie: admin.cookie });
const stu15 = studentsFinal.json.data.students.find((s) => s.id === "stu_15");
const stu14 = studentsFinal.json.data.students.find((s) => s.id === "stu_14");
check("promotion renumbers after destination max roll",
  stu15.classId === "cls_12a" && stu15.rollNo === 7 &&
  stu14.classId === "cls_11a" && stu14.rollNo === 1,
  JSON.stringify({ stu15, stu14 }));


// --- i18n: Bangla default, English via cm_locale cookie ---
console.log("i18n language switching");
const bnHome = await req("/");
check("default locale is Bangla (html lang=bn)", bnHome.text.includes('lang="bn"'));
check("Bangla UI on home", bnHome.text.includes("হোম"));
const en = "cm_locale=en";
const enHome = await req("/", { cookie: en });
check("English locale html lang=en", enHome.text.includes('lang="en"'));
check("English nav on home", enHome.text.includes("Home") && enHome.text.includes("Admission"));
check("no Bangla nav leftovers on English home",
  !enHome.text.includes(">হোম<") && !enHome.text.includes(">ভর্তি<"));
// Seeded/CMS settings text must switch too (hero, ticker, principal, footer)
check("English hero headline + subtitle on home",
  enHome.text.includes("The Digital Campus of the Next Generation") &&
  enHome.text.includes("Admission, notices, results, attendance and fees"));
check("English ticker on home",
  enHome.text.includes("Admission open for the 2027 academic year"));
check("English principal name + message on home",
  enHome.text.includes("Professor Dr. Mahmudul Hasan") &&
  enHome.text.includes("Dear students and guardians"));
check("English footer address + Latin-digit phone on home",
  enHome.text.includes("123, College Road, Chattogram") &&
  enHome.text.includes("01800-000000"));
check("no Bangla hero/ticker/principal leftovers on English home",
  !enHome.text.includes("আগামী প্রজন্মের ডিজিটাল ক্যাম্পাস") &&
  !enHome.text.includes("ভর্তি চলছে — অনলাইনে আবেদন করুন") &&
  !enHome.text.includes("অধ্যাপক ড. মাহমুদুল হাসান"));
check("Bangla home keeps Bangla hero + ticker",
  bnHome.text.includes("আগামী প্রজন্মের ডিজিটাল ক্যাম্পাস") &&
  bnHome.text.includes("ভর্তি চলছে"));
// Brand must never be clipped: wrapping header + break-words brand name,
// no line-clamp/truncate on the brand text (layout regression guard).
check("header brand cannot clip (flex-wrap + break-words, no line-clamp)",
  enHome.text.includes("flex-wrap") &&
  enHome.text.includes("break-words") &&
  !/line-clamp-2[^"]*">CampusMark/.test(enHome.text) &&
  enHome.text.includes("CampusMark"));
for (const path of ["/about", "/academics", "/notices", "/gallery", "/admission", "/contact", "/login"]) {
  const r = await req(path, { cookie: en });
  check(`EN GET ${path} 200 + lang=en`, r.status === 200 && r.text.includes('lang="en"'), `got ${r.status}`);
}
// Seeded/CMS content (not just UI chrome) must switch language too.
const visibleText = (html) => html
  .replace(/<script[\s\S]*?<\/script>/g, " ")
  .replace(/<style[\s\S]*?<\/style>/g, " ")
  // Smoke-created user-entered Bangla content honestly falls back as-is.
  .replace(/স্মোক[^<]*/g, " ");
const banglaRe = /[\u0980-\u09F2\u09F4-\u09FF]/; // excludes ৳ currency sign
for (const path of ["/", "/about", "/academics", "/academics/teachers",
  "/notices", "/gallery", "/admission", "/contact"]) {
  const r = await req(path, { cookie: en });
  const text = visibleText(r.text);
  check(`EN ${path} no Bangla seeded-content leftovers`, !banglaRe.test(text),
    (text.match(/.{0,40}[\u0980-\u09FF].{0,40}/) ?? [""])[0]);
}
const enNotices = await req("/notices", { cookie: en });
check("EN notices show English seeded titles",
  enNotices.text.includes("Admission Notice for the 2027 Academic Year") &&
  enNotices.text.includes("Annual Exam Routine Published"));
const enGallery = await req("/gallery", { cookie: en });
check("EN gallery shows English captions/albums",
  enGallery.text.includes("Science Fair") && enGallery.text.includes("Annual Sports"));
const enAcademics = await req("/academics", { cookie: en });
check("EN academics shows English classes/subjects",
  enAcademics.text.includes("Class Nine") && enAcademics.text.includes("Mathematics"));
const enTeachers = await req("/academics/teachers", { cookie: en });
check("EN teachers show English names/designations",
  enTeachers.text.includes("Senior Teacher") || enTeachers.text.includes("Assistant Teacher"));
const bnNotices = await req("/notices");
check("BN notices keep Bangla seeded titles", banglaRe.test(visibleText(bnNotices.text)));
const enSearch = await req("/api/search?q=notice", { cookie: en });
check("EN search results have no Bangla titles",
  enSearch.json?.ok && enSearch.json.data.items.filter((i) => !i.title.includes("স্মোক")).every((i) => !banglaRe.test(i.title)),
  JSON.stringify(enSearch.json?.data?.items));
const enNoticeChat = await req("/api/chat", {
  method: "POST", cookie: en, body: { message: "latest notice please" },
});
check("EN chatbot latest-notice reply has no Bangla",
  enNoticeChat.json?.ok && !banglaRe.test(enNoticeChat.json.data.reply),
  JSON.stringify(enNoticeChat.json?.data));
check("hero slider present with carousel semantics + controls",
  bnHome.text.includes('aria-roledescription="carousel"') &&
  bnHome.text.includes("hero-slider") &&
  (bnHome.text.match(/aria-roledescription="slide"/g) ?? []).length >= 4);
// Mobile overflow guard: hero grid must cap its column at
// minmax(0,1fr) (grid-cols-1) and slider dots must flex-shrink —
// the implicit auto column + fixed 44px dots (356px min-content)
// clipped the hero off the right edge at 320-390px.
check("hero cannot overflow phones (grid-cols-1 + flexible dots)",
  bnHome.text.includes("grid grid-cols-1 items-center") &&
  bnHome.text.includes("max-w-[44px] flex-1") &&
  bnHome.text.includes("hero-slider relative w-full min-w-0 max-w-full") &&
  !bnHome.text.includes("w-screen"));
check("footer year has no thousands separator (EN or BN)",
  !enHome.text.includes("2,026") && !bnHome.text.includes("২,০২৬") &&
  /© 20\d\d/.test(enHome.text));
const gallerySvg = await req("/gallery/lab.svg");
check("gallery placeholder image has no baked Bangla text",
  gallerySvg.status === 200 && !banglaRe.test(gallerySvg.text));
check("hero slider bilingual slide text",
  bnHome.text.includes("ভর্তি চলছে — অনলাইনে আবেদন") &&
  enHome.text.includes("Admission Open — Apply Online") &&
  enHome.text.includes("Smart Attendance, Instant Updates"));
const enAdmin = await req("/portal/admin", { cookie: `${admin.cookie}; ${en}` });
check("EN admin portal renders English tabs",
  enAdmin.status === 200 && enAdmin.text.includes("Analytics"));
const enStudent = await req("/portal/student", { cookie: `${student.cookie}; ${en}` });
check("EN student portal renders", enStudent.status === 200 && enStudent.text.includes("Dashboard"));
const enChat = await req("/api/chat", {
  method: "POST", cookie: en, body: { message: "How much is the monthly fee?" },
});
check("EN chatbot replies in English",
  enChat.json?.ok && /fee/i.test(enChat.json.data.reply) && !/[\u0980-\u09F2\u09F4-\u09FF]/.test(enChat.json.data.reply),
  JSON.stringify(enChat.json?.data));
const bnChat = await req("/api/chat", {
  method: "POST", body: { message: "মাসিক ফি কত?" },
});
check("BN chatbot replies in Bangla",
  bnChat.json?.ok && /[\u0980-\u09FF]/.test(bnChat.json.data.reply));
const enBadLogin = await req("/api/auth/login", {
  method: "POST", cookie: en, body: { email: "admin@campusmark.edu", password: "wrong-password" },
});
check("EN login error in English",
  enBadLogin.json?.ok === false && !/[\u0980-\u09F2\u09F4-\u09FF]/.test(enBadLogin.json.error?.message ?? ""),
  JSON.stringify(enBadLogin.json?.error));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) {
  console.log("Failures:", failures.join("; "));
  process.exit(1);
}
