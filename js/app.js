/* CampusMark School & College — futuristic digital campus web app.
   Public website + Student / Teacher / Guardian / Admin portals.
   State: Neon via /api/state when DATABASE_URL is configured,
   localStorage cache/fallback otherwise. Version-checked saves —
   a stale device can never silently overwrite newer data.
   Demo build: payment gateway + SMS are simulated (labelled in UI);
   no real money moves. See README.md before real student data. */
"use strict";

/* ---------------- helpers ---------------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = p => p + Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const fmtDate = iso => { if (!iso) return "—"; const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" }); };
const money = n => "৳" + Number(n || 0).toLocaleString("en-IN");
const initials = name => String(name || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
async function sha256(text) {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  } catch (e) { return "plain:" + text; }
}
function gradeOf(marks) {
  if (marks >= 80) return { g: "A+", p: 5 };
  if (marks >= 70) return { g: "A", p: 4 };
  if (marks >= 60) return { g: "A-", p: 3.5 };
  if (marks >= 50) return { g: "B", p: 3 };
  if (marks >= 40) return { g: "C", p: 2 };
  if (marks >= 33) return { g: "D", p: 1 };
  return { g: "F", p: 0 };
}
const MONTHS = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];

/* ---------------- seed demo data ---------------- */
function seedState() {
  const subjects = ["বাংলা","English","গণিত","বিজ্ঞান","ICT","সমাজবিজ্ঞান","ধর্ম","শারীরিক শিক্ষা"]
    .map((name, i) => ({ id: "sub" + (i + 1), name }));
  const classes = [
    { id: "c6a", name: "Class 6", section: "A", room: "২০১", classTeacher: "t3" },
    { id: "c7a", name: "Class 7", section: "A", room: "২০২", classTeacher: "t4" },
    { id: "c8a", name: "Class 8", section: "A", room: "৩০১", classTeacher: "t1" },
    { id: "c8b", name: "Class 8", section: "B", room: "৩০২", classTeacher: "t2" },
    { id: "c9a", name: "Class 9", section: "A", room: "৩০৩", classTeacher: "t5" },
    { id: "c10a", name: "Class 10", section: "A", room: "৪০১", classTeacher: "t6" },
    { id: "c11a", name: "Class 11", section: "Science", room: "৫০১", classTeacher: "t7" },
    { id: "c12a", name: "Class 12", section: "Science", room: "৫০২", classTeacher: "t8" }
  ];
  const teacherRows = [
    ["t1","Farhana Rahman","Mathematics","Senior Teacher","M.Sc, DU"],
    ["t2","Tanvir Hasan","English","Assistant Teacher","M.A, JU"],
    ["t3","Sharmin Akter","Bangla","Assistant Teacher","M.A, DU"],
    ["t4","Mahmudul Karim","Science","Senior Teacher","M.Sc, RU"],
    ["t5","Nusrat Jahan","ICT","Assistant Teacher","B.Sc CSE"],
    ["t6","Ariful Islam","Social Science","Assistant Teacher","M.S.S"],
    ["t7","Dr. Kamrul Hasan","Physics","Professor","PhD"],
    ["t8","Sabina Yasmin","Chemistry","Associate Professor","M.Sc"]
  ];
  const teachers = teacherRows.map((r, i) => ({
    id: r[0], userId: i === 0 ? "u-teacher" : "", name: r[1], department: r[2],
    designation: r[3], qualification: r[4], employeeId: "EMP-" + (1001 + i),
    email: r[1].toLowerCase().replace(/[^a-z]+/g, ".") + "@campusmark.edu",
    phone: "0171" + (1000000 + i * 137), joiningDate: "20" + (15 + i) + "-01-10"
  }));
  const studentNames = [
    ["Arif Chowdhury","c8a",1],["Mim Akter","c8a",2],["Rafiul Islam","c8a",3],
    ["Sadia Rahman","c8a",4],["Naimul Hasan","c8a",5],["Tania Sultana","c8a",6],
    ["Fahim Ahmed","c8b",1],["Priya Das","c8b",2],["Sakib Khan","c9a",1],
    ["Anika Tabassum","c9a",2],["Imran Hossain","c10a",1],["Farah Naz","c10a",2],
    ["Rohan Barua","c7a",1],["Zara Ahmed","c6a",1],["Adnan Sami","c11a",1],
    ["Meherin Islam","c12a",1]
  ];
  const students = studentNames.map((r, i) => ({
    id: "s" + (i + 1), userId: i === 0 ? "u-student" : "", name: r[0],
    roll: r[2], regNo: "REG-2026-" + String(1001 + i), classId: r[1],
    bloodGroup: ["A+","B+","O+","AB+"][i % 4], dob: "201" + (i % 4) + "-0" + ((i % 9) + 1) + "-15",
    guardianName: ["Karim Chowdhury","Rahim Akter","Jamal Islam","Salam Rahman"][i % 4],
    guardianPhone: "0181" + (2000000 + i * 211), phone: "0191" + (3000000 + i * 97),
    address: "House " + (i + 3) + ", Road " + ((i % 8) + 1) + ", Dhaka",
    photo: "", discount: i === 3 ? 20 : 0, scholarship: i === 1 ? "Merit 50%" : ""
  }));
  const users = [
    { id: "u-admin", name: "CampusMark Admin", email: "admin@campusmark.edu", phone: "01710000001",
      role: "admin", passHash: "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9", active: true },
    { id: "u-teacher", name: "Farhana Rahman", email: "teacher@campusmark.edu", phone: "01711000000",
      role: "teacher", teacherId: "t1",
      passHash: "cde383eee8ee7a4400adf7a15f716f179a2eb97646b37e089eb8d6d04e663416", active: true },
    { id: "u-student", name: "Arif Chowdhury", email: "student@campusmark.edu", phone: "01913000000",
      role: "student", studentId: "s1",
      passHash: "703b0a3d6ad75b649a28adde7d83c6251da457549263bc7ff45ec709b0a8448b", active: true },
    { id: "u-guardian", name: "Karim Chowdhury", email: "guardian@campusmark.edu", phone: "01812000000",
      role: "guardian", studentId: "s1",
      passHash: "35d4348f7341109a30f34199e87fdf1baca7a83148f6fa448ed71f737533b475", active: true }
  ];
  /* attendance: last 14 days for Class 8A + a few others */
  const attendance = [];
  students.slice(0, 10).forEach((st, si) => {
    for (let d = 13; d >= 0; d--) {
      const date = daysAgo(d);
      if (new Date(date).getDay() === 5) continue; /* Friday off */
      const status = (si + d) % 11 === 0 ? "Absent" : (si + d) % 7 === 0 ? "Late" : "Present";
      attendance.push({ id: uid("at"), studentId: st.id, classId: st.classId, date, status, markedBy: "t1" });
    }
  });
  /* results: two terms, 6 subjects, first 10 students */
  const results = [];
  const exams = [{ id: "ex1", name: "Half-Yearly 2026" }, { id: "ex2", name: "Annual 2026" }];
  students.slice(0, 10).forEach((st, si) => {
    exams.forEach((ex, ei) => {
      subjects.slice(0, 6).forEach((sub, subi) => {
        const marks = Math.min(98, 58 + ((si * 7 + subi * 11 + ei * 6) % 40));
        const gr = gradeOf(marks);
        results.push({ id: uid("rs"), studentId: st.id, examId: ex.id, subjectId: sub.id,
          marks, grade: gr.g, gpa: gr.p });
      });
    });
  });
  /* fee invoices: last 3 months */
  const feeInvoices = [];
  const now = new Date();
  students.forEach((st, si) => {
    for (let back = 2; back >= 0; back--) {
      const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
      const base = st.classId.startsWith("c1") && st.classId.length > 3 ? 2500 : 1500;
      const amount = Math.round(base * (1 - (st.discount || 0) / 100));
      const paid = back > 0 || si % 3 !== 0;
      feeInvoices.push({ id: uid("inv"), studentId: st.id, month: d.getMonth() + 1,
        year: d.getFullYear(), amount, dueDate: d.toISOString().slice(0, 8) + "10",
        status: paid ? "Paid" : "Due", method: paid ? ["bKash","Nagad","Cash"][si % 3] : "",
        trxId: paid ? "TRX" + (800000 + si * 13 + back) : "", paidAt: paid ? daysAgo(back * 28 + 4) : "" });
    }
  });
  const notices = [
    { id: "n1", title: "বার্ষিক পরীক্ষার সময়সূচি প্রকাশিত", category: "পরীক্ষা", pinned: true, publishedAt: daysAgo(1),
      body: "Class 6–12-এর বার্ষিক পরীক্ষা আগামী মাসের ৫ তারিখ থেকে শুরু হবে। বিস্তারিত রুটিন Academics পেজে ও নোটিস বোর্ডে দেওয়া হয়েছে। পরীক্ষার হলে admit card সঙ্গে আনা বাধ্যতামূলক।" },
    { id: "n2", title: "2027 শিক্ষাবর্ষে ভর্তি চলছে", category: "ভর্তি", pinned: true, publishedAt: daysAgo(3),
      body: "Class 6 থেকে Class 11 পর্যন্ত অনলাইন ভর্তি আবেদন চলছে। Online Admission পেজ থেকে আবেদন করে tracking ID সংরক্ষণ করুন। মেধাবী শিক্ষার্থীদের জন্য scholarship সুবিধা রয়েছে।" },
    { id: "n3", title: "শীতকালীন ছুটির ঘোষণা", category: "ছুটি", pinned: false, publishedAt: daysAgo(5),
      body: "শীতকালীন ছুটি উপলক্ষে প্রতিষ্ঠান ৭ দিন বন্ধ থাকবে। ছুটির পর যথারীতি ক্লাস শুরু হবে। জরুরি প্রয়োজনে অফিসের হটলাইনে যোগাযোগ করুন।" },
    { id: "n4", title: "আন্তঃস্কুল বিজ্ঞান মেলা", category: "ইভেন্ট", pinned: false, publishedAt: daysAgo(7),
      body: "আমাদের শিক্ষার্থীরা আন্তঃস্কুল বিজ্ঞান মেলায় অংশ নিচ্ছে। প্রকল্প জমা দেওয়ার শেষ তারিখ আগামী সপ্তাহ। আগ্রহীরা ICT বিভাগে যোগাযোগ করুন।" },
    { id: "n5", title: "মাসিক ফি পরিশোধের শেষ তারিখ", category: "ভর্তি", pinned: false, publishedAt: daysAgo(9),
      body: "চলতি মাসের টিউশন ফি মাসের ১০ তারিখের মধ্যে Student Portal থেকে bKash/Nagad-এর মাধ্যমে পরিশোধ করা যাবে। Digital receipt ডাউনলোড করে সংরক্ষণ করুন।" },
    { id: "n6", title: "বার্ষিক ক্রীড়া প্রতিযোগিতা", category: "ইভেন্ট", pinned: false, publishedAt: daysAgo(12),
      body: "বার্ষিক ক্রীড়া প্রতিযোগিতার ইভেন্টসমূহে নাম নিবন্ধন শুরু হয়েছে। শ্রেণি শিক্ষকের কাছে নাম জমা দিন।" }
  ];
  const gallery = [
    ["বিজ্ঞান মেলা 2026","ইভেন্ট","🔬","linear-gradient(140deg,#0EA5E9,#6366F1)",260],
    ["বার্ষিক ক্রীড়া দিবস","ইভেন্ট","🏆","linear-gradient(140deg,#F59E0B,#F43F5E)",190],
    ["কম্পিউটার ল্যাব","অবকাঠামো","💻","linear-gradient(140deg,#6366F1,#312E81)",220],
    ["লাইব্রেরি","অবকাঠামো","📚","linear-gradient(140deg,#059669,#0EA5E9)",180],
    ["সাংস্কৃতিক অনুষ্ঠান","ইভেন্ট","🎭","linear-gradient(140deg,#DB2777,#6366F1)",280],
    ["রোবোটিক্স ক্লাব","ক্লাব","🤖","linear-gradient(140deg,#0F766E,#10B981)",200],
    ["খেলার মাঠ","অবকাঠামো","⚽","linear-gradient(140deg,#16A34A,#84CC16)",170],
    ["সমাবর্তন","ইভেন্ট","🎓","linear-gradient(140deg,#1D4ED8,#0EA5E9)",240],
    ["শিল্পকলা প্রদর্শনী","ক্লাব","🎨","linear-gradient(140deg,#9333EA,#DB2777)",210]
  ].map((r, i) => ({ id: "g" + (i + 1), title: r[0], album: r[1], icon: r[2], art: r[3], height: r[4], photo: "" }));
  const events = [
    { id: "ev1", title: "বার্ষিক পরীক্ষা শুরু", date: daysAgo(-12), place: "মূল ভবন" },
    { id: "ev2", title: "বিজ্ঞান মেলা", date: daysAgo(-20), place: "অডিটোরিয়াম" },
    { id: "ev3", title: "অভিভাবক সভা", date: daysAgo(-6), place: "সেমিনার হল" },
    { id: "ev4", title: "বার্ষিক ক্রীড়া দিবস", date: daysAgo(-30), place: "খেলার মাঠ" }
  ];
  const routine = [];
  const days = ["শনিবার","রবিবার","সোমবার","মঙ্গলবার","বুধবার","বৃহস্পতিবার"];
  const slots = ["০৯:০০","১০:০০","১১:০০","১২:০০"];
  classes.slice(0, 4).forEach((cls, ci) => {
    days.forEach((day, di) => {
      slots.forEach((time, ti) => {
        const sub = subjects[(ci + di + ti) % 6];
        routine.push({ id: uid("rt"), classId: cls.id, day, time, subjectId: sub.id,
          teacherId: teachers[(ci + ti) % teachers.length].id, room: cls.room });
      });
    });
  });
  return {
    version: 1,
    settings: {
      schoolName: "CampusMark", tagline: "Futuristic School & College",
      heroTitle: "ভবিষ্যতের ক্যাম্পাস, আজই।",
      heroText: "ভর্তি, নোটিস, রেজাল্ট, উপস্থিতি আর ফি — সবকিছু এক ডিজিটাল ক্যাম্পাসে। শিক্ষার্থী, শিক্ষক ও অভিভাবকের জন্য আলাদা স্মার্ট পোর্টাল।",
      principalName: "Prof. Dr. A. Rahman", principalTitle: "Principal",
      principalMessage: "প্রযুক্তি আর মানবিক মূল্যবোধ একসাথে এগিয়ে নেওয়াই আমাদের অঙ্গীকার। প্রতিটি শিক্ষার্থী যেন নিজের সম্ভাবনার সর্বোচ্চটা ছুঁতে পারে — সেই লক্ষ্যেই আমাদের এই ডিজিটাল ক্যাম্পাস।",
      phone: "01710-000001", email: "info@campusmark.edu",
      address: "Campus Road, Dhaka, Bangladesh",
      admissionFee: 2000, monthlyFee: 1500, collegeFee: 2500,
      passRate: 98.6, founded: 1998
    },
    users, students, teachers, classes, subjects, exams, routine,
    attendance, results, feeInvoices, notices, gallery, events,
    admissions: [
      { id: "adm1", trackingId: "ADM-2026-1001", applicantName: "Rahim Uddin", classApplied: "Class 8",
        guardianName: "Karim Uddin", guardianPhone: "01712345678", email: "rahim@example.com",
        prevSchool: "Green Valley School", prevResult: "GPA 4.83", dob: "2013-05-12",
        status: "Pending", paymentStatus: "Paid (simulated)", submittedAt: daysAgo(2), photo: "" },
      { id: "adm2", trackingId: "ADM-2026-1002", applicantName: "Sumaiya Islam", classApplied: "Class 11",
        guardianName: "Nurul Islam", guardianPhone: "01812345678", email: "sumaiya@example.com",
        prevSchool: "City College", prevResult: "GPA 5.00", dob: "2009-09-03",
        status: "Shortlisted", paymentStatus: "Paid (simulated)", submittedAt: daysAgo(4), photo: "" }
    ],
    assignments: [
      { id: "as1", classId: "c8a", subjectId: "sub3", title: "বীজগণিত অধ্যায় ৪ — অনুশীলনী",
        details: "অনুশীলনী ৪.১-এর ১–১০ নম্বর অঙ্ক খাতায় করে ছবি আপলোড করুন।",
        dueDate: daysAgo(-3), teacherId: "t1" },
      { id: "as2", classId: "c8a", subjectId: "sub2", title: "Essay: My Digital Campus",
        details: "Write 250 words about how technology helps your learning.",
        dueDate: daysAgo(-5), teacherId: "t2" }
    ],
    submissions: [
      { id: "sb1", assignmentId: "as1", studentId: "s1", text: "সব অঙ্ক সম্পন্ন করেছি।",
        submittedAt: daysAgo(1), feedback: "খুব ভালো হয়েছে, ৭ নম্বরটা আরেকবার দেখো।", marks: 9 }
    ],
    materials: [
      { id: "mt1", classId: "c8a", subjectId: "sub3", title: "গণিত অধ্যায় ৪ — নোট (PDF)", link: "#", teacherId: "t1" },
      { id: "mt2", classId: "c8a", subjectId: "sub5", title: "ICT Chapter 2 — Slides", link: "#", teacherId: "t5" },
      { id: "mt3", classId: "c8a", subjectId: "sub1", title: "বাংলা ব্যাকরণ — সারসংক্ষেপ", link: "#", teacherId: "t3" }
    ],
    library: [
      { id: "lb1", studentId: "s1", book: "পদার্থবিজ্ঞান পরিচিতি", issuedAt: daysAgo(9), dueDate: daysAgo(-5), status: "Issued" },
      { id: "lb2", studentId: "s1", book: "English Grammar in Use", issuedAt: daysAgo(30), dueDate: daysAgo(16), status: "Returned" }
    ],
    leaves: [
      { id: "lv1", userId: "u-student", name: "Arif Chowdhury", role: "student",
        from: daysAgo(-2), to: daysAgo(-2), reason: "পারিবারিক অনুষ্ঠান", status: "Pending" }
    ],
    messages: [
      { id: "ms1", name: "Abdul Kader", email: "kader@example.com", phone: "01710000000",
        message: "Class 9-এ ভর্তির তথ্য জানতে চাই।", at: daysAgo(1), read: false }
    ],
    notifications: [], profileRequests: [],
    expenses: [
      { id: "xp1", title: "বিদ্যুৎ বিল", amount: 18500, date: daysAgo(6), kind: "expense" },
      { id: "xp2", title: "ল্যাব সরঞ্জাম", amount: 42000, date: daysAgo(11), kind: "expense" },
      { id: "xp3", title: "ক্যান্টিন ভাড়া", amount: 15000, date: daysAgo(8), kind: "income" }
    ],
    audit: [
      { id: "au1", at: new Date().toISOString(), actor: "System", action: "Demo data initialized" }
    ]
  };
}

/* ---------------- state + sync ---------------- */
let S = null;                 /* whole school state */
let cloudVersion = null;      /* revision loaded from cloud */
let cloudOk = false;          /* database reachable */
let sessionUserId = localStorage.getItem("cm_session") || "";
const LS_KEY = "cm_state_v1";

function currentUser() { return S.users.find(u => u.id === sessionUserId && u.active) || null; }
function audit(action) {
  const u = currentUser();
  S.audit.unshift({ id: uid("au"), at: new Date().toISOString(),
    actor: u ? u.name + " (" + u.role + ")" : "Visitor", action });
  S.audit = S.audit.slice(0, 400);
}
let saveTimer = null, saveWaiters = [];
function persist(opts) {
  opts = opts || {};
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {}
  if (!cloudOk) {
    if (opts.toast) toast("এই ডিভাইসে সেভ হয়েছে ✓ (cloud এখনো যুক্ত নয়)", "ok");
    return Promise.resolve(false);
  }
  return new Promise(resolve => {
    saveWaiters.push(resolve);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const waiters = saveWaiters; saveWaiters = [];
      try {
        const r = await fetch("/api/state", { method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: S, expectedVersion: cloudVersion }) });
        if (r.status === 409) {
          const fresh = await (await fetch("/api/state")).json();
          if (fresh.data) { S = fresh.data; cloudVersion = fresh.version;
            try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {} }
          toast("অন্য ডিভাইস থেকে নতুন তথ্য এসেছে — সর্বশেষটা লোড করা হয়েছে, আবার চেষ্টা করুন।", "err");
          render();
          waiters.forEach(w => w(false));
          return;
        }
        if (!r.ok) throw new Error("save " + r.status);
        const out = await r.json();
        cloudVersion = out.version;
        if (opts.toast) toast("Cloud-এ সেভ হয়েছে ✓", "ok");
        waiters.forEach(w => w(true));
      } catch (e) {
        if (opts.toast) toast("সংযোগ ধীর — তথ্য এই ডিভাইসে সেভ আছে, পরে cloud-এ যাবে।", "err");
        waiters.forEach(w => w(false));
      }
    }, 250);
  });
}
async function loadState() {
  let local = null;
  try { local = JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch (e) {}
  try {
    const r = await fetch("/api/state");
    if (r.ok) {
      const out = await r.json();
      cloudOk = true;
      if (out.data && out.data.version) {
        S = out.data; cloudVersion = out.version;
        try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {}
        return;
      }
      S = (local && local.version) ? local : seedState();
      cloudVersion = null;
      await persist({});
      return;
    }
  } catch (e) { /* static hosting / offline — local fallback */ }
  cloudOk = false;
  S = (local && local.version) ? local : seedState();
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {}
}

/* ---------------- lookups ---------------- */
const className = id => { const c = S.classes.find(x => x.id === id);
  return c ? c.name + " (" + c.section + ")" : "—"; };
const subjectName = id => (S.subjects.find(x => x.id === id) || {}).name || "—";
const teacherName = id => (S.teachers.find(x => x.id === id) || {}).name || "—";
const studentById = id => S.students.find(x => x.id === id);
const examName = id => (S.exams.find(x => x.id === id) || {}).name || "—";
function attendanceStats(studentId) {
  const rows = S.attendance.filter(a => a.studentId === studentId);
  const present = rows.filter(a => a.status !== "Absent").length;
  return { total: rows.length, present, absent: rows.length - present,
    late: rows.filter(a => a.status === "Late").length,
    pct: rows.length ? Math.round(present / rows.length * 100) : 0 };
}
function gpaOf(studentId, examId) {
  const rows = S.results.filter(r => r.studentId === studentId && r.examId === examId);
  if (!rows.length) return null;
  return Math.round(rows.reduce((a, r) => a + r.gpa, 0) / rows.length * 100) / 100;
}
function dueInvoices(studentId) {
  return S.feeInvoices.filter(i => i.studentId === studentId && i.status === "Due");
}
function toast(msg, kind) {
  const t = document.createElement("div");
  t.className = "toast " + (kind || ""); t.textContent = msg;
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), 4200);
}
function openModal(html) { $("#modalBox").innerHTML = html; $("#modalWrap").hidden = false; }
function closeModal() { $("#modalWrap").hidden = true; $("#modalBox").innerHTML = ""; }
function printDoc(html) {
  $("#printArea").innerHTML = '<div class="print-doc">' + html + "</div>";
  setTimeout(() => window.print(), 60);
}
function qrSvg(seedText) {
  let h = 0; for (const ch of seedText) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let cells = "";
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    h = (h * 1103515245 + 12345) >>> 0;
    const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    const on = finder ? (x % 6 !== 0 && y % 6 !== 0) || x === 0 || y === 0 : (h >> 8) % 2 === 0;
    if (on) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
  }
  return '<svg viewBox="0 0 21 21" fill="#0B1120" aria-label="QR">' + cells + "</svg>";
}

/* ---------------- public views ---------------- */
function noticeItem(n) {
  const d = new Date(n.publishedAt + "T00:00:00");
  return '<article class="list-item reveal in"><div class="date-box"><b>' + d.getDate() +
    '</b><small>' + MONTHS[d.getMonth()] + '</small></div><div style="flex:1;min-width:0">' +
    '<div class="row"><span class="badge badge-info">' + esc(n.category) + '</span>' +
    (n.pinned ? '<span class="badge badge-late">📌 Pinned</span>' : '') +
    '<span class="tiny muted">' + fmtDate(n.publishedAt) + '</span></div>' +
    '<h3 style="margin:.35rem 0">' + esc(n.title) + '</h3>' +
    '<p class="muted small" style="margin:0">' + esc(n.body.slice(0, 130)) + '…</p></div>' +
    '<button class="btn btn-sm" onclick="App.readNotice(\'' + n.id + '\')">পড়ুন</button></article>';
}
function viewHome() {
  const st = S.settings;
  const nextEvent = [...S.events].filter(e => e.date >= today()).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  const latest = [...S.notices].sort((a, b) => (b.pinned - a.pinned) || (a.publishedAt < b.publishedAt ? 1 : -1)).slice(0, 3);
  const top = S.students.slice(0, 10).map(s => ({ s, g: gpaOf(s.id, "ex2") || 0 }))
    .sort((a, b) => b.g - a.g).slice(0, 4);
  const todayName = ["রবিবার","সোমবার","মঙ্গলবার","বুধবার","বৃহস্পতিবার","শুক্রবার","শনিবার"][new Date().getDay()];
  const liveClasses = S.routine.filter(r => r.day === todayName).slice(0, 4);
  return `
  <section class="hero glass reveal in" id="hero">
    <div style="position:relative;z-index:1">
      <span class="kicker">● ${esc(st.tagline)} · Est. ${st.founded}</span>
      <h1>${esc(st.heroTitle.split(",")[0])}<span class="grad-text">${st.heroTitle.includes(",") ? "," + esc(st.heroTitle.split(",").slice(1).join(",")) : ""}</span></h1>
      <p class="lead">${esc(st.heroText)}</p>
      <div class="hero-cta">
        <a class="btn btn-primary magnetic" href="#/admission">অনলাইন ভর্তি আবেদন →</a>
        <a class="btn magnetic" href="#/notices">নোটিস বোর্ড</a>
        <a class="btn btn-ghost" href="#/login">Portal Login</a>
      </div>
      <div class="row mt small muted"><span>✓ ${S.students.length * 68}+ শিক্ষার্থী</span><span>✓ ${st.passRate}% পাসের হার</span><span>✓ Digital ID · Online Fee · Live Result</span></div>
    </div>
    <div class="hero-visual" id="heroVisual">
      <div class="holo holo-main float-anim" data-depth="14">
        <div class="lbl">আজকের উপস্থিতি</div><div class="big" data-count="${todayAttendancePct()}">0%</div>
        <div class="small" style="opacity:.9">${fmtDate(today())} · সব শ্রেণি</div>
      </div>
      <div class="holo holo-a glass float-anim2" data-depth="26">
        <div class="lbl muted">পরবর্তী ইভেন্ট</div><div class="val" style="font-size:1.05rem">${nextEvent ? esc(nextEvent.title) : "—"}</div>
        <div class="small muted">${nextEvent ? fmtDate(nextEvent.date) + " · " + esc(nextEvent.place) : ""}</div>
      </div>
      <div class="holo holo-b glass float-anim" data-depth="20">
        <div class="lbl muted">ভর্তি চলছে</div><div class="val">2027 Session</div>
        <a class="small" href="#/admission" style="color:var(--cyan);font-weight:700">আবেদন করুন →</a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="bento">
      <div class="card reveal"><span class="lbl">মোট শিক্ষার্থী</span><span class="stat grad-text" data-count="${S.students.length * 68}">0</span><span class="small muted">Class 6–12</span></div>
      <div class="card reveal"><span class="lbl">পাসের হার</span><span class="stat grad-text" data-count="${st.passRate}" data-suffix="%">0%</span><span class="small muted">SSC / HSC</span></div>
      <div class="card reveal wide"><span class="lbl">আজকের Live Class (${todayName})</span>
        ${liveClasses.length ? liveClasses.map(r => `<div class="spread small"><span><b>${esc(r.time)}</b> · ${esc(subjectName(r.subjectId))}</span><span class="muted">${esc(className(r.classId))}</span></div>`).join("") : '<span class="muted small">আজ ছুটির দিন</span>'}
      </div>
      <div class="card reveal wide"><span class="lbl">পরবর্তী ইভেন্ট Countdown</span>
        <div class="countdown" id="countdown" data-date="${nextEvent ? nextEvent.date : ""}">
          <span><b data-cd="d">–</b><small>দিন</small></span><span><b data-cd="h">–</b><small>ঘণ্টা</small></span>
          <span><b data-cd="m">–</b><small>মিনিট</small></span><span><b data-cd="s">–</b><small>সেকেন্ড</small></span>
        </div><span class="small muted">${nextEvent ? esc(nextEvent.title) : ""}</span></div>
      <div class="card reveal"><span class="lbl">শিক্ষক</span><span class="stat grad-text" data-count="${S.teachers.length * 9}">0</span><span class="small muted">অভিজ্ঞ ফ্যাকাল্টি</span></div>
      <div class="card reveal"><span class="lbl">সর্বশেষ নোটিস</span><b>${latest[0] ? esc(latest[0].title) : "—"}</b>
        <a class="small" href="#/notices" style="color:var(--cyan);font-weight:700">সব নোটিস →</a></div>
    </div>
  </section>

  <section class="section grid grid-2">
    <div class="card reveal"><span class="kicker">Principal's Message</span>
      <div class="row mt"><span class="avatar avatar-lg">${initials(st.principalName)}</span>
      <div><h3 style="margin:0">${esc(st.principalName)}</h3><span class="muted small">${esc(st.principalTitle)}, ${esc(st.schoolName)}</span></div></div>
      <p class="muted">“${esc(st.principalMessage)}”</p></div>
    <div class="card reveal"><span class="kicker">Top Students · Annual 2026</span><div class="list mt">
      ${top.map((t, i) => `<div class="spread"><span class="row"><span class="avatar">${initials(t.s.name)}</span>
        <span><b>${esc(t.s.name)}</b><br><small class="muted">${esc(className(t.s.classId))} · Roll ${t.s.roll}</small></span></span>
        <span class="badge ${i === 0 ? "badge-late" : "badge-info"}">GPA ${t.g.toFixed(2)}</span></div>`).join("")}
    </div></div>
  </section>

  <section class="section">
    <div class="section-head"><div><span class="kicker">Notice Board</span><h2>গুরুত্বপূর্ণ নোটিস</h2></div>
    <a class="btn btn-sm" href="#/notices">সব দেখুন →</a></div>
    <div class="list">${latest.map(noticeItem).join("")}</div>
  </section>

  <section class="section">
    <div class="section-head"><div><span class="kicker">Our Journey</span><h2>আমাদের যাত্রা</h2></div></div>
    <div class="timeline">
      ${[[st.founded,"প্রতিষ্ঠা","মাত্র ১২০ শিক্ষার্থী নিয়ে যাত্রা শুরু।"],
         [2008,"নতুন ক্যাম্পাস","বিজ্ঞান ল্যাব, লাইব্রেরি ও খেলার মাঠসহ আধুনিক ভবন।"],
         [2018,"কলেজ শাখা","Class 11–12 Science ও Humanities শাখা চালু।"],
         [2024,"Digital Campus","অনলাইন ভর্তি, ডিজিটাল ID ও স্মার্ট পোর্টাল চালু।"],
         [2026,"Futuristic Campus","AI সহকারী, live attendance ও online fee payment।"]]
        .map(r => `<div class="tl-item reveal"><span class="tl-year">${r[0]}</span>
          <h3 style="margin:.2rem 0">${r[1]}</h3><p class="muted" style="margin:0">${r[2]}</p></div>`).join("")}
    </div>
  </section>

  <section class="section">
    <div class="section-head"><div><span class="kicker">Events</span><h2>আসন্ন ইভেন্ট</h2></div></div>
    <div class="grid grid-4">${[...S.events].sort((a,b)=>a.date<b.date?-1:1).map(e => `
      <div class="card reveal"><div class="date-box mb"><b>${new Date(e.date+"T00:00:00").getDate()}</b>
      <small>${MONTHS[new Date(e.date+"T00:00:00").getMonth()]}</small></div>
      <h3 style="font-size:1.05rem">${esc(e.title)}</h3><span class="muted small">📍 ${esc(e.place)} · ${fmtDate(e.date)}</span></div>`).join("")}
    </div>
  </section>`;
}
function todayAttendancePct() {
  const rows = S.attendance.filter(a => a.date === today());
  const base = rows.length ? rows : S.attendance.filter(a => a.date === daysAgo(1));
  if (!base.length) return 94;
  return Math.round(base.filter(a => a.status !== "Absent").length / base.length * 100);
}

function viewAbout() {
  const st = S.settings;
  const board = [["Prof. Dr. A. Rahman","সভাপতি"],["Engr. Salma Khatun","সহ-সভাপতি"],
    ["Adv. Rezaul Karim","সদস্য"],["Dr. Farida Ahmed","সদস্য"]];
  const facilities = [["🔬","বিজ্ঞান ল্যাব","পদার্থ, রসায়ন ও জীববিজ্ঞানের আলাদা আধুনিক ল্যাব"],
    ["💻","কম্পিউটার ল্যাব","প্রতিটি শিক্ষার্থীর জন্য কম্পিউটার ও দ্রুত ইন্টারনেট"],
    ["📚","লাইব্রেরি","২০,০০০+ বই ও ডিজিটাল রিসোর্স"],
    ["⚽","খেলার মাঠ","ক্রিকেট, ফুটবল ও অ্যাথলেটিকসের বিশাল মাঠ"],
    ["🎭","অডিটোরিয়াম","৮০০ আসনের সাংস্কৃতিক ও একাডেমিক হল"],
    ["🚌","পরিবহন","শহরের প্রধান রুটে নিজস্ব বাস সার্ভিস"]];
  return `<section class="section" style="margin-top:8px">
    <span class="kicker">About Us</span><h2 style="font-size:clamp(1.8rem,5vw,2.6rem)">${esc(st.schoolName)} <span class="grad-text">School & College</span></h2>
    <p class="muted" style="max-width:70ch">${st.founded} সালে প্রতিষ্ঠিত ${esc(st.schoolName)} আজ শহরের অন্যতম সেরা শিক্ষাপ্রতিষ্ঠান। প্রচলিত শিক্ষার পাশাপাশি আমরা গড়ে তুলেছি একটি পূর্ণাঙ্গ ডিজিটাল ক্যাম্পাস — যেখানে ভর্তি থেকে রেজাল্ট পর্যন্ত সবকিছু স্বচ্ছ, দ্রুত ও প্রযুক্তিনির্ভর।</p>
    <div class="grid grid-2 mt">
      <div class="card reveal in"><h3>🎯 আমাদের Mission</h3><p class="muted">প্রতিটি শিক্ষার্থীকে জ্ঞান, দক্ষতা ও মূল্যবোধে সমৃদ্ধ করে ভবিষ্যতের চ্যালেঞ্জের জন্য প্রস্তুত করা।</p></div>
      <div class="card reveal in"><h3>🔭 আমাদের Vision</h3><p class="muted">বাংলাদেশের সবচেয়ে প্রযুক্তি-অগ্রসর ও মানবিক শিক্ষাপ্রতিষ্ঠান হিসেবে নিজেকে প্রতিষ্ঠিত করা।</p></div>
    </div></section>
  <section class="section"><div class="section-head"><h2>পরিচালনা পর্ষদ</h2></div>
    <div class="grid grid-4">${board.map(b => `<div class="card reveal in" style="text-align:center">
      <span class="avatar avatar-lg" style="margin:0 auto 10px">${initials(b[0])}</span>
      <h3 style="font-size:1.02rem">${b[0]}</h3><span class="muted small">${b[1]}</span></div>`).join("")}</div></section>
  <section class="section"><div class="section-head"><h2>অবকাঠামো</h2></div>
    <div class="grid grid-3">${facilities.map(f => `<div class="card reveal in">
      <div style="font-size:2.1rem">${f[0]}</div><h3 class="mt">${f[1]}</h3><p class="muted small">${f[2]}</p></div>`).join("")}</div></section>`;
}

let acadFilter = { q: "", dept: "সব" };
function viewAcademics() {
  const depts = ["সব", ...new Set(S.teachers.map(t => t.department))];
  const teachers = S.teachers.filter(t =>
    (acadFilter.dept === "সব" || t.department === acadFilter.dept) &&
    (t.name + t.department).toLowerCase().includes(acadFilter.q.toLowerCase()));
  const examRoutine = [["বাংলা","৫ তারিখ","০৯:০০"],["English","৭ তারিখ","০৯:০০"],
    ["গণিত","৯ তারিখ","০৯:০০"],["বিজ্ঞান","১১ তারিখ","০৯:০০"],["ICT","১৩ তারিখ","০৯:০০"]];
  return `<section class="section" style="margin-top:8px"><span class="kicker">Academics</span>
    <h2 style="font-size:clamp(1.8rem,5vw,2.6rem)">শ্রেণি, রুটিন ও <span class="grad-text">শিক্ষকবৃন্দ</span></h2>
    <div class="grid grid-4 mt">${S.classes.map(c => `<div class="card reveal in">
      <h3>${esc(c.name)}</h3><span class="muted small">Section ${esc(c.section)} · Room ${esc(c.room)}<br>
      Class Teacher: ${esc(teacherName(c.classTeacher))}<br>
      শিক্ষার্থী: ${S.students.filter(s => s.classId === c.id).length * 34}</span></div>`).join("")}</div>
    <div class="row mt">
      <button class="btn btn-primary btn-sm" onclick="App.downloadSyllabus()">⬇ সিলেবাস ডাউনলোড</button>
      <button class="btn btn-sm" onclick="App.showRoutine()">🗓 ক্লাস রুটিন দেখুন</button>
    </div></section>
  <section class="section"><div class="section-head"><h2>পরীক্ষার রুটিন</h2><span class="badge badge-late">বার্ষিক পরীক্ষা</span></div>
    <div class="card table-wrap"><table><tr><th>বিষয়</th><th>তারিখ</th><th>সময়</th></tr>
    ${examRoutine.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</table></div></section>
  <section class="section"><div class="section-head"><h2>শিক্ষকবৃন্দ</h2>
    <input class="input" style="max-width:260px" placeholder="শিক্ষক খুঁজুন…" value="${esc(acadFilter.q)}"
      oninput="App.acadSearch(this.value)"></div>
    <div class="row mb">${depts.map(d => `<button class="chip ${acadFilter.dept === d ? "active" : ""}"
      onclick="App.acadDept('${esc(d)}')">${esc(d)}</button>`).join("")}</div>
    ${teachers.length ? `<div class="grid grid-4">${teachers.map(t => `<div class="card reveal in" style="text-align:center">
      <span class="avatar avatar-lg" style="margin:0 auto 10px">${initials(t.name)}</span>
      <h3 style="font-size:1.02rem;margin-bottom:2px">${esc(t.name)}</h3>
      <span class="badge badge-info">${esc(t.department)}</span>
      <p class="muted small">${esc(t.designation)}<br>${esc(t.qualification)}</p></div>`).join("")}</div>`
    : '<div class="card empty"><span class="e-ic">🔍</span>কোনো শিক্ষক পাওয়া যায়নি।</div>'}
  </section>`;
}

let noticeFilter = { q: "", cat: "সব" };
function viewNotices() {
  const cats = ["সব","পরীক্ষা","ছুটি","ভর্তি","ইভেন্ট"];
  const rows = [...S.notices]
    .filter(n => (noticeFilter.cat === "সব" || n.category === noticeFilter.cat) &&
      (n.title + n.body).toLowerCase().includes(noticeFilter.q.toLowerCase()))
    .sort((a, b) => (b.pinned - a.pinned) || (a.publishedAt < b.publishedAt ? 1 : -1));
  return `<section class="section" style="margin-top:8px"><span class="kicker">Digital Notice Board</span>
    <h2 style="font-size:clamp(1.8rem,5vw,2.6rem)">নোটিস <span class="grad-text">বোর্ড</span></h2>
    <div class="spread mt mb"><div class="row">${cats.map(c =>
      `<button class="chip ${noticeFilter.cat === c ? "active" : ""}" onclick="App.noticeCat('${c}')">${c}</button>`).join("")}</div>
      <input class="input" style="max-width:260px" placeholder="নোটিস খুঁজুন…" value="${esc(noticeFilter.q)}"
        oninput="App.noticeSearch(this.value)"></div>
    ${rows.length ? '<div class="list">' + rows.map(noticeItem).join("") + "</div>"
      : '<div class="card empty"><span class="e-ic">📭</span>এই ক্যাটাগরিতে কোনো নোটিস নেই।</div>'}
  </section>`;
}

let galleryFilter = "সব";
function viewGallery() {
  const albums = ["সব", ...new Set(S.gallery.map(g => g.album))];
  const rows = S.gallery.filter(g => galleryFilter === "সব" || g.album === galleryFilter);
  return `<section class="section" style="margin-top:8px"><span class="kicker">Media Gallery</span>
    <h2 style="font-size:clamp(1.8rem,5vw,2.6rem)">ক্যাম্পাস <span class="grad-text">গ্যালারি</span></h2>
    <div class="row mt mb">${albums.map(a =>
      `<button class="chip ${galleryFilter === a ? "active" : ""}" onclick="App.galleryAlbum('${esc(a)}')">${esc(a)}</button>`).join("")}</div>
    <div class="masonry">${rows.map(g => `<figure class="g-item" style="margin:0 0 14px" onclick="App.lightbox('${g.id}')">
      ${g.photo ? `<img src="${g.photo}" alt="${esc(g.title)}" style="width:100%;display:block">`
        : `<div class="g-art" style="background:${g.art};min-height:${g.height}px">${g.icon}</div>`}
      <figcaption class="g-cap">${esc(g.title)}<small>${esc(g.album)}</small></figcaption></figure>`).join("")}</div>
    <div class="card mt reveal in"><div class="spread"><div><h3>🎬 ক্যাম্পাস ভিডিও ট্যুর</h3>
      <p class="muted small" style="margin:0">আমাদের ক্যাম্পাস, ল্যাব ও শিক্ষার্থী জীবনের ঝলক ভিডিওতে দেখুন।</p></div>
      <button class="btn btn-primary" onclick="App.videoTour()">▶ ভিডিও দেখুন</button></div></div>
  </section>`;
}

function viewContact() {
  const st = S.settings;
  return `<section class="section" style="margin-top:8px"><span class="kicker">Contact</span>
    <h2 style="font-size:clamp(1.8rem,5vw,2.6rem)">যোগাযোগ <span class="grad-text">করুন</span></h2>
    <div class="grid grid-2 mt">
      <div class="card reveal in">
        <div class="g-art" style="background:linear-gradient(140deg,#0B1120,#164E7E);border-radius:16px;min-height:210px;font-size:1rem;flex-direction:column;gap:6px">
          <span style="font-size:2.6rem">📍</span><b>${esc(st.address)}</b>
          <a href="https://maps.google.com/?q=${encodeURIComponent(st.address)}" target="_blank" rel="noopener" style="color:#7DD3FC;font-weight:700">Google Maps-এ খুলুন →</a>
        </div>
        <div class="list mt">
          <div class="spread"><span>📞 জরুরি হটলাইন</span><b class="en">${esc(st.phone)}</b></div>
          <div class="spread"><span>✉️ ইমেইল</span><b class="en">${esc(st.email)}</b></div>
          <div class="spread"><span>🕘 অফিস সময়</span><b>শনি–বৃহস্পতি, ৮টা–৪টা</b></div>
        </div>
      </div>
      <form class="card reveal in" onsubmit="return App.submitContact(event)">
        <h3>বার্তা পাঠান</h3>
        <div class="form-grid">
          <div class="field"><label>আপনার নাম *</label><input class="input" id="ctName" required></div>
          <div class="field"><label>মোবাইল</label><input class="input" id="ctPhone" inputmode="tel"></div>
          <div class="field" style="grid-column:1/-1"><label>ইমেইল</label><input class="input" id="ctEmail" type="email"></div>
          <div class="field" style="grid-column:1/-1"><label>বার্তা *</label>
            <textarea class="input" id="ctMsg" required placeholder="আপনার প্রশ্ন বা বার্তা লিখুন…"></textarea></div>
        </div>
        <button class="btn btn-primary mt" type="submit">বার্তা পাঠান →</button>
        <p class="tiny muted">বার্তাটি Admin প্যানেলে পৌঁছাবে, অফিস থেকে যোগাযোগ করা হবে।</p>
      </form>
    </div></section>`;
}

/* ---------------- online admission (multi-step) ---------------- */
let adm = null;
function freshAdm() {
  return { step: 1, name: "", dob: "", gender: "ছেলে", blood: "A+", phone: "", email: "",
    guardianName: "", guardianPhone: "", guardianRel: "পিতা", address: "",
    classApplied: "Class 8", prevSchool: "", prevResult: "", photo: "",
    payMethod: "bKash", trackingId: "" };
}
function viewAdmission() {
  if (!adm) adm = freshAdm();
  const steps = ["ব্যক্তিগত তথ্য","অভিভাবক","পূর্ববর্তী রেজাল্ট","ছবি","পেমেন্ট","Admit Card"];
  let body = "";
  const f = (label, id, val, attrs) => `<div class="field"><label>${label}</label>
    <input class="input" id="${id}" value="${esc(val)}" ${attrs || ""}></div>`;
  if (adm.step === 1) body = `<div class="form-grid">
      ${f("শিক্ষার্থীর নাম *","adName",adm.name,"required")}
      ${f("জন্মতারিখ *","adDob",adm.dob,'type="date" required')}
      <div class="field"><label>লিঙ্গ</label><select class="input" id="adGender">
        ${["ছেলে","মেয়ে"].map(g => `<option ${adm.gender === g ? "selected" : ""}>${g}</option>`).join("")}</select></div>
      <div class="field"><label>রক্তের গ্রুপ</label><select class="input" id="adBlood">
        ${["A+","A-","B+","B-","O+","O-","AB+","AB-"].map(g => `<option ${adm.blood === g ? "selected" : ""}>${g}</option>`).join("")}</select></div>
      ${f("মোবাইল নম্বর *","adPhone",adm.phone,'inputmode="tel" required placeholder="01XXXXXXXXX"')}
      ${f("ইমেইল","adEmail",adm.email,'type="email"')}
      <div class="field"><label>ভর্তির শ্রেণি *</label><select class="input" id="adClass">
        ${["Class 6","Class 7","Class 8","Class 9","Class 10","Class 11","Class 12"]
          .map(c => `<option ${adm.classApplied === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
    </div>`;
  else if (adm.step === 2) body = `<div class="form-grid">
      ${f("অভিভাবকের নাম *","adGName",adm.guardianName,"required")}
      ${f("অভিভাবকের মোবাইল *","adGPhone",adm.guardianPhone,'inputmode="tel" required')}
      <div class="field"><label>সম্পর্ক</label><select class="input" id="adGRel">
        ${["পিতা","মাতা","অন্যান্য"].map(g => `<option ${adm.guardianRel === g ? "selected" : ""}>${g}</option>`).join("")}</select></div>
      <div class="field" style="grid-column:1/-1"><label>বর্তমান ঠিকানা</label>
        <textarea class="input" id="adAddress">${esc(adm.address)}</textarea></div>
    </div>`;
  else if (adm.step === 3) body = `<div class="form-grid">
      ${f("পূর্ববর্তী প্রতিষ্ঠান","adPrevSchool",adm.prevSchool)}
      ${f("পূর্ববর্তী রেজাল্ট (GPA)","adPrevResult",adm.prevResult,'placeholder="যেমন: GPA 4.83"')}
    </div><p class="muted small">মেধা তালিকার জন্য পূর্ববর্তী রেজাল্ট গুরুত্বপূর্ণ। সনদপত্র ভর্তির সময় অফিসে জমা দিতে হবে।</p>`;
  else if (adm.step === 4) body = `<div style="text-align:center">
      ${adm.photo ? `<img src="${adm.photo}" alt="শিক্ষার্থীর ছবি" style="width:150px;height:170px;object-fit:cover;border-radius:18px;border:2px solid var(--cyan)">`
        : '<div class="empty"><span class="e-ic">🖼️</span>পাসপোর্ট সাইজের ছবি আপলোড করুন (ঐচ্ছিক)</div>'}
      <div class="mt"><label class="btn btn-sm" for="adPhotoFile">📷 ছবি বাছাই করুন</label>
      <input type="file" id="adPhotoFile" accept="image/*" hidden onchange="App.admPhoto(this)"></div>
      <p class="tiny muted">ছবি ছাড়াও আবেদন করা যাবে; পরে অফিসে ছবি জমা দিলেই হবে।</p></div>`;
  else if (adm.step === 5) body = `
      <div class="spread mb"><span>ভর্তি ফি (${esc(adm.classApplied)})</span><b class="en" style="font-size:1.3rem">${money(S.settings.admissionFee)}</b></div>
      <div class="pay-methods">${[["bKash","#E2136E"],["Nagad","#EE4023"],["Card","#1D4ED8"]].map(m =>
        `<button type="button" class="pay-method ${adm.payMethod === m[0] ? "sel" : ""}" onclick="App.admPay('${m[0]}')">
          <span class="pm-logo" style="color:${m[1]}">${m[0]}</span><br><small class="muted">মোবাইল ব্যাংকিং / কার্ড</small></button>`).join("")}
      </div>
      <div class="sim-note mt">ℹ️ <b>Demo payment:</b> এই version-এ payment simulated — আসল টাকা কাটবে না। Client-এর merchant account দিয়ে আসল bKash/Nagad/SSLCommerz gateway পরে যুক্ত হবে।</div>`;
  else body = `<div style="text-align:center">
      <div style="font-size:3rem">🎉</div><h3>আবেদন সফলভাবে জমা হয়েছে!</h3>
      <p class="muted">আপনার Tracking ID সংরক্ষণ করুন:</p>
      <p class="en" style="font-size:1.5rem;font-weight:800">${esc(adm.trackingId)}</p>
      <p class="small muted">Admin যাচাইয়ের পর SMS/ইমেইলে ফলাফল জানানো হবে (demo version-এ notification record তৈরি হয়)।</p>
      <div class="row" style="justify-content:center">
        <button class="btn btn-primary" onclick="App.printAdmitCard()">⬇ Admit Card প্রিন্ট / PDF</button>
        <a class="btn" href="#/home">হোমে ফিরুন</a></div></div>`;
  return `<section class="section" style="margin-top:8px;max-width:820px;margin-inline:auto">
    <span class="kicker">Online Admission · 2027 Session</span>
    <h2 style="font-size:clamp(1.8rem,5vw,2.6rem)">অনলাইন <span class="grad-text">ভর্তি আবেদন</span></h2>
    <div class="card mt">
      <div class="steps">${steps.map((s, i) =>
        `<span class="step ${adm.step === i + 1 ? "active" : adm.step > i + 1 ? "done" : ""}">${i + 1}. ${s}</span>`).join("")}</div>
      <form onsubmit="return App.admNext(event)">${body}
        ${adm.step < 6 ? `<div class="spread mt">
          <button type="button" class="btn btn-ghost" ${adm.step === 1 ? "disabled" : ""} onclick="App.admBack()">← পেছনে</button>
          <button class="btn btn-primary" type="submit">${adm.step === 5 ? "পেমেন্ট করে জমা দিন ✓" : "পরের ধাপ →"}</button>
        </div>` : ""}
      </form>
    </div>
    <div class="card mt"><h3>আবেদনের অবস্থা দেখুন</h3>
      <form class="row" onsubmit="return App.trackAdmission(event)">
        <input class="input" id="trackId" style="flex:1;min-width:200px" placeholder="Tracking ID (যেমন: ADM-2026-1001)">
        <button class="btn" type="submit">খুঁজুন</button></form>
      <div id="trackResult" class="mt"></div></div>
  </section>`;
}

/* ---------------- login ---------------- */
function viewLogin() {
  const demo = [["admin","Admin","admin@campusmark.edu","admin123","👑"],
    ["teacher","Teacher","teacher@campusmark.edu","teacher123","🧑‍🏫"],
    ["student","Student","student@campusmark.edu","student123","🎒"],
    ["guardian","Guardian","guardian@campusmark.edu","guardian123","👨‍👩‍👧"]];
  return `<section class="section" style="margin-top:8px;max-width:640px;margin-inline:auto">
    <div style="text-align:center"><span class="brand-mark" style="width:64px;height:64px;font-size:1.4rem;margin:0 auto 12px;display:grid">CM</span>
    <h2 style="font-size:2rem">Portal <span class="grad-text">Login</span></h2>
    <p class="muted">Student, Teacher, Guardian ও Admin — নিজের অ্যাকাউন্টে প্রবেশ করুন।</p></div>
    <form class="card mt" onsubmit="return App.doLogin(event)">
      <div class="field mb"><label>ইমেইল / ID</label>
        <input class="input" id="liEmail" type="email" required placeholder="you@campusmark.edu" autocomplete="username"></div>
      <div class="field mb"><label>পাসওয়ার্ড</label>
        <input class="input" id="liPass" type="password" required placeholder="••••••••" autocomplete="current-password"></div>
      <button class="btn btn-primary" style="width:100%" type="submit" id="liBtn">প্রবেশ করুন →</button>
      <p class="tiny muted" style="text-align:center">পাসওয়ার্ড ভুলে গেলে অফিস/Admin-এর সঙ্গে যোগাযোগ করুন।</p>
    </form>
    <div class="card mt"><h3>Demo Login — এক ক্লিকে পরীক্ষা করুন</h3>
      <p class="small muted">Client demo-র জন্য প্রতিটি role-এর নমুনা অ্যাকাউন্ট। কার্ডে ক্লিক করলেই লগইন হবে।</p>
      <div class="demo-grid">${demo.map(d => `<button class="demo-card" onclick="App.demoLogin('${d[2]}','${d[3]}')">
        <span style="font-size:1.5rem">${d[4]}</span><b>${d[1]}</b>
        <code>${d[2]}</code><br><code>pass: ${d[3]}</code></button>`).join("")}</div>
    </div></section>`;
}

/* ---------------- portal shell ---------------- */
let portalTab = "";
const PORTAL_TABS = {
  student: [["dashboard","🏠 Dashboard"],["routine","🗓 Routine"],["attendance","✅ Attendance"],
    ["results","📊 Results"],["fees","💳 Fees"],["homework","📝 Homework"],
    ["library","📚 Library"],["leave","🌴 Leave"],["idcard","🪪 ID Card"],["profile","👤 Profile"]],
  teacher: [["dashboard","🏠 Dashboard"],["attendance","✅ Attendance"],["marks","📊 Marks"],
    ["assignments","📝 Assignments"],["materials","📁 Materials"],["schedule","🗓 Schedule"],
    ["leave","🌴 Leave"],["profile","👤 Profile"]],
  guardian: [["dashboard","🏠 Dashboard"],["attendance","✅ Attendance"],["results","📊 Results"],
    ["fees","💳 Fees"],["notices","📢 Notices"]],
  admin: [["dashboard","📈 Analytics"],["admissions","🎓 Admissions"],["people","👥 Students & Teachers"],
    ["academic","🏫 Classes & Subjects"],["fees","💳 Finance"],["cms","🖼 CMS"],
    ["approvals","✔ Approvals"],["messages","✉️ Messages"],["audit","🛡 Audit & Backup"]]
};
function viewPortal() {
  const u = currentUser();
  if (!u) { location.hash = "#/login"; return ""; }
  const tabs = PORTAL_TABS[u.role];
  if (!tabs.some(t => t[0] === portalTab)) portalTab = tabs[0][0];
  const roleLabel = { admin: "Super Admin", teacher: "Teacher Portal",
    student: "Student Portal", guardian: "Guardian Portal" }[u.role];
  let body = "";
  if (u.role === "student") body = studentTab(u);
  else if (u.role === "teacher") body = teacherTab(u);
  else if (u.role === "guardian") body = guardianTab(u);
  else body = adminTab(u);
  return `<section style="margin-top:8px">
    <div class="portal-head glass">
      <span class="avatar avatar-lg">${initials(u.name)}</span>
      <div style="flex:1;min-width:180px"><span class="kicker">${roleLabel}</span>
        <h2 style="margin:0">${esc(u.name)}</h2>
        <span class="muted small">${esc(u.email)} · ${cloudOk ? "☁ Cloud connected" : "📱 This device (demo)"}</span></div>
      <button class="btn btn-sm" onclick="App.logout()">Logout</button>
    </div>
    <div class="tabs">${tabs.map(t =>
      `<button class="chip ${portalTab === t[0] ? "active" : ""}" onclick="App.tab('${t[0]}')">${t[1]}</button>`).join("")}</div>
    ${body}</section>`;
}
function donut(pct, label) {
  const r = 52, c = 2 * Math.PI * r, filled = c * pct / 100;
  return `<div class="donut-wrap"><svg width="130" height="130" viewBox="0 0 130 130">
    <circle cx="65" cy="65" r="${r}" fill="none" stroke="var(--chip)" stroke-width="15"/>
    <circle cx="65" cy="65" r="${r}" fill="none" stroke="url(#dg)" stroke-width="15" stroke-linecap="round"
      stroke-dasharray="${filled} ${c}" transform="rotate(-90 65 65)"/>
    <defs><linearGradient id="dg"><stop offset="0" stop-color="#0EA5E9"/><stop offset="1" stop-color="#10B981"/></linearGradient></defs>
    <text x="65" y="72" text-anchor="middle" font-size="26" font-weight="700" fill="var(--text)" font-family="Space Grotesk">${pct}%</text></svg>
    <div><b>${label}</b></div></div>`;
}
function routineTable(classId) {
  const days = ["শনিবার","রবিবার","সোমবার","মঙ্গলবার","বুধবার","বৃহস্পতিবার"];
  const times = ["০৯:০০","১০:০০","১১:০০","১২:০০"];
  return `<div class="card table-wrap"><table><tr><th>দিন</th>${times.map(t => `<th>${t}</th>`).join("")}</tr>
    ${days.map(day => `<tr><td><b>${day}</b></td>${times.map(time => {
      const r = S.routine.find(x => x.classId === classId && x.day === day && x.time === time);
      return `<td>${r ? esc(subjectName(r.subjectId)) + '<br><small class="muted">' + esc(teacherName(r.teacherId)) + "</small>" : "—"}</td>`;
    }).join("")}</tr>`).join("")}</table></div>`;
}
function resultsBlock(studentId) {
  return S.exams.map(ex => {
    const rows = S.results.filter(r => r.studentId === studentId && r.examId === ex.id);
    if (!rows.length) return "";
    const gpa = gpaOf(studentId, ex.id);
    const prev = S.exams[S.exams.indexOf(ex) - 1];
    const prevGpa = prev ? gpaOf(studentId, prev.id) : null;
    const diff = prevGpa !== null && gpa !== null ? Math.round((gpa - prevGpa) * 100) / 100 : null;
    return `<div class="card mb"><div class="spread"><h3>${esc(ex.name)}</h3>
      <span class="row"><span class="badge badge-info">GPA ${gpa !== null ? gpa.toFixed(2) : "—"}</span>
      ${diff !== null ? `<span class="badge ${diff >= 0 ? "badge-paid" : "badge-due"}">${diff >= 0 ? "▲ +" : "▼ "}${diff.toFixed(2)} আগের তুলনায়</span>` : ""}
      <button class="btn btn-sm" onclick="App.printMarksheet('${studentId}','${ex.id}')">⬇ Marksheet</button></span></div>
      <div class="table-wrap mt"><table><tr><th>বিষয়</th><th>নম্বর</th><th>Grade</th><th>Point</th></tr>
      ${rows.map(r => `<tr><td>${esc(subjectName(r.subjectId))}</td><td><b>${r.marks}</b></td>
        <td><span class="badge ${r.gpa >= 4 ? "badge-paid" : r.gpa >= 2 ? "badge-late" : "badge-due"}">${r.grade}</span></td>
        <td>${r.gpa.toFixed(1)}</td></tr>`).join("")}</table></div></div>`;
  }).join("") || '<div class="card empty"><span class="e-ic">📊</span>এখনো কোনো রেজাল্ট প্রকাশিত হয়নি।</div>';
}
function gpaChart(studentId) {
  const pts = S.exams.map(ex => ({ name: ex.name, g: gpaOf(studentId, ex.id) })).filter(p => p.g !== null);
  if (pts.length < 2) return "";
  const w = 520, h = 170, pad = 34;
  const xy = pts.map((p, i) => [pad + i * (w - pad * 2) / (pts.length - 1), h - pad - (p.g / 5) * (h - pad * 2)]);
  return `<div class="card mb"><h3>GPA Analysis</h3>
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto">
      ${[0,1,2,3,4,5].map(v => { const y = h - pad - v / 5 * (h - pad * 2);
        return `<line x1="${pad}" y1="${y}" x2="${w - pad}" y2="${y}" stroke="var(--border)"/>
          <text x="6" y="${y + 4}" font-size="11" fill="var(--muted)">${v}.0</text>`; }).join("")}
      <polyline points="${xy.map(p => p.join(",")).join(" ")}" fill="none" stroke="#6366F1" stroke-width="3" stroke-linecap="round"/>
      ${xy.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#0EA5E9"/>
        <text x="${p[0]}" y="${p[1] - 13}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">${pts[i].g.toFixed(2)}</text>
        <text x="${p[0]}" y="${h - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(pts[i].name)}</text>`).join("")}
    </svg></div>`;
}
function feesBlock(studentId, canPay) {
  const rows = [...S.feeInvoices.filter(i => i.studentId === studentId)]
    .sort((a, b) => (b.year - a.year) || (b.month - a.month));
  if (!rows.length) return '<div class="card empty"><span class="e-ic">💳</span>কোনো ফি ইনভয়েস নেই।</div>';
  return `<div class="card table-wrap"><table><tr><th>মাস</th><th>পরিমাণ</th><th>শেষ তারিখ</th><th>অবস্থা</th><th></th></tr>
    ${rows.map(i => `<tr><td><b>${MONTHS[i.month - 1]} ${i.year}</b></td><td>${money(i.amount)}</td>
      <td>${fmtDate(i.dueDate)}</td>
      <td><span class="badge ${i.status === "Paid" ? "badge-paid" : "badge-due"}">${i.status === "Paid" ? "✓ Paid" : "Due"}</span>
      ${i.trxId ? '<br><small class="muted en">' + esc(i.method) + " · " + esc(i.trxId) + "</small>" : ""}</td>
      <td style="white-space:nowrap">${i.status === "Due" && canPay
        ? `<button class="btn btn-primary btn-sm" onclick="App.payFee('${i.id}')">Pay Now</button>`
        : i.status === "Paid" ? `<button class="btn btn-sm" onclick="App.printReceipt('${i.id}')">⬇ Receipt</button>` : ""}</td></tr>`).join("")}
    </table></div>
    <p class="tiny muted mt">ℹ️ Demo version-এ payment simulated — আসল টাকা কাটে না।</p>`;
}
function attendanceBlock(studentId) {
  const st = attendanceStats(studentId);
  const rows = [...S.attendance.filter(a => a.studentId === studentId)]
    .sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 14);
  return `<div class="grid grid-2">
    <div class="card">${donut(st.pct, "উপস্থিতির হার")}
      <div class="row mt"><span class="badge badge-present">Present ${st.present - st.late}</span>
      <span class="badge badge-late">Late ${st.late}</span><span class="badge badge-absent">Absent ${st.absent}</span></div></div>
    <div class="card"><h3>সাম্প্রতিক উপস্থিতি</h3><div class="list">
      ${rows.map(a => `<div class="spread small"><span>${fmtDate(a.date)}</span>
        <span class="badge ${a.status === "Present" ? "badge-present" : a.status === "Late" ? "badge-late" : "badge-absent"}">${a.status}</span></div>`).join("")}
    </div></div></div>`;
}

/* ---------------- student portal ---------------- */
function studentTab(u) {
  const me = studentById(u.studentId) || S.students[0];
  if (portalTab === "dashboard") {
    const att = attendanceStats(me.id);
    const due = dueInvoices(me.id);
    const todayName = ["রবিবার","সোমবার","মঙ্গলবার","বুধবার","বৃহস্পতিবার","শুক্রবার","শনিবার"][new Date().getDay()];
    const todays = S.routine.filter(r => r.classId === me.classId && r.day === todayName);
    const notices = [...S.notices].sort((a, b) => a.publishedAt < b.publishedAt ? 1 : -1).slice(0, 3);
    return `<div class="stat-grid mb">
      <div class="card stat-card"><span class="muted small">শ্রেণি</span><div class="stat" style="font-size:1.35rem">${esc(className(me.classId))}</div><span class="small muted">Roll ${me.roll} · ${esc(me.regNo)}</span></div>
      <div class="card stat-card"><span class="muted small">উপস্থিতি</span><div class="stat grad-text">${att.pct}%</div><span class="small muted">${att.present}/${att.total} দিন</span></div>
      <div class="card stat-card"><span class="muted small">সর্বশেষ GPA</span><div class="stat grad-text">${(gpaOf(me.id, "ex2") || 0).toFixed(2)}</div><span class="small muted">Annual 2026</span></div>
      <div class="card stat-card"><span class="muted small">বকেয়া ফি</span><div class="stat" style="color:${due.length ? "var(--rose)" : "var(--emerald)"}">${money(due.reduce((a, i) => a + i.amount, 0))}</div>
        ${due.length ? '<button class="btn btn-primary btn-sm" onclick="App.tab(\'fees\')">এখনই পরিশোধ করুন</button>' : '<span class="small muted">সব পরিশোধিত ✓</span>'}</div>
    </div>
    ${due.length ? `<div class="sim-note mb">⚠️ আপনার <b>${due.length} মাসের</b> ফি বকেয়া আছে (${money(due.reduce((a,i)=>a+i.amount,0))})। Fees ট্যাব থেকে পরিশোধ করুন।</div>` : ""}
    <div class="grid grid-2">
      <div class="card"><h3>আজকের ক্লাস (${todayName})</h3>
        ${todays.length ? todays.map(r => `<div class="spread small mb"><span><b>${esc(r.time)}</b> · ${esc(subjectName(r.subjectId))}</span>
          <span class="muted">${esc(teacherName(r.teacherId))} · Room ${esc(r.room)}</span></div>`).join("")
          : '<p class="muted">আজ ছুটির দিন 🎉</p>'}</div>
      <div class="card"><h3>সাম্প্রতিক নোটিস</h3><div class="list">
        ${notices.map(n => `<div class="spread small"><span><b>${esc(n.title)}</b><br><span class="muted">${fmtDate(n.publishedAt)}</span></span>
          <button class="btn btn-sm" onclick="App.readNotice('${n.id}')">পড়ুন</button></div>`).join("")}</div></div>
    </div>`;
  }
  if (portalTab === "routine") return `<h3 class="mb">সাপ্তাহিক ক্লাস রুটিন — ${esc(className(me.classId))}</h3>` + routineTable(me.classId);
  if (portalTab === "attendance") return attendanceBlock(me.id);
  if (portalTab === "results") return gpaChart(me.id) + resultsBlock(me.id);
  if (portalTab === "fees") return `<h3 class="mb">মাসিক ফি</h3>` + feesBlock(me.id, true);
  if (portalTab === "homework") {
    const list = S.assignments.filter(a => a.classId === me.classId);
    const mats = S.materials.filter(m => m.classId === me.classId);
    return `<div class="grid grid-2"><div>
      <h3 class="mb">Homework / Assignment</h3>
      ${list.length ? list.map(a => {
        const sub = S.submissions.find(s => s.assignmentId === a.id && s.studentId === me.id);
        return `<div class="card mb"><div class="spread"><b>${esc(a.title)}</b>
          <span class="badge ${sub ? "badge-paid" : "badge-late"}">${sub ? "✓ Submitted" : "Due " + fmtDate(a.dueDate)}</span></div>
          <p class="muted small">${esc(subjectName(a.subjectId))} · ${esc(teacherName(a.teacherId))}<br>${esc(a.details)}</p>
          ${sub ? `<p class="small">আপনার জমা: ${esc(sub.text)}${sub.feedback ? '<br><b>Teacher feedback:</b> ' + esc(sub.feedback) + (sub.marks !== "" && sub.marks != null ? " (" + sub.marks + "/10)" : "") : ""}</p>`
            : `<form onsubmit="return App.submitHomework(event,'${a.id}')">
                <textarea class="input mb" id="hw-${a.id}" required placeholder="আপনার উত্তর / কাজের বিবরণ লিখুন…"></textarea>
                <button class="btn btn-primary btn-sm">জমা দিন</button></form>`}
        </div>`; }).join("") : '<div class="card empty">কোনো homework নেই।</div>'}
      </div><div><h3 class="mb">Study Materials</h3>
      <div class="list">${mats.map(m => `<div class="list-item"><span style="font-size:1.6rem">📁</span>
        <div style="flex:1"><b>${esc(m.title)}</b><br><small class="muted">${esc(subjectName(m.subjectId))} · ${esc(teacherName(m.teacherId))}</small></div>
        <button class="btn btn-sm" onclick="App.downloadMaterial('${m.id}')">⬇</button></div>`).join("") || '<div class="card empty">কোনো material নেই।</div>'}</div>
      </div></div>`;
  }
  if (portalTab === "library") {
    const rows = S.library.filter(l => l.studentId === me.id);
    return `<h3 class="mb">লাইব্রেরি বই</h3><div class="card table-wrap"><table>
      <tr><th>বই</th><th>নেওয়ার তারিখ</th><th>ফেরতের তারিখ</th><th>অবস্থা</th></tr>
      ${rows.map(l => `<tr><td><b>${esc(l.book)}</b></td><td>${fmtDate(l.issuedAt)}</td><td>${fmtDate(l.dueDate)}</td>
        <td><span class="badge ${l.status === "Returned" ? "badge-paid" : l.dueDate < today() ? "badge-due" : "badge-info"}">${l.status}${l.status !== "Returned" && l.dueDate < today() ? " · Overdue" : ""}</span></td></tr>`).join("")}
      </table></div>`;
  }
  if (portalTab === "leave") return leaveBlock(u);
  if (portalTab === "idcard") return idCardBlock(me);
  if (portalTab === "profile") return `<div class="grid grid-2">
    <form class="card" onsubmit="return App.saveStudentProfile(event)">
      <h3>প্রোফাইল সম্পাদনা</h3>
      <div class="form-grid">
        <div class="field"><label>নাম</label><input class="input" value="${esc(me.name)}" disabled></div>
        <div class="field"><label>মোবাইল</label><input class="input" id="pfPhone" value="${esc(me.phone)}"></div>
        <div class="field" style="grid-column:1/-1"><label>বর্তমান ঠিকানা</label>
          <textarea class="input" id="pfAddress">${esc(me.address)}</textarea></div>
        <div class="field"><label>ছবি আপলোড</label><input class="input" type="file" accept="image/*" onchange="App.profilePhoto(this)"></div>
        <div class="field"><label>নতুন পাসওয়ার্ড</label><input class="input" id="pfPass" type="password" placeholder="খালি রাখলে আগেরটাই থাকবে"></div>
      </div>
      <button class="btn btn-primary mt">সেভ করুন ✓</button>
    </form>
    <form class="card" onsubmit="return App.profileChangeRequest(event)">
      <h3>সংবেদনশীল তথ্য বদলের আবেদন</h3>
      <p class="muted small">Roll, শ্রেণি বা জন্মতারিখ বদলাতে Admin-এর অনুমোদন লাগে। আবেদন পাঠান, Admin যাচাই করে অনুমোদন দেবেন।</p>
      <div class="field mb"><label>কী বদলাতে চান?</label><select class="input" id="pcField">
        <option>জন্মতারিখ</option><option>শ্রেণি</option><option>Roll</option><option>নামের বানান</option></select></div>
      <div class="field mb"><label>সঠিক তথ্য ও কারণ</label>
        <textarea class="input" id="pcDetail" required placeholder="যেমন: জন্মতারিখ হবে ১৫/০৩/২০১৩, জন্মনিবন্ধন অনুযায়ী"></textarea></div>
      <button class="btn">আবেদন পাঠান</button>
      <div class="list mt">${S.profileRequests.filter(r => r.studentId === me.id).map(r =>
        `<div class="spread small"><span>${esc(r.field)} — ${esc(r.detail)}</span>
         <span class="badge ${r.status === "Approved" ? "badge-approved" : r.status === "Rejected" ? "badge-rejected" : "badge-pending"}">${r.status}</span></div>`).join("")}</div>
    </form></div>`;
  return "";
}
function idCardBlock(me) {
  return `<div style="text-align:center"><h3>Digital ID Card</h3>
    <p class="muted small">কার্ডে ক্লিক/ট্যাপ করলে উল্টে QR ও জরুরি তথ্য দেখা যাবে।</p>
    <div class="id-scene mt"><div class="id-card" id="idCard" onclick="this.classList.toggle('flipped')">
      <div class="id-face id-front">
        <div class="spread"><b class="en">${esc(S.settings.schoolName)}</b><span class="badge badge-info">STUDENT</span></div>
        <div class="row mt" style="align-items:flex-start">
          ${me.photo ? `<img src="${me.photo}" alt="" style="width:76px;height:88px;object-fit:cover;border-radius:14px;border:2px solid #7DD3FC">`
            : `<span class="avatar avatar-lg" style="background:rgba(255,255,255,.16);border:2px solid #7DD3FC">${initials(me.name)}</span>`}
          <div style="text-align:left"><b style="font-size:1.15rem">${esc(me.name)}</b><br>
          <span class="small" style="opacity:.88">${esc(className(me.classId))} · Roll ${me.roll}<br>
          ID: ${esc(me.regNo)}<br>Blood: ${esc(me.bloodGroup)}</span></div>
        </div>
        <div class="spread small" style="position:absolute;left:20px;right:20px;bottom:14px;opacity:.85">
          <span>Session 2026</span><span>↻ Tap to flip</span></div>
      </div>
      <div class="id-face id-back">
        <div class="row" style="align-items:flex-start">
          <div class="qr-box">${qrSvg(me.regNo + me.name)}</div>
          <div style="text-align:left" class="small">
            <b>জরুরি যোগাযোগ</b><br>${esc(me.guardianName)}<br><span class="en">${esc(me.guardianPhone)}</span><br><br>
            <b>ঠিকানা</b><br>${esc(me.address)}<br><br>
            <span style="opacity:.85">কার্ডটি পেলে অফিসে জমা দিন:<br><span class="en">${esc(S.settings.phone)}</span></span>
          </div>
        </div>
      </div>
    </div></div>
    <button class="btn mt" onclick="App.printIdCard()">🖨 ID Card প্রিন্ট</button></div>`;
}
function leaveBlock(u) {
  const mine = S.leaves.filter(l => l.userId === u.id);
  return `<div class="grid grid-2">
    <form class="card" onsubmit="return App.applyLeave(event)"><h3>ছুটির আবেদন</h3>
      <div class="form-grid">
        <div class="field"><label>শুরুর তারিখ *</label><input class="input" id="lvFrom" type="date" required></div>
        <div class="field"><label>শেষ তারিখ *</label><input class="input" id="lvTo" type="date" required></div>
        <div class="field" style="grid-column:1/-1"><label>কারণ *</label>
          <textarea class="input" id="lvReason" required placeholder="ছুটির কারণ লিখুন…"></textarea></div>
      </div><button class="btn btn-primary mt">আবেদন পাঠান</button></form>
    <div class="card"><h3>আমার আবেদনসমূহ</h3><div class="list">
      ${mine.length ? mine.map(l => `<div class="spread small"><span><b>${fmtDate(l.from)} → ${fmtDate(l.to)}</b><br>
        <span class="muted">${esc(l.reason)}</span></span>
        <span class="badge ${l.status === "Approved" ? "badge-approved" : l.status === "Rejected" ? "badge-rejected" : "badge-pending"}">${l.status}</span></div>`).join("")
        : '<p class="muted">এখনো কোনো আবেদন নেই।</p>'}</div></div></div>`;
}

/* ---------------- teacher portal ---------------- */
let attDraft = { classId: "c8a", date: "", marks: {} };
let marksDraft = { classId: "c8a", examId: "ex2", subjectId: "sub3" };
function teacherTab(u) {
  const me = S.teachers.find(t => t.id === u.teacherId) || S.teachers[0];
  if (portalTab === "dashboard") {
    const myClasses = S.classes.filter(c => c.classTeacher === me.id);
    const pendingSubs = S.submissions.filter(s => !s.feedback).length;
    const todayRows = S.attendance.filter(a => a.date === today());
    return `<div class="stat-grid mb">
      <div class="card stat-card"><span class="muted small">আমার শ্রেণি</span><div class="stat">${myClasses.length}</div>
        <span class="small muted">${myClasses.map(c => esc(className(c.id))).join(", ") || "—"}</span></div>
      <div class="card stat-card"><span class="muted small">আজকের উপস্থিতি নেওয়া</span><div class="stat grad-text">${todayRows.length}</div>
        <span class="small muted">শিক্ষার্থী</span></div>
      <div class="card stat-card"><span class="muted small">Feedback বাকি submission</span><div class="stat">${pendingSubs}</div></div>
      <div class="card stat-card"><span class="muted small">বিভাগ</span><div class="stat" style="font-size:1.3rem">${esc(me.department)}</div>
        <span class="small muted">${esc(me.designation)} · ${esc(me.employeeId)}</span></div>
    </div>
    <div class="grid grid-2">
      <div class="card"><h3>দ্রুত কাজ</h3><div class="row">
        <button class="btn btn-primary btn-sm" onclick="App.tab('attendance')">✅ আজকের উপস্থিতি নিন</button>
        <button class="btn btn-sm" onclick="App.tab('marks')">📊 নম্বর এন্ট্রি</button>
        <button class="btn btn-sm" onclick="App.tab('assignments')">📝 Assignment দিন</button></div></div>
      <div class="card"><h3>সাম্প্রতিক নোটিস</h3><div class="list">
        ${[...S.notices].sort((a,b)=>a.publishedAt<b.publishedAt?1:-1).slice(0,3).map(n =>
          `<div class="spread small"><b>${esc(n.title)}</b><span class="muted">${fmtDate(n.publishedAt)}</span></div>`).join("")}</div></div>
    </div>`;
  }
  if (portalTab === "attendance") {
    if (!attDraft.date) attDraft.date = today();
    const students = S.students.filter(s => s.classId === attDraft.classId);
    students.forEach(s => {
      if (!(s.id in attDraft.marks)) {
        const existing = S.attendance.find(a => a.studentId === s.id && a.date === attDraft.date);
        attDraft.marks[s.id] = existing ? existing.status : "Present";
      }
    });
    const counts = { Present: 0, Absent: 0, Late: 0 };
    students.forEach(s => counts[attDraft.marks[s.id]]++);
    return `<div class="card mb"><div class="spread"><h3 style="margin:0">ডিজিটাল অ্যাটেনডেন্স</h3>
      <span class="row"><span class="badge badge-present">Present ${counts.Present}</span>
      <span class="badge badge-late">Late ${counts.Late}</span>
      <span class="badge badge-absent">Absent ${counts.Absent}</span></span></div>
      <div class="form-grid mt">
        <div class="field"><label>শ্রেণি</label><select class="input" onchange="App.attClass(this.value)">
          ${S.classes.map(c => `<option value="${c.id}" ${attDraft.classId === c.id ? "selected" : ""}>${esc(className(c.id))}</option>`).join("")}</select></div>
        <div class="field"><label>তারিখ</label><input class="input" type="date" value="${attDraft.date}" onchange="App.attDate(this.value)"></div>
      </div>
      <p class="tiny muted">Save করলে Student ও Guardian view-তে সঙ্গে সঙ্গে দেখা যাবে। Absent শিক্ষার্থীর অভিভাবকের জন্য notification record তৈরি হবে (demo — আসল SMS পরে যুক্ত হবে)।</p>
    </div>
    <div class="list">${students.map(s => `<div class="list-item">
      <span class="avatar">${initials(s.name)}</span>
      <div style="flex:1;min-width:120px"><b>${esc(s.name)}</b><br><small class="muted">Roll ${s.roll}</small></div>
      <span class="seg">${["Present","Late","Absent"].map(st =>
        `<button class="${attDraft.marks[s.id] === st ? "on-" + st[0].toLowerCase() : ""}"
          onclick="App.attMark('${s.id}','${st}')">${st}</button>`).join("")}</span>
    </div>`).join("") || '<div class="card empty">এই শ্রেণিতে শিক্ষার্থী নেই।</div>'}</div>
    <button class="btn btn-primary mt" style="width:100%" onclick="App.saveAttendance()">উপস্থিতি সেভ করুন ✓</button>`;
  }
  if (portalTab === "marks") {
    const students = S.students.filter(s => s.classId === marksDraft.classId);
    return `<div class="card mb"><h3>মার্কস এন্ট্রি ও রেজাল্ট প্রসেসিং</h3>
      <div class="form-grid">
        <div class="field"><label>শ্রেণি</label><select class="input" onchange="App.marksSel('classId',this.value)">
          ${S.classes.map(c => `<option value="${c.id}" ${marksDraft.classId === c.id ? "selected" : ""}>${esc(className(c.id))}</option>`).join("")}</select></div>
        <div class="field"><label>পরীক্ষা</label><select class="input" onchange="App.marksSel('examId',this.value)">
          ${S.exams.map(e => `<option value="${e.id}" ${marksDraft.examId === e.id ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select></div>
        <div class="field"><label>বিষয়</label><select class="input" onchange="App.marksSel('subjectId',this.value)">
          ${S.subjects.map(s => `<option value="${s.id}" ${marksDraft.subjectId === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div>
        <div class="field"><label>CSV Import (roll,marks)</label>
          <input class="input" type="file" accept=".csv,text/csv" onchange="App.importMarksCsv(this)"></div>
      </div>
      <p class="tiny muted">নম্বর দিলেই Grade ও GPA point automatic হিসাব হবে। CSV ফরম্যাট: প্রতি লাইনে <code>roll,marks</code></p></div>
    <form onsubmit="return App.saveMarks(event)"><div class="card table-wrap"><table>
      <tr><th>Roll</th><th>শিক্ষার্থী</th><th>নম্বর (০–১০০)</th><th>Grade</th></tr>
      ${students.map(s => {
        const r = S.results.find(x => x.studentId === s.id && x.examId === marksDraft.examId && x.subjectId === marksDraft.subjectId);
        return `<tr><td>${s.roll}</td><td><b>${esc(s.name)}</b></td>
          <td><input class="input" style="max-width:110px" type="number" min="0" max="100" id="mk-${s.id}"
            value="${r ? r.marks : ""}" oninput="App.marksGrade(this,'gr-${s.id}')"></td>
          <td><span class="badge badge-info" id="gr-${s.id}">${r ? r.grade + " · " + r.gpa.toFixed(1) : "—"}</span></td></tr>`;
      }).join("")}</table></div>
      <button class="btn btn-primary mt" style="width:100%">নম্বর সেভ করুন ✓</button></form>`;
  }
  if (portalTab === "assignments") {
    const mine = S.assignments;
    return `<div class="grid grid-2"><div>
      <form class="card mb" onsubmit="return App.createAssignment(event)"><h3>নতুন Assignment</h3>
        <div class="form-grid">
          <div class="field"><label>শ্রেণি</label><select class="input" id="asClass">
            ${S.classes.map(c => `<option value="${c.id}">${esc(className(c.id))}</option>`).join("")}</select></div>
          <div class="field"><label>বিষয়</label><select class="input" id="asSubject">
            ${S.subjects.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></div>
          <div class="field" style="grid-column:1/-1"><label>শিরোনাম *</label><input class="input" id="asTitle" required></div>
          <div class="field" style="grid-column:1/-1"><label>বিস্তারিত</label><textarea class="input" id="asDetails"></textarea></div>
          <div class="field"><label>জমার শেষ তারিখ</label><input class="input" id="asDue" type="date" value="${daysAgo(-7)}"></div>
        </div><button class="btn btn-primary mt">Assignment প্রকাশ করুন</button></form>
      <h3 class="mb">সব Assignment</h3>
      ${mine.map(a => `<div class="card mb"><div class="spread"><b>${esc(a.title)}</b>
        <span class="badge badge-info">${esc(className(a.classId))}</span></div>
        <p class="muted small">${esc(subjectName(a.subjectId))} · Due ${fmtDate(a.dueDate)}<br>${esc(a.details)}</p></div>`).join("")}
      </div><div><h3 class="mb">শিক্ষার্থীদের Submission</h3>
      ${S.submissions.length ? S.submissions.map(s => {
        const a = S.assignments.find(x => x.id === s.assignmentId);
        const st = studentById(s.studentId);
        return `<div class="card mb"><b>${st ? esc(st.name) : "—"}</b>
          <span class="muted small"> · ${a ? esc(a.title) : ""} · ${fmtDate(s.submittedAt)}</span>
          <p class="small">${esc(s.text)}</p>
          ${s.feedback ? `<p class="small"><b>Feedback:</b> ${esc(s.feedback)} ${s.marks != null && s.marks !== "" ? "(" + s.marks + "/10)" : ""}</p>`
            : `<form onsubmit="return App.giveFeedback(event,'${s.id}')">
                <div class="row"><input class="input" id="fb-${s.id}" style="flex:1;min-width:160px" placeholder="Feedback লিখুন…" required>
                <input class="input" id="fm-${s.id}" type="number" min="0" max="10" style="max-width:90px" placeholder="/10">
                <button class="btn btn-primary btn-sm">দিন</button></div></form>`}
        </div>`; }).join("") : '<div class="card empty">কোনো submission নেই।</div>'}
      </div></div>`;
  }
  if (portalTab === "materials") {
    return `<div class="grid grid-2">
      <form class="card" onsubmit="return App.addMaterial(event)"><h3>Study Material যোগ করুন</h3>
        <div class="form-grid">
          <div class="field"><label>শ্রেণি</label><select class="input" id="mtClass">
            ${S.classes.map(c => `<option value="${c.id}">${esc(className(c.id))}</option>`).join("")}</select></div>
          <div class="field"><label>বিষয়</label><select class="input" id="mtSubject">
            ${S.subjects.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></div>
          <div class="field" style="grid-column:1/-1"><label>শিরোনাম *</label><input class="input" id="mtTitle" required placeholder="যেমন: অধ্যায় ৫ — নোট (PDF)"></div>
          <div class="field" style="grid-column:1/-1"><label>Link (Drive / PDF URL)</label><input class="input" id="mtLink" placeholder="https://…"></div>
        </div><button class="btn btn-primary mt">যোগ করুন</button>
        <p class="tiny muted">আসল file storage (Cloudinary/S3) production ধাপে যুক্ত হবে; এখন link-ভিত্তিক।</p></form>
      <div><h3 class="mb">প্রকাশিত Materials</h3><div class="list">
        ${S.materials.map(m => `<div class="list-item"><span style="font-size:1.5rem">📁</span>
          <div style="flex:1"><b>${esc(m.title)}</b><br><small class="muted">${esc(className(m.classId))} · ${esc(subjectName(m.subjectId))} · ${esc(teacherName(m.teacherId))}</small></div></div>`).join("")}
      </div></div></div>`;
  }
  if (portalTab === "schedule") {
    const days = ["শনিবার","রবিবার","সোমবার","মঙ্গলবার","বুধবার","বৃহস্পতিবার"];
    return `<h3 class="mb">আমার ক্লাস Schedule</h3><div class="card table-wrap"><table>
      <tr><th>দিন</th><th>ক্লাসসমূহ</th></tr>
      ${days.map(day => {
        const rows = S.routine.filter(r => r.teacherId === me.id && r.day === day);
        return `<tr><td><b>${day}</b></td><td>${rows.length
          ? rows.map(r => esc(r.time) + " " + esc(subjectName(r.subjectId)) + " (" + esc(className(r.classId)) + ")").join(" · ")
          : '<span class="muted">ক্লাস নেই</span>'}</td></tr>`;
      }).join("")}</table></div>`;
  }
  if (portalTab === "leave") return leaveBlock(u);
  if (portalTab === "profile") return `<form class="card" style="max-width:640px" onsubmit="return App.saveTeacherProfile(event)">
    <h3>শিক্ষক প্রোফাইল</h3><div class="form-grid">
      <div class="field"><label>নাম</label><input class="input" value="${esc(me.name)}" disabled></div>
      <div class="field"><label>Employee ID</label><input class="input" value="${esc(me.employeeId)}" disabled></div>
      <div class="field"><label>বিভাগ</label><input class="input" value="${esc(me.department)}" disabled></div>
      <div class="field"><label>মোবাইল</label><input class="input" id="tpPhone" value="${esc(me.phone)}"></div>
      <div class="field"><label>নতুন পাসওয়ার্ড</label><input class="input" id="tpPass" type="password" placeholder="খালি রাখলে আগেরটাই থাকবে"></div>
    </div><button class="btn btn-primary mt">সেভ করুন ✓</button></form>`;
  return "";
}

/* ---------------- guardian portal ---------------- */
function guardianTab(u) {
  const child = studentById(u.studentId) || S.students[0];
  if (portalTab === "dashboard") {
    const att = attendanceStats(child.id);
    const due = dueInvoices(child.id);
    const notifs = S.notifications.filter(n => n.studentId === child.id).slice(0, 5);
    return `<div class="card mb"><div class="row"><span class="avatar avatar-lg">${initials(child.name)}</span>
      <div><h3 style="margin:0">${esc(child.name)}</h3>
      <span class="muted small">${esc(className(child.classId))} · Roll ${child.roll} · ${esc(child.regNo)}</span></div></div></div>
    <div class="stat-grid mb">
      <div class="card stat-card"><span class="muted small">উপস্থিতি</span><div class="stat grad-text">${att.pct}%</div>
        <span class="small muted">Absent ${att.absent} দিন</span></div>
      <div class="card stat-card"><span class="muted small">সর্বশেষ GPA</span><div class="stat grad-text">${(gpaOf(child.id, "ex2") || 0).toFixed(2)}</div></div>
      <div class="card stat-card"><span class="muted small">বকেয়া ফি</span>
        <div class="stat" style="color:${due.length ? "var(--rose)" : "var(--emerald)"}">${money(due.reduce((a,i)=>a+i.amount,0))}</div>
        <span class="small muted">${due.length ? due.length + " মাস বাকি" : "সব পরিশোধিত ✓"}</span></div>
    </div>
    <div class="card"><h3>🔔 Notification</h3><div class="list">
      ${notifs.length ? notifs.map(n => `<div class="spread small"><span>${esc(n.text)}</span>
        <span class="muted">${fmtDate(n.at.slice(0,10))}</span></div>`).join("")
        : '<p class="muted small">এখনো কোনো notification নেই। সন্তান অনুপস্থিত হলে এখানে জানানো হবে।</p>'}
    </div></div>`;
  }
  if (portalTab === "attendance") return attendanceBlock(child.id);
  if (portalTab === "results") return gpaChart(child.id) + resultsBlock(child.id);
  if (portalTab === "fees") return `<h3 class="mb">${esc(child.name)}-এর ফি</h3>` + feesBlock(child.id, true);
  if (portalTab === "notices") return '<div class="list">' +
    [...S.notices].sort((a,b)=>a.publishedAt<b.publishedAt?1:-1).map(noticeItem).join("") + "</div>";
  return "";
}

/* ---------------- admin panel ---------------- */
function adminTab(u) {
  const now = new Date();
  if (portalTab === "dashboard") {
    const monthInv = S.feeInvoices.filter(i => i.month === now.getMonth() + 1 && i.year === now.getFullYear());
    const collected = monthInv.filter(i => i.status === "Paid").reduce((a, i) => a + i.amount, 0);
    const dueAmt = monthInv.filter(i => i.status === "Due").reduce((a, i) => a + i.amount, 0);
    const todayRows = S.attendance.filter(a => a.date === today());
    const attBase = todayRows.length ? todayRows : S.attendance.filter(a => a.date === daysAgo(1));
    const attPct = attBase.length ? Math.round(attBase.filter(a => a.status !== "Absent").length / attBase.length * 100) : 0;
    const pendingAdm = S.admissions.filter(a => a.status === "Pending").length;
    const months = [...Array(6)].map((_, k) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - k), 1);
      const inv = S.feeInvoices.filter(i => i.month === d.getMonth() + 1 && i.year === d.getFullYear() && i.status === "Paid");
      return { label: MONTHS[d.getMonth()], total: inv.reduce((a, i) => a + i.amount, 0) };
    });
    const maxM = Math.max(...months.map(m => m.total), 1);
    const classCounts = S.classes.map(c => ({ name: className(c.id),
      n: S.students.filter(s => s.classId === c.id).length }));
    const maxC = Math.max(...classCounts.map(c => c.n), 1);
    return `<div class="stat-grid mb">
      <div class="card stat-card"><span class="muted small">মোট শিক্ষার্থী</span><div class="stat grad-text">${S.students.length * 68}</div><span class="small muted">demo records: ${S.students.length}</span></div>
      <div class="card stat-card"><span class="muted small">শিক্ষক</span><div class="stat">${S.teachers.length}</div></div>
      <div class="card stat-card"><span class="muted small">চলতি মাসে ফি আদায়</span><div class="stat" style="color:var(--emerald)">${money(collected)}</div>
        <span class="small muted">বকেয়া ${money(dueAmt)}</span></div>
      <div class="card stat-card"><span class="muted small">আজকের উপস্থিতি</span><div class="stat grad-text">${attPct}%</div></div>
      <div class="card stat-card"><span class="muted small">ভর্তি আবেদন (Pending)</span><div class="stat" style="color:var(--amber)">${pendingAdm}</div>
        <button class="btn btn-sm" onclick="App.tab('admissions')">দেখুন →</button></div>
    </div>
    <div class="grid grid-2">
      <div class="card"><h3>মাসিক ফি আদায় (শেষ ৬ মাস)</h3>
        ${months.map(m => `<div class="bar-row"><span>${m.label}</span>
          <span class="bar-track"><span class="bar-fill" style="display:block;width:${Math.round(m.total / maxM * 100)}%"></span></span>
          <b>${money(m.total)}</b></div>`).join("")}</div>
      <div class="card"><h3>শ্রেণিভিত্তিক শিক্ষার্থী (demo records)</h3>
        ${classCounts.map(c => `<div class="bar-row"><span>${esc(c.name)}</span>
          <span class="bar-track"><span class="bar-fill" style="display:block;width:${Math.round(c.n / maxC * 100)}%"></span></span>
          <b>${c.n}</b></div>`).join("")}</div>
    </div>`;
  }
  if (portalTab === "admissions") {
    return `<h3 class="mb">ভর্তি আবেদনসমূহ</h3>
    ${S.admissions.length ? S.admissions.map(a => `<div class="card mb">
      <div class="spread"><div><b>${esc(a.applicantName)}</b> <span class="badge badge-info">${esc(a.classApplied)}</span>
        <span class="badge ${a.status === "Approved" ? "badge-approved" : a.status === "Rejected" ? "badge-rejected" : a.status === "Shortlisted" ? "badge-shortlisted" : "badge-pending"}">${a.status}</span><br>
        <small class="muted en">${esc(a.trackingId)}</small>
        <small class="muted"> · অভিভাবক: ${esc(a.guardianName)} (${esc(a.guardianPhone)}) · পূর্ববর্তী: ${esc(a.prevSchool || "—")} ${esc(a.prevResult || "")}
        · Payment: ${esc(a.paymentStatus)} · ${fmtDate(a.submittedAt)}</small></div>
      ${a.status !== "Approved" && a.status !== "Rejected" ? `<span class="row">
        ${a.status === "Pending" ? `<button class="btn btn-sm" onclick="App.admissionStatus('${a.id}','Shortlisted')">Shortlist</button>` : ""}
        <button class="btn btn-emerald btn-sm" onclick="App.approveAdmission('${a.id}')">✓ Approve</button>
        <button class="btn btn-danger btn-sm" onclick="App.admissionStatus('${a.id}','Rejected')">Reject</button></span>` : ""}
      </div>
      ${a.createdLogin ? `<p class="small mt">🎓 তৈরি Student ID: <b class="en">${esc(a.createdLogin)}</b> — অস্থায়ী পাসওয়ার্ড শিক্ষার্থীকে জানিয়ে দিন (Approve-এর সময় দেখানো হয়েছিল)।</p>` : ""}
    </div>`).join("") : '<div class="card empty">কোনো আবেদন নেই।</div>'}`;
  }
  if (portalTab === "people") {
    return `<div class="grid grid-2"><div>
      <form class="card mb" onsubmit="return App.addStudent(event)"><h3>নতুন শিক্ষার্থী যোগ করুন</h3>
        <div class="form-grid">
          <div class="field"><label>নাম *</label><input class="input" id="nsName" required></div>
          <div class="field"><label>শ্রেণি</label><select class="input" id="nsClass">
            ${S.classes.map(c => `<option value="${c.id}">${esc(className(c.id))}</option>`).join("")}</select></div>
          <div class="field"><label>অভিভাবকের নাম</label><input class="input" id="nsGuardian"></div>
          <div class="field"><label>অভিভাবকের মোবাইল</label><input class="input" id="nsGPhone" inputmode="tel"></div>
          <div class="field"><label>Discount %</label><input class="input" id="nsDiscount" type="number" min="0" max="100" value="0"></div>
          <div class="field"><label>Scholarship</label><input class="input" id="nsScholarship" placeholder="যেমন: Merit 50%"></div>
        </div><button class="btn btn-primary mt">শিক্ষার্থী যোগ করুন</button></form>
      <form class="card mb" onsubmit="return App.addTeacher(event)"><h3>নতুন শিক্ষক যোগ করুন</h3>
        <div class="form-grid">
          <div class="field"><label>নাম *</label><input class="input" id="ntName" required></div>
          <div class="field"><label>বিভাগ</label><input class="input" id="ntDept" placeholder="Mathematics"></div>
          <div class="field"><label>পদবি</label><input class="input" id="ntDesig" placeholder="Assistant Teacher"></div>
          <div class="field"><label>মোবাইল</label><input class="input" id="ntPhone" inputmode="tel"></div>
        </div><button class="btn btn-primary mt">শিক্ষক যোগ করুন</button></form>
      <div class="card"><h3>Promotion — পরের শ্রেণিতে তুলুন</h3>
        <form class="row" onsubmit="return App.promoteClass(event)">
          <select class="input" id="prFrom" style="flex:1;min-width:140px">
            ${S.classes.map(c => `<option value="${c.id}">${esc(className(c.id))}</option>`).join("")}</select>
          <span>→</span>
          <select class="input" id="prTo" style="flex:1;min-width:140px">
            ${S.classes.map(c => `<option value="${c.id}">${esc(className(c.id))}</option>`).join("")}</select>
          <button class="btn">Promote</button></form>
        <p class="tiny muted">সতর্কতা: বাছাই করা শ্রেণির সব শিক্ষার্থী পরের শ্রেণিতে চলে যাবে।</p></div>
      </div><div>
      <h3 class="mb">শিক্ষার্থী তালিকা (${S.students.length})</h3>
      <div class="card table-wrap mb"><table><tr><th>নাম</th><th>শ্রেণি</th><th>Roll</th><th>বকেয়া</th></tr>
        ${S.students.map(s => `<tr><td><b>${esc(s.name)}</b>${s.scholarship ? ' <span class="badge badge-late">' + esc(s.scholarship) + "</span>" : ""}
          <br><small class="muted en">${esc(s.regNo)}</small></td><td>${esc(className(s.classId))}</td><td>${s.roll}</td>
          <td>${money(dueInvoices(s.id).reduce((a,i)=>a+i.amount,0))}</td></tr>`).join("")}</table></div>
      <h3 class="mb">শিক্ষক তালিকা (${S.teachers.length})</h3>
      <div class="card table-wrap"><table><tr><th>নাম</th><th>বিভাগ</th><th>পদবি</th></tr>
        ${S.teachers.map(t => `<tr><td><b>${esc(t.name)}</b><br><small class="muted en">${esc(t.employeeId)}</small></td>
          <td>${esc(t.department)}</td><td>${esc(t.designation)}</td></tr>`).join("")}</table></div>
      </div></div>`;
  }
  if (portalTab === "academic") {
    return `<div class="grid grid-2">
      <form class="card" onsubmit="return App.addClass(event)"><h3>নতুন শ্রেণি / Section</h3>
        <div class="form-grid">
          <div class="field"><label>শ্রেণির নাম *</label><input class="input" id="ncName" required placeholder="Class 9"></div>
          <div class="field"><label>Section</label><input class="input" id="ncSection" placeholder="B"></div>
          <div class="field"><label>Room</label><input class="input" id="ncRoom" placeholder="৩০৪"></div>
          <div class="field"><label>Class Teacher</label><select class="input" id="ncTeacher">
            ${S.teachers.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></div>
        </div><button class="btn btn-primary mt">শ্রেণি যোগ করুন</button>
        <div class="list mt">${S.classes.map(c => `<div class="spread small"><b>${esc(className(c.id))}</b>
          <span class="muted">Room ${esc(c.room)} · ${esc(teacherName(c.classTeacher))}</span></div>`).join("")}</div></form>
      <form class="card" onsubmit="return App.addSubject(event)"><h3>নতুন বিষয়</h3>
        <div class="field mb"><label>বিষয়ের নাম *</label><input class="input" id="nsubName" required placeholder="যেমন: উচ্চতর গণিত"></div>
        <button class="btn btn-primary">বিষয় যোগ করুন</button>
        <div class="row mt">${S.subjects.map(s => `<span class="chip">${esc(s.name)}</span>`).join("")}</div></form>
    </div>`;
  }
  if (portalTab === "fees") {
    const monthInv = S.feeInvoices.filter(i => i.month === now.getMonth() + 1 && i.year === now.getFullYear());
    const collected = monthInv.filter(i => i.status === "Paid").reduce((a,i)=>a+i.amount,0);
    const dueAmt = monthInv.filter(i => i.status === "Due").reduce((a,i)=>a+i.amount,0);
    const income = S.expenses.filter(x => x.kind === "income").reduce((a,x)=>a+x.amount,0);
    const expense = S.expenses.filter(x => x.kind === "expense").reduce((a,x)=>a+x.amount,0);
    const allPaid = S.feeInvoices.filter(i => i.status === "Paid").reduce((a,i)=>a+i.amount,0);
    return `<div class="stat-grid mb">
      <div class="card stat-card"><span class="muted small">চলতি মাসে আদায়</span><div class="stat" style="color:var(--emerald)">${money(collected)}</div></div>
      <div class="card stat-card"><span class="muted small">চলতি মাসে বকেয়া</span><div class="stat" style="color:var(--rose)">${money(dueAmt)}</div></div>
      <div class="card stat-card"><span class="muted small">মোট আয় (ফি + অন্যান্য)</span><div class="stat">${money(allPaid + income)}</div></div>
      <div class="card stat-card"><span class="muted small">মোট ব্যয়</span><div class="stat">${money(expense)}</div>
        <span class="small muted">Balance ${money(allPaid + income - expense)}</span></div>
    </div>
    <div class="grid grid-2"><div>
      <form class="card mb" onsubmit="return App.feeSetup(event)"><h3>ফি নির্ধারণ</h3>
        <div class="form-grid">
          <div class="field"><label>স্কুল মাসিক ফি (৳)</label><input class="input" id="fsSchool" type="number" min="0" value="${S.settings.monthlyFee}"></div>
          <div class="field"><label>কলেজ মাসিক ফি (৳)</label><input class="input" id="fsCollege" type="number" min="0" value="${S.settings.collegeFee}"></div>
          <div class="field"><label>ভর্তি ফি (৳)</label><input class="input" id="fsAdmission" type="number" min="0" value="${S.settings.admissionFee}"></div>
        </div><button class="btn btn-primary mt">সেভ করুন</button>
        <button type="button" class="btn mt" onclick="App.generateInvoices()">চলতি মাসের Invoice তৈরি করুন</button></form>
      <form class="card mb" onsubmit="return App.addExpense(event)"><h3>আয় / ব্যয় এন্ট্রি</h3>
        <div class="form-grid">
          <div class="field"><label>ধরন</label><select class="input" id="xpKind"><option value="expense">ব্যয়</option><option value="income">আয়</option></select></div>
          <div class="field"><label>শিরোনাম *</label><input class="input" id="xpTitle" required></div>
          <div class="field"><label>পরিমাণ (৳) *</label><input class="input" id="xpAmount" type="number" min="1" required></div>
        </div><button class="btn btn-primary mt">এন্ট্রি করুন</button>
        <div class="list mt">${S.expenses.slice(0,6).map(x => `<div class="spread small">
          <span>${x.kind === "income" ? "🟢" : "🔴"} ${esc(x.title)} <span class="muted">${fmtDate(x.date)}</span></span>
          <b>${money(x.amount)}</b></div>`).join("")}</div></form>
      </div><div>
      <h3 class="mb">চলতি মাসের Invoice ও Payment Verification</h3>
      <div class="card table-wrap"><table><tr><th>শিক্ষার্থী</th><th>পরিমাণ</th><th>অবস্থা</th><th></th></tr>
        ${monthInv.map(i => { const s = studentById(i.studentId); return `<tr>
          <td><b>${s ? esc(s.name) : "—"}</b><br><small class="muted">${s ? esc(className(s.classId)) : ""}${i.trxId ? " · " + esc(i.method) + " " + esc(i.trxId) : ""}</small></td>
          <td>${money(i.amount)}</td>
          <td><span class="badge ${i.status === "Paid" ? "badge-paid" : "badge-due"}">${i.status}</span></td>
          <td>${i.status === "Due" ? `<button class="btn btn-sm" onclick="App.verifyOfflinePayment('${i.id}')">Cash পেয়েছি ✓</button>` : ""}</td></tr>`; }).join("")}
      </table></div>
      <button class="btn mt" onclick="App.printFinanceReport()">🖨 মাসিক আয়-ব্যয় Report প্রিন্ট</button>
      </div></div>`;
  }
  if (portalTab === "cms") {
    const st = S.settings;
    return `<div class="grid grid-2"><div>
      <form class="card mb" onsubmit="return App.publishNotice(event)"><h3>নতুন নোটিস প্রকাশ করুন</h3>
        <div class="form-grid">
          <div class="field" style="grid-column:1/-1"><label>শিরোনাম *</label><input class="input" id="cnTitle" required></div>
          <div class="field"><label>ক্যাটাগরি</label><select class="input" id="cnCat">
            <option>পরীক্ষা</option><option>ছুটি</option><option>ভর্তি</option><option>ইভেন্ট</option></select></div>
          <div class="field"><label>Pin করুন</label><select class="input" id="cnPin"><option value="">না</option><option value="1">হ্যাঁ 📌</option></select></div>
          <div class="field" style="grid-column:1/-1"><label>বিস্তারিত *</label><textarea class="input" id="cnBody" required></textarea></div>
        </div><button class="btn btn-primary mt">প্রকাশ করুন → Public Board-এ যাবে</button></form>
      <form class="card mb" onsubmit="return App.addEvent(event)"><h3>নতুন ইভেন্ট</h3>
        <div class="form-grid">
          <div class="field"><label>শিরোনাম *</label><input class="input" id="ceTitle" required></div>
          <div class="field"><label>তারিখ *</label><input class="input" id="ceDate" type="date" required></div>
          <div class="field"><label>স্থান</label><input class="input" id="cePlace"></div>
        </div><button class="btn btn-primary mt">ইভেন্ট যোগ করুন</button></form>
      </div><div>
      <form class="card mb" onsubmit="return App.addGallery(event)"><h3>গ্যালারিতে ছবি যোগ করুন</h3>
        <div class="form-grid">
          <div class="field"><label>শিরোনাম *</label><input class="input" id="cgTitle" required></div>
          <div class="field"><label>Album</label><select class="input" id="cgAlbum">
            <option>ইভেন্ট</option><option>অবকাঠামো</option><option>ক্লাব</option></select></div>
          <div class="field" style="grid-column:1/-1"><label>ছবি আপলোড</label>
            <input class="input" type="file" accept="image/*" onchange="App.galleryPhoto(this)"></div>
        </div><button class="btn btn-primary mt">গ্যালারিতে যোগ করুন</button></form>
      <form class="card" onsubmit="return App.saveHomepage(event)"><h3>Homepage ও প্রতিষ্ঠানের তথ্য</h3>
        <div class="form-grid">
          <div class="field"><label>প্রতিষ্ঠানের নাম</label><input class="input" id="hpName" value="${esc(st.schoolName)}"></div>
          <div class="field"><label>হটলাইন</label><input class="input" id="hpPhone" value="${esc(st.phone)}"></div>
          <div class="field" style="grid-column:1/-1"><label>Hero শিরোনাম</label><input class="input" id="hpHero" value="${esc(st.heroTitle)}"></div>
          <div class="field" style="grid-column:1/-1"><label>Hero লেখা</label><textarea class="input" id="hpHeroText">${esc(st.heroText)}</textarea></div>
          <div class="field" style="grid-column:1/-1"><label>Principal-এর বাণী</label><textarea class="input" id="hpPrincipal">${esc(st.principalMessage)}</textarea></div>
        </div><button class="btn btn-primary mt">সেভ করুন ✓</button></form>
      </div></div>`;
  }
  if (portalTab === "approvals") {
    const leaves = S.leaves.filter(l => l.status === "Pending");
    const reqs = S.profileRequests.filter(r => r.status === "Pending");
    return `<div class="grid grid-2">
      <div class="card"><h3>ছুটির আবেদন (${leaves.length})</h3><div class="list">
        ${leaves.length ? leaves.map(l => `<div class="spread small"><span><b>${esc(l.name)}</b> (${esc(l.role)})<br>
          <span class="muted">${fmtDate(l.from)} → ${fmtDate(l.to)} · ${esc(l.reason)}</span></span>
          <span class="row"><button class="btn btn-emerald btn-sm" onclick="App.decideLeave('${l.id}','Approved')">✓</button>
          <button class="btn btn-danger btn-sm" onclick="App.decideLeave('${l.id}','Rejected')">✕</button></span></div>`).join("")
          : '<p class="muted">কোনো pending আবেদন নেই।</p>'}</div></div>
      <div class="card"><h3>প্রোফাইল বদলের আবেদন (${reqs.length})</h3><div class="list">
        ${reqs.length ? reqs.map(r => { const s = studentById(r.studentId); return `<div class="spread small">
          <span><b>${s ? esc(s.name) : "—"}</b> · ${esc(r.field)}<br><span class="muted">${esc(r.detail)}</span></span>
          <span class="row"><button class="btn btn-emerald btn-sm" onclick="App.decideProfileReq('${r.id}','Approved')">✓</button>
          <button class="btn btn-danger btn-sm" onclick="App.decideProfileReq('${r.id}','Rejected')">✕</button></span></div>`; }).join("")
          : '<p class="muted">কোনো pending আবেদন নেই।</p>'}</div></div></div>`;
  }
  if (portalTab === "messages") {
    return `<h3 class="mb">যোগাযোগ বার্তা (${S.messages.length})</h3>
    ${S.messages.length ? S.messages.map(m => `<div class="card mb">
      <div class="spread"><b>${esc(m.name)}</b><span class="muted small">${fmtDate(m.at)} ${m.read ? "· ✓ পড়া হয়েছে" : "· 🆕 নতুন"}</span></div>
      <p class="small muted">${esc(m.email)} · ${esc(m.phone)}</p><p>${esc(m.message)}</p>
      ${m.read ? "" : `<button class="btn btn-sm" onclick="App.markMessageRead('${m.id}')">পড়া হয়েছে ✓</button>`}
    </div>`).join("") : '<div class="card empty">কোনো বার্তা নেই।</div>'}`;
  }
  if (portalTab === "audit") {
    return `<div class="card mb"><h3>🛡 Audit Log</h3><p class="muted small">কে কখন কোন তথ্য বদলেছেন তার সম্পূর্ণ রেকর্ড।</p>
      <div class="table-wrap"><table><tr><th>সময়</th><th>কে</th><th>কী করেছেন</th></tr>
      ${S.audit.slice(0, 60).map(a => `<tr><td class="small">${new Date(a.at).toLocaleString("bn-BD")}</td>
        <td class="small"><b>${esc(a.actor)}</b></td><td class="small">${esc(a.action)}</td></tr>`).join("")}
      </table></div></div>
    <div class="card"><h3>💾 Backup</h3>
      <p class="muted small">সম্পূর্ণ ডাটার JSON backup ডাউনলোড করুন, অথবা আগের backup থেকে restore করুন।</p>
      <div class="row"><button class="btn btn-primary" onclick="App.exportBackup()">⬇ Backup Download</button>
      <label class="btn" for="restoreFile">⬆ Restore</label>
      <input type="file" id="restoreFile" accept="application/json" hidden onchange="App.importBackup(this)"></div>
      <p class="tiny muted mt">⚠️ Restore করলে বর্তমান ডাটা backup-এর ডাটা দিয়ে বদলে যাবে।</p></div>`;
  }
  return "";
}

/* ---------------- actions ---------------- */
const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ""; };
let galleryPhotoData = "";
const App = {
  tab(t) { portalTab = t; render(); window.scrollTo({ top: 0, behavior: "smooth" }); },
  logout() { sessionUserId = ""; localStorage.removeItem("cm_session");
    toast("Logout হয়েছে। আবার দেখা হবে! 👋"); location.hash = "#/home"; render(); },

  /* public */
  readNotice(id) {
    const n = S.notices.find(x => x.id === id); if (!n) return;
    openModal(`<div class="spread"><span class="badge badge-info">${esc(n.category)}</span>
      <button class="icon-btn" onclick="App.closeModal()">✕</button></div>
      <h2 class="mt">${esc(n.title)}</h2>
      <p class="muted small">প্রকাশিত: ${fmtDate(n.publishedAt)} · ${esc(S.settings.schoolName)} School & College</p>
      <p style="white-space:pre-line">${esc(n.body)}</p>
      <div class="row mt"><button class="btn btn-primary btn-sm" onclick="App.printNotice('${n.id}')">🖨 প্রিন্ট / PDF</button>
      <button class="btn btn-sm" onclick="App.closeModal()">বন্ধ করুন</button></div>`);
  },
  closeModal() { closeModal(); },
  printNotice(id) {
    const n = S.notices.find(x => x.id === id);
    printDoc(`<div class="print-head"><h1>${esc(S.settings.schoolName)} School & College</h1>
      <p>${esc(S.settings.address)} · ${esc(S.settings.phone)}</p></div>
      <p><b>নোটিস</b> · ${esc(n.category)} · ${fmtDate(n.publishedAt)}</p>
      <h2>${esc(n.title)}</h2><p style="white-space:pre-line">${esc(n.body)}</p>
      <p style="margin-top:48px">___________________<br>অধ্যক্ষের স্বাক্ষর</p>`);
  },
  acadSearch(q) { acadFilter.q = q; render(true); refocus("শিক্ষক খুঁজুন…"); },
  acadDept(d) { acadFilter.dept = d; render(); },
  noticeSearch(q) { noticeFilter.q = q; render(true); refocus("নোটিস খুঁজুন…"); },
  noticeCat(c) { noticeFilter.cat = c; render(); },
  galleryAlbum(a) { galleryFilter = a; render(); },
  lightbox(id) {
    const g = S.gallery.find(x => x.id === id); if (!g) return;
    openModal(`<div class="spread mb"><h3 style="margin:0">${esc(g.title)}</h3>
      <button class="icon-btn" onclick="App.closeModal()">✕</button></div>
      ${g.photo ? `<img src="${g.photo}" alt="${esc(g.title)}" style="width:100%;border-radius:16px">`
        : `<div class="g-art" style="background:${g.art};min-height:320px;border-radius:16px;font-size:5rem">${g.icon}</div>`}
      <p class="muted small mt">Album: ${esc(g.album)} · ${esc(S.settings.schoolName)} ক্যাম্পাস</p>`);
  },
  videoTour() {
    openModal(`<div class="spread mb"><h3 style="margin:0">🎬 ক্যাম্পাস ভিডিও ট্যুর</h3>
      <button class="icon-btn" onclick="App.closeModal()">✕</button></div>
      <div class="g-art" style="background:linear-gradient(140deg,#0B1120,#312E81);min-height:280px;border-radius:16px;flex-direction:column;gap:10px">
        <span style="font-size:3.4rem">▶️</span><b>Client-এর আসল ক্যাম্পাস ভিডিও এখানে বসবে</b>
        <span class="small" style="opacity:.85">YouTube embed যুক্ত করার জায়গা প্রস্তুত</span></div>`);
  },
  downloadSyllabus() {
    const text = S.settings.schoolName + " School & College — Syllabus 2026\n\n" +
      S.subjects.map((s, i) => (i + 1) + ". " + s.name).join("\n") +
      "\n\nবিস্তারিত অধ্যায়ভিত্তিক সিলেবাস শ্রেণি শিক্ষকের কাছ থেকে সংগ্রহ করুন।";
    downloadFile("syllabus-2026.txt", text, "text/plain");
    toast("সিলেবাস ডাউনলোড হচ্ছে ⬇", "ok");
  },
  showRoutine() {
    openModal(`<div class="spread mb"><h3 style="margin:0">🗓 ক্লাস রুটিন</h3>
      <button class="icon-btn" onclick="App.closeModal()">✕</button></div>
      <div class="field mb"><label>শ্রেণি বাছাই করুন</label>
      <select class="input" onchange="document.getElementById('routineBox').innerHTML=App.routineHtml(this.value)">
        ${S.classes.map(c => `<option value="${c.id}">${esc(className(c.id))}</option>`).join("")}</select></div>
      <div id="routineBox">${routineTable(S.classes[2].id)}</div>`);
  },
  routineHtml(classId) { return routineTable(classId); },
  async submitContact(e) {
    e.preventDefault();
    S.messages.unshift({ id: uid("ms"), name: val("ctName"), email: val("ctEmail"),
      phone: val("ctPhone"), message: val("ctMsg"), at: today(), read: false });
    audit("Contact message from " + val("ctName"));
    await persist({ toast: true });
    toast("ধন্যবাদ! আপনার বার্তা পৌঁছেছে ✓", "ok");
    e.target.reset();
    return false;
  },

  /* admission */
  admCollect() {
    if (!adm) return;
    const map = { adName: "name", adDob: "dob", adGender: "gender", adBlood: "blood",
      adPhone: "phone", adEmail: "email", adClass: "classApplied",
      adGName: "guardianName", adGPhone: "guardianPhone", adGRel: "guardianRel",
      adAddress: "address", adPrevSchool: "prevSchool", adPrevResult: "prevResult" };
    for (const [id, key] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el) adm[key] = el.value.trim();
    }
  },
  admBack() { App.admCollect(); adm.step = Math.max(1, adm.step - 1); render(); },
  admPay(m) { adm.payMethod = m; render(true); },
  admPhoto(input) {
    readImage(input, data => { adm.photo = data; render(true); toast("ছবি যোগ হয়েছে ✓", "ok"); });
  },
  async admNext(e) {
    e.preventDefault();
    App.admCollect();
    if (adm.step === 1 && !/^01\d{9}$/.test(adm.phone.replace(/[\s-]/g, ""))) {
      toast("সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।", "err"); return false;
    }
    if (adm.step < 5) { adm.step++; render(); window.scrollTo({ top: 0 }); return false; }
    if (adm.step === 5) {
      const btn = e.target.querySelector('[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = "পেমেন্ট প্রসেস হচ্ছে…"; }
      await new Promise(r => setTimeout(r, 900)); /* simulated gateway */
      adm.trackingId = "ADM-" + new Date().getFullYear() + "-" +
        (1000 + S.admissions.length + Math.floor(Math.random() * 40));
      S.admissions.unshift({ id: uid("adm"), trackingId: adm.trackingId,
        applicantName: adm.name, classApplied: adm.classApplied, dob: adm.dob,
        gender: adm.gender, bloodGroup: adm.blood, phone: adm.phone, email: adm.email,
        guardianName: adm.guardianName, guardianPhone: adm.guardianPhone,
        guardianRel: adm.guardianRel, address: adm.address,
        prevSchool: adm.prevSchool, prevResult: adm.prevResult, photo: adm.photo,
        status: "Pending", paymentStatus: "Paid (simulated · " + adm.payMethod + ")",
        payMethod: adm.payMethod, submittedAt: today() });
      audit("Admission application " + adm.trackingId + " (" + adm.name + ")");
      await persist({});
      adm.step = 6; render(); window.scrollTo({ top: 0 });
      toast("আবেদন জমা হয়েছে ✓ Tracking ID: " + adm.trackingId, "ok");
    }
    return false;
  },
  printAdmitCard() {
    if (!adm || !adm.trackingId) return;
    printDoc(`<div class="print-head"><h1>${esc(S.settings.schoolName)} School & College</h1>
      <p>ভর্তি পরীক্ষার Admit Card · 2027 Session</p></div>
      <table><tr><td><b>Tracking ID</b></td><td class="en">${esc(adm.trackingId)}</td></tr>
      <tr><td><b>নাম</b></td><td>${esc(adm.name)}</td></tr>
      <tr><td><b>শ্রেণি</b></td><td>${esc(adm.classApplied)}</td></tr>
      <tr><td><b>জন্মতারিখ</b></td><td>${fmtDate(adm.dob)}</td></tr>
      <tr><td><b>অভিভাবক</b></td><td>${esc(adm.guardianName)} (${esc(adm.guardianPhone)})</td></tr>
      <tr><td><b>পরীক্ষার তারিখ</b></td><td>Admin অনুমোদনের পর জানানো হবে</td></tr></table>
      <p style="margin-top:28px">পরীক্ষার দিন এই Admit Card সঙ্গে আনতে হবে।</p>`);
  },
  trackAdmission(e) {
    e.preventDefault();
    const id = val("trackId").toUpperCase();
    const a = S.admissions.find(x => x.trackingId.toUpperCase() === id);
    $("#trackResult").innerHTML = a
      ? `<div class="spread"><span><b>${esc(a.applicantName)}</b> · ${esc(a.classApplied)}<br>
          <small class="muted">জমা: ${fmtDate(a.submittedAt)} · Payment: ${esc(a.paymentStatus)}</small></span>
          <span class="badge ${a.status === "Approved" ? "badge-approved" : a.status === "Rejected" ? "badge-rejected" : a.status === "Shortlisted" ? "badge-shortlisted" : "badge-pending"}">${a.status}</span></div>`
      : '<p class="muted">এই Tracking ID-তে কোনো আবেদন পাওয়া যায়নি। ID ঠিকমতো লিখেছেন কিনা দেখুন।</p>';
    return false;
  },

  /* auth */
  async doLogin(e) {
    e.preventDefault();
    return App.loginWith(val("liEmail"), document.getElementById("liPass").value);
  },
  async demoLogin(email, pass) { return App.loginWith(email, pass); },
  async loginWith(email, pass) {
    const hash = await sha256(pass);
    const u = S.users.find(x => x.email.toLowerCase() === email.toLowerCase() && x.active);
    if (!u || (u.passHash !== hash && u.passHash !== "plain:" + pass)) {
      toast("ইমেইল বা পাসওয়ার্ড মেলেনি। আবার চেষ্টা করুন।", "err");
      return false;
    }
    sessionUserId = u.id;
    localStorage.setItem("cm_session", u.id);
    portalTab = "dashboard";
    toast("স্বাগতম, " + u.name + "! 👋", "ok");
    location.hash = "#/portal";
    render();
    return false;
  },

  /* student */
  async payFee(invoiceId) {
    const inv = S.feeInvoices.find(i => i.id === invoiceId);
    if (!inv) return;
    openModal(`<div class="spread"><h3 style="margin:0">💳 ফি পরিশোধ</h3>
      <button class="icon-btn" onclick="App.closeModal()">✕</button></div>
      <p class="muted">${MONTHS[inv.month - 1]} ${inv.year} · পরিমাণ <b>${money(inv.amount)}</b></p>
      <div class="pay-methods">${[["bKash","#E2136E"],["Nagad","#EE4023"],["Card","#1D4ED8"]].map(m =>
        `<button class="pay-method" id="pm-${m[0]}" onclick="App.pickPayMethod('${m[0]}')">
          <span class="pm-logo" style="color:${m[1]}">${m[0]}</span></button>`).join("")}</div>
      <div class="sim-note mt">ℹ️ <b>Demo payment:</b> simulated gateway — আসল টাকা কাটবে না।</div>
      <button class="btn btn-primary mt" style="width:100%" id="payNowBtn" onclick="App.confirmPayFee('${inv.id}')">
        ${money(inv.amount)} পরিশোধ করুন</button>`);
    App._payMethod = "bKash";
    App.pickPayMethod("bKash");
  },
  pickPayMethod(m) {
    App._payMethod = m;
    ["bKash","Nagad","Card"].forEach(x => {
      const el = document.getElementById("pm-" + x);
      if (el) el.classList.toggle("sel", x === m);
    });
  },
  async confirmPayFee(invoiceId) {
    const inv = S.feeInvoices.find(i => i.id === invoiceId);
    const btn = document.getElementById("payNowBtn");
    if (btn) { btn.disabled = true; btn.textContent = "পেমেন্ট প্রসেস হচ্ছে…"; }
    await new Promise(r => setTimeout(r, 900)); /* simulated gateway */
    inv.status = "Paid"; inv.method = App._payMethod || "bKash";
    inv.trxId = "TRX" + Date.now().toString().slice(-8);
    inv.paidAt = today();
    const st = studentById(inv.studentId);
    audit("Fee paid " + money(inv.amount) + " for " + (st ? st.name : "") + " (" + inv.trxId + ")");
    await persist({});
    closeModal(); render();
    toast("পেমেন্ট সফল ✓ Receipt ডাউনলোড করতে পারবেন।", "ok");
    App.printReceipt(invoiceId);
  },
  printReceipt(invoiceId) {
    const inv = S.feeInvoices.find(i => i.id === invoiceId);
    const st = studentById(inv.studentId);
    printDoc(`<div class="print-head"><h1>${esc(S.settings.schoolName)} School & College</h1>
      <p>Digital Money Receipt</p></div>
      <table><tr><td><b>শিক্ষার্থী</b></td><td>${st ? esc(st.name) : "—"} (${st ? esc(className(st.classId)) + ", Roll " + st.roll : ""})</td></tr>
      <tr><td><b>মাস</b></td><td>${MONTHS[inv.month - 1]} ${inv.year}</td></tr>
      <tr><td><b>পরিমাণ</b></td><td><b>${money(inv.amount)}</b></td></tr>
      <tr><td><b>মাধ্যম</b></td><td>${esc(inv.method || "Cash")}</td></tr>
      <tr><td><b>Transaction ID</b></td><td class="en">${esc(inv.trxId || "—")}</td></tr>
      <tr><td><b>তারিখ</b></td><td>${fmtDate(inv.paidAt || today())}</td></tr></table>
      <div style="text-align:center;margin-top:22px"><div class="qr-box" style="margin:0 auto">${qrSvg(inv.trxId || inv.id)}</div>
      <p class="small">QR স্ক্যান করে receipt যাচাই করুন (demo)</p></div>`);
  },
  printMarksheet(studentId, examId) {
    const st = studentById(studentId);
    const rows = S.results.filter(r => r.studentId === studentId && r.examId === examId);
    printDoc(`<div class="print-head"><h1>${esc(S.settings.schoolName)} School & College</h1>
      <p>Marksheet · ${esc(examName(examId))}</p></div>
      <p><b>${esc(st.name)}</b> · ${esc(className(st.classId))} · Roll ${st.roll} · ${esc(st.regNo)}</p>
      <table><tr><th>বিষয়</th><th>নম্বর</th><th>Grade</th><th>Point</th></tr>
      ${rows.map(r => `<tr><td>${esc(subjectName(r.subjectId))}</td><td>${r.marks}</td><td>${r.grade}</td><td>${r.gpa.toFixed(1)}</td></tr>`).join("")}
      </table><p style="margin-top:16px"><b>GPA: ${(gpaOf(studentId, examId) || 0).toFixed(2)}</b></p>
      <p style="margin-top:44px">___________________&nbsp;&nbsp;&nbsp;&nbsp;___________________<br>শ্রেণি শিক্ষক&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;অধ্যক্ষ</p>`);
  },
  printIdCard() {
    const u = currentUser();
    const me = studentById(u.studentId) || S.students[0];
    printDoc(`<div class="print-head"><h1>${esc(S.settings.schoolName)} School & College</h1><p>Student ID Card</p></div>
      <table><tr><td><b>নাম</b></td><td>${esc(me.name)}</td></tr>
      <tr><td><b>শ্রেণি</b></td><td>${esc(className(me.classId))} · Roll ${me.roll}</td></tr>
      <tr><td><b>ID</b></td><td class="en">${esc(me.regNo)}</td></tr>
      <tr><td><b>রক্তের গ্রুপ</b></td><td>${esc(me.bloodGroup)}</td></tr>
      <tr><td><b>জরুরি যোগাযোগ</b></td><td>${esc(me.guardianName)} · ${esc(me.guardianPhone)}</td></tr></table>
      <div style="text-align:center;margin-top:20px"><div class="qr-box" style="margin:0 auto">${qrSvg(me.regNo + me.name)}</div></div>`);
  },
  async submitHomework(e, assignmentId) {
    e.preventDefault();
    const u = currentUser();
    S.submissions.unshift({ id: uid("sb"), assignmentId, studentId: u.studentId,
      text: val("hw-" + assignmentId), submittedAt: today(), feedback: "", marks: null });
    audit("Homework submitted by " + u.name);
    await persist({ toast: true });
    toast("Homework জমা হয়েছে ✓", "ok");
    render();
    return false;
  },
  downloadMaterial(id) {
    const m = S.materials.find(x => x.id === id);
    if (m && m.link && m.link !== "#") window.open(m.link, "_blank");
    else toast("এটি demo material — আসল ফাইল Admin/Teacher link দিলে ডাউনলোড হবে।");
  },
  async applyLeave(e) {
    e.preventDefault();
    const u = currentUser();
    if (val("lvTo") < val("lvFrom")) { toast("শেষ তারিখ শুরুর তারিখের আগে হতে পারে না।", "err"); return false; }
    S.leaves.unshift({ id: uid("lv"), userId: u.id, name: u.name, role: u.role,
      from: val("lvFrom"), to: val("lvTo"), reason: val("lvReason"), status: "Pending" });
    audit("Leave application by " + u.name);
    await persist({ toast: true });
    toast("ছুটির আবেদন পাঠানো হয়েছে ✓", "ok");
    render();
    return false;
  },
  profilePhoto(input) {
    readImage(input, async data => {
      const u = currentUser();
      const me = studentById(u.studentId);
      if (me) { me.photo = data; await persist({}); toast("ছবি আপডেট হয়েছে ✓", "ok"); render(); }
    });
  },
  async saveStudentProfile(e) {
    e.preventDefault();
    const u = currentUser();
    const me = studentById(u.studentId);
    me.phone = val("pfPhone"); me.address = val("pfAddress"); u.phone = me.phone;
    const pass = document.getElementById("pfPass").value;
    if (pass) { if (pass.length < 6) { toast("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "err"); return false; }
      u.passHash = await sha256(pass); }
    audit("Profile updated by " + u.name);
    await persist({ toast: true });
    toast("প্রোফাইল সেভ হয়েছে ✓", "ok");
    return false;
  },
  async profileChangeRequest(e) {
    e.preventDefault();
    const u = currentUser();
    S.profileRequests.unshift({ id: uid("pc"), studentId: u.studentId,
      field: val("pcField"), detail: val("pcDetail"), status: "Pending", at: today() });
    audit("Profile change request by " + u.name);
    await persist({ toast: true });
    toast("আবেদন Admin-এর কাছে পাঠানো হয়েছে ✓", "ok");
    render();
    return false;
  },

  /* teacher */
  attClass(classId) { attDraft.classId = classId; attDraft.marks = {}; render(); },
  attDate(date) { attDraft.date = date; attDraft.marks = {}; render(); },
  attMark(studentId, status) { attDraft.marks[studentId] = status; render(true); },
  async saveAttendance() {
    const u = currentUser();
    const students = S.students.filter(s => s.classId === attDraft.classId);
    let absent = 0;
    students.forEach(s => {
      const status = attDraft.marks[s.id] || "Present";
      const existing = S.attendance.find(a => a.studentId === s.id && a.date === attDraft.date);
      if (existing) { existing.status = status; existing.markedBy = u.teacherId || u.id; }
      else S.attendance.push({ id: uid("at"), studentId: s.id, classId: s.classId,
        date: attDraft.date, status, markedBy: u.teacherId || u.id });
      if (status === "Absent") {
        absent++;
        S.notifications.unshift({ id: uid("nt"), studentId: s.id, at: new Date().toISOString(),
          text: s.name + " আজ (" + fmtDate(attDraft.date) + ") অনুপস্থিত ছিলেন। অভিভাবককে জানানো হয়েছে (demo notification record)।" });
      }
    });
    audit("Attendance saved for " + className(attDraft.classId) + " on " + attDraft.date +
      " (" + students.length + " students, " + absent + " absent)");
    await persist({ toast: true });
    toast("উপস্থিতি সেভ হয়েছে ✓ Student ও Guardian এখন দেখতে পাবেন।", "ok");
    render(true);
  },
  marksSel(key, value) { marksDraft[key] = value; render(); },
  marksGrade(input, outId) {
    const v = Number(input.value);
    const el = document.getElementById(outId);
    if (el) el.textContent = input.value === "" || isNaN(v) ? "—"
      : gradeOf(Math.max(0, Math.min(100, v))).g + " · " + gradeOf(Math.max(0, Math.min(100, v))).p.toFixed(1);
  },
  importMarksCsv(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    file.text().then(text => {
      let filled = 0;
      text.split(/\r?\n/).forEach(line => {
        const [roll, marks] = line.split(",").map(x => (x || "").trim());
        const st = S.students.find(s => s.classId === marksDraft.classId && String(s.roll) === roll);
        const el = st && document.getElementById("mk-" + st.id);
        if (el && marks !== "" && !isNaN(Number(marks))) {
          el.value = Math.max(0, Math.min(100, Number(marks)));
          App.marksGrade(el, "gr-" + st.id);
          filled++;
        }
      });
      toast(filled ? filled + " জনের নম্বর CSV থেকে বসেছে — এখন সেভ করুন।" : "CSV-তে মিল পাওয়া যায়নি (roll,marks ফরম্যাট দেখুন)।",
        filled ? "ok" : "err");
    });
  },
  async saveMarks(e) {
    e.preventDefault();
    const students = S.students.filter(s => s.classId === marksDraft.classId);
    let saved = 0;
    students.forEach(s => {
      const el = document.getElementById("mk-" + s.id);
      if (!el || el.value === "") return;
      const marks = Math.max(0, Math.min(100, Number(el.value)));
      const gr = gradeOf(marks);
      const existing = S.results.find(r => r.studentId === s.id &&
        r.examId === marksDraft.examId && r.subjectId === marksDraft.subjectId);
      if (existing) { existing.marks = marks; existing.grade = gr.g; existing.gpa = gr.p; }
      else S.results.push({ id: uid("rs"), studentId: s.id, examId: marksDraft.examId,
        subjectId: marksDraft.subjectId, marks, grade: gr.g, gpa: gr.p });
      saved++;
    });
    audit("Marks saved: " + subjectName(marksDraft.subjectId) + ", " +
      className(marksDraft.classId) + ", " + examName(marksDraft.examId) + " (" + saved + " students)");
    await persist({ toast: true });
    toast(saved + " জনের নম্বর সেভ হয়েছে ✓ GPA automatic হিসাব হয়েছে।", "ok");
    render(true);
    return false;
  },
  async createAssignment(e) {
    e.preventDefault();
    const u = currentUser();
    S.assignments.unshift({ id: uid("as"), classId: val("asClass"), subjectId: val("asSubject"),
      title: val("asTitle"), details: val("asDetails"), dueDate: val("asDue") || daysAgo(-7),
      teacherId: u.teacherId || "" });
    audit("Assignment created: " + val("asTitle"));
    await persist({ toast: true });
    toast("Assignment প্রকাশ হয়েছে ✓", "ok");
    render();
    return false;
  },
  async giveFeedback(e, submissionId) {
    e.preventDefault();
    const s = S.submissions.find(x => x.id === submissionId);
    s.feedback = val("fb-" + submissionId);
    const m = val("fm-" + submissionId);
    s.marks = m === "" ? null : Number(m);
    audit("Feedback given on submission");
    await persist({ toast: true });
    toast("Feedback দেওয়া হয়েছে ✓", "ok");
    render();
    return false;
  },
  async addMaterial(e) {
    e.preventDefault();
    const u = currentUser();
    S.materials.unshift({ id: uid("mt"), classId: val("mtClass"), subjectId: val("mtSubject"),
      title: val("mtTitle"), link: val("mtLink") || "#", teacherId: u.teacherId || "" });
    audit("Material added: " + val("mtTitle"));
    await persist({ toast: true });
    toast("Material যোগ হয়েছে ✓", "ok");
    render();
    return false;
  },
  async saveTeacherProfile(e) {
    e.preventDefault();
    const u = currentUser();
    const me = S.teachers.find(t => t.id === u.teacherId);
    if (me) me.phone = val("tpPhone");
    u.phone = val("tpPhone");
    const pass = document.getElementById("tpPass").value;
    if (pass) { if (pass.length < 6) { toast("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "err"); return false; }
      u.passHash = await sha256(pass); }
    audit("Teacher profile updated by " + u.name);
    await persist({ toast: true });
    toast("প্রোফাইল সেভ হয়েছে ✓", "ok");
    return false;
  },

  /* admin */
  async admissionStatus(id, status) {
    const a = S.admissions.find(x => x.id === id);
    a.status = status;
    audit("Admission " + a.trackingId + " → " + status);
    await persist({ toast: true });
    render();
  },
  async approveAdmission(id) {
    const a = S.admissions.find(x => x.id === id);
    if (!a || a.status === "Approved") return;
    const cls = S.classes.find(c => c.name === a.classApplied) || S.classes[2];
    const roll = Math.max(0, ...S.students.filter(s => s.classId === cls.id).map(s => s.roll)) + 1;
    const studentId = uid("s");
    const loginEmail = a.trackingId.toLowerCase().replace(/[^a-z0-9]/g, "") + "@campusmark.edu";
    const tempPass = "std" + Math.floor(1000 + Math.random() * 9000);
    S.students.push({ id: studentId, userId: "", name: a.applicantName, roll,
      regNo: "REG-" + new Date().getFullYear() + "-" + (1000 + S.students.length),
      classId: cls.id, bloodGroup: a.bloodGroup || "—", dob: a.dob || "",
      guardianName: a.guardianName, guardianPhone: a.guardianPhone,
      phone: a.phone || "", address: a.address || "", photo: a.photo || "",
      discount: 0, scholarship: "" });
    const userId = uid("u");
    S.users.push({ id: userId, name: a.applicantName, email: loginEmail,
      phone: a.phone || "", role: "student", studentId,
      passHash: await sha256(tempPass), active: true });
    const st = S.students.find(s => s.id === studentId);
    st.userId = userId;
    a.status = "Approved"; a.createdLogin = loginEmail;
    S.notifications.unshift({ id: uid("nt"), studentId, at: new Date().toISOString(),
      text: "ভর্তি অনুমোদিত হয়েছে! Student ID: " + loginEmail + " (demo notification record)" });
    audit("Admission approved " + a.trackingId + " → " + className(cls.id) + " Roll " + roll);
    await persist({});
    render();
    openModal(`<div style="text-align:center"><div style="font-size:2.6rem">🎓</div>
      <h3>ভর্তি অনুমোদিত!</h3>
      <p class="muted">${esc(a.applicantName)} এখন ${esc(className(cls.id))}, Roll ${roll}।<br>
      Student login তৈরি হয়েছে — শিক্ষার্থী/অভিভাবককে জানিয়ে দিন:</p>
      <p class="en" style="font-size:1.05rem"><b>${esc(loginEmail)}</b><br>Temporary password: <b>${tempPass}</b></p>
      <p class="tiny muted">Demo version-এ SMS/ইমেইল simulated — আসল পাঠানো production ধাপে যুক্ত হবে।</p>
      <button class="btn btn-primary" onclick="App.closeModal()">ঠিক আছে</button></div>`);
  },
  async addStudent(e) {
    e.preventDefault();
    const classId = val("nsClass");
    const roll = Math.max(0, ...S.students.filter(s => s.classId === classId).map(s => s.roll)) + 1;
    S.students.push({ id: uid("s"), userId: "", name: val("nsName"), roll,
      regNo: "REG-" + new Date().getFullYear() + "-" + (1000 + S.students.length),
      classId, bloodGroup: "—", dob: "", guardianName: val("nsGuardian"),
      guardianPhone: val("nsGPhone"), phone: "", address: "", photo: "",
      discount: Number(val("nsDiscount")) || 0, scholarship: val("nsScholarship") });
    audit("Student added: " + val("nsName") + " (" + className(classId) + ")");
    await persist({ toast: true });
    toast("শিক্ষার্থী যোগ হয়েছে ✓", "ok");
    render();
    return false;
  },
  async addTeacher(e) {
    e.preventDefault();
    S.teachers.push({ id: uid("t"), userId: "", name: val("ntName"),
      department: val("ntDept") || "General", designation: val("ntDesig") || "Assistant Teacher",
      qualification: "", employeeId: "EMP-" + (1000 + S.teachers.length + 1),
      email: "", phone: val("ntPhone"), joiningDate: today() });
    audit("Teacher added: " + val("ntName"));
    await persist({ toast: true });
    toast("শিক্ষক যোগ হয়েছে ✓", "ok");
    render();
    return false;
  },
  async promoteClass(e) {
    e.preventDefault();
    const from = val("prFrom"), to = val("prTo");
    if (from === to) { toast("একই শ্রেণিতে promotion হয় না — আলাদা শ্রেণি বাছুন।", "err"); return false; }
    const list = S.students.filter(s => s.classId === from);
    list.forEach(s => { s.classId = to; });
    audit("Promotion: " + list.length + " students " + className(from) + " → " + className(to));
    await persist({ toast: true });
    toast(list.length + " জন শিক্ষার্থী " + className(to) + "-তে উঠেছে ✓", "ok");
    render();
    return false;
  },
  async addClass(e) {
    e.preventDefault();
    S.classes.push({ id: uid("c"), name: val("ncName"), section: val("ncSection") || "A",
      room: val("ncRoom") || "—", classTeacher: val("ncTeacher") });
    audit("Class added: " + val("ncName"));
    await persist({ toast: true });
    toast("শ্রেণি যোগ হয়েছে ✓", "ok");
    render();
    return false;
  },
  async addSubject(e) {
    e.preventDefault();
    S.subjects.push({ id: uid("sub"), name: val("nsubName") });
    audit("Subject added: " + val("nsubName"));
    await persist({ toast: true });
    toast("বিষয় যোগ হয়েছে ✓", "ok");
    render();
    return false;
  },
  async feeSetup(e) {
    e.preventDefault();
    S.settings.monthlyFee = Number(val("fsSchool")) || S.settings.monthlyFee;
    S.settings.collegeFee = Number(val("fsCollege")) || S.settings.collegeFee;
    S.settings.admissionFee = Number(val("fsAdmission")) || S.settings.admissionFee;
    audit("Fee setup updated");
    await persist({ toast: true });
    toast("ফি সেটিং সেভ হয়েছে ✓", "ok");
    return false;
  },
  async generateInvoices() {
    const now = new Date();
    let made = 0;
    S.students.forEach(st => {
      const exists = S.feeInvoices.some(i => i.studentId === st.id &&
        i.month === now.getMonth() + 1 && i.year === now.getFullYear());
      if (exists) return;
      const cls = S.classes.find(c => c.id === st.classId);
      const isCollege = cls && /11|12/.test(cls.name);
      const base = isCollege ? S.settings.collegeFee : S.settings.monthlyFee;
      S.feeInvoices.push({ id: uid("inv"), studentId: st.id, month: now.getMonth() + 1,
        year: now.getFullYear(), amount: Math.round(base * (1 - (st.discount || 0) / 100)),
        dueDate: now.toISOString().slice(0, 8) + "10", status: "Due",
        method: "", trxId: "", paidAt: "" });
      made++;
    });
    audit("Monthly invoices generated: " + made);
    await persist({ toast: true });
    toast(made ? made + "টি নতুন invoice তৈরি হয়েছে ✓" : "চলতি মাসের invoice আগেই তৈরি আছে।", "ok");
    render();
  },
  async verifyOfflinePayment(invoiceId) {
    const inv = S.feeInvoices.find(i => i.id === invoiceId);
    inv.status = "Paid"; inv.method = "Cash (office)";
    inv.trxId = "CASH" + Date.now().toString().slice(-6); inv.paidAt = today();
    const st = studentById(inv.studentId);
    audit("Offline fee verified for " + (st ? st.name : "") + " " + money(inv.amount));
    await persist({ toast: true });
    toast("Cash payment যাচাই হয়েছে ✓", "ok");
    render();
  },
  async addExpense(e) {
    e.preventDefault();
    S.expenses.unshift({ id: uid("xp"), kind: val("xpKind"), title: val("xpTitle"),
      amount: Number(val("xpAmount")) || 0, date: today() });
    audit("Finance entry: " + val("xpKind") + " " + val("xpTitle") + " " + money(val("xpAmount")));
    await persist({ toast: true });
    toast("এন্ট্রি হয়েছে ✓", "ok");
    render();
    return false;
  },
  printFinanceReport() {
    const now = new Date();
    const monthInv = S.feeInvoices.filter(i => i.month === now.getMonth() + 1 && i.year === now.getFullYear());
    const collected = monthInv.filter(i => i.status === "Paid").reduce((a,i)=>a+i.amount,0);
    const dueAmt = monthInv.filter(i => i.status === "Due").reduce((a,i)=>a+i.amount,0);
    const income = S.expenses.filter(x => x.kind === "income").reduce((a,x)=>a+x.amount,0);
    const expense = S.expenses.filter(x => x.kind === "expense").reduce((a,x)=>a+x.amount,0);
    printDoc(`<div class="print-head"><h1>${esc(S.settings.schoolName)} School & College</h1>
      <p>মাসিক আয়-ব্যয় Report · ${MONTHS[now.getMonth()]} ${now.getFullYear()}</p></div>
      <table><tr><td>চলতি মাসে ফি আদায়</td><td><b>${money(collected)}</b></td></tr>
      <tr><td>চলতি মাসে বকেয়া</td><td>${money(dueAmt)}</td></tr>
      <tr><td>অন্যান্য আয়</td><td>${money(income)}</td></tr>
      <tr><td>মোট ব্যয়</td><td>${money(expense)}</td></tr></table>
      <h3>ব্যয়ের বিবরণ</h3><table><tr><th>তারিখ</th><th>শিরোনাম</th><th>পরিমাণ</th></tr>
      ${S.expenses.filter(x=>x.kind==="expense").map(x =>
        `<tr><td>${fmtDate(x.date)}</td><td>${esc(x.title)}</td><td>${money(x.amount)}</td></tr>`).join("")}</table>`);
  },
  async publishNotice(e) {
    e.preventDefault();
    S.notices.unshift({ id: uid("n"), title: val("cnTitle"), category: val("cnCat"),
      pinned: !!val("cnPin"), publishedAt: today(), body: val("cnBody") });
    audit("Notice published: " + val("cnTitle"));
    await persist({ toast: true });
    toast("নোটিস প্রকাশ হয়েছে ✓ Public Notice Board-এ দেখা যাবে।", "ok");
    render();
    return false;
  },
  async addEvent(e) {
    e.preventDefault();
    S.events.push({ id: uid("ev"), title: val("ceTitle"), date: val("ceDate"), place: val("cePlace") || "ক্যাম্পাস" });
    audit("Event added: " + val("ceTitle"));
    await persist({ toast: true });
    toast("ইভেন্ট যোগ হয়েছে ✓", "ok");
    render();
    return false;
  },
  galleryPhoto(input) {
    readImage(input, data => { galleryPhotoData = data; toast("ছবি বাছাই হয়েছে — এখন যোগ করুন।", "ok"); });
  },
  async addGallery(e) {
    e.preventDefault();
    S.gallery.unshift({ id: uid("g"), title: val("cgTitle"), album: val("cgAlbum"),
      icon: "🖼️", art: "linear-gradient(140deg,#0EA5E9,#6366F1)", height: 210,
      photo: galleryPhotoData });
    galleryPhotoData = "";
    audit("Gallery item added: " + val("cgTitle"));
    await persist({ toast: true });
    toast("গ্যালারিতে যোগ হয়েছে ✓", "ok");
    render();
    return false;
  },
  async saveHomepage(e) {
    e.preventDefault();
    S.settings.schoolName = val("hpName") || S.settings.schoolName;
    S.settings.phone = val("hpPhone");
    S.settings.heroTitle = val("hpHero");
    S.settings.heroText = val("hpHeroText");
    S.settings.principalMessage = val("hpPrincipal");
    audit("Homepage / institution info updated");
    await persist({ toast: true });
    toast("Homepage সেভ হয়েছে ✓", "ok");
    render();
    return false;
  },
  async decideLeave(id, status) {
    const l = S.leaves.find(x => x.id === id);
    l.status = status;
    audit("Leave " + status + " for " + l.name);
    await persist({ toast: true });
    render();
  },
  async decideProfileReq(id, status) {
    const r = S.profileRequests.find(x => x.id === id);
    r.status = status;
    audit("Profile change request " + status);
    await persist({ toast: true });
    render();
  },
  async markMessageRead(id) {
    const m = S.messages.find(x => x.id === id);
    m.read = true;
    await persist({});
    render();
  },
  exportBackup() {
    downloadFile("campusmark-backup-" + today() + ".json",
      JSON.stringify(S, null, 2), "application/json");
    audit("Backup exported");
    persist({});
    toast("Backup ডাউনলোড হচ্ছে ⬇", "ok");
  },
  importBackup(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    file.text().then(async text => {
      try {
        const data = JSON.parse(text);
        if (!data || !data.version || !Array.isArray(data.students))
          throw new Error("bad backup");
        S = data;
        audit("Backup restored from file");
        await persist({ toast: true });
        toast("Backup restore হয়েছে ✓", "ok");
        render();
      } catch (e) { toast("এটি সঠিক backup ফাইল নয়।", "err"); }
    });
  }
};
window.App = App;

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
}
function readImage(input, cb) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 2.5 * 1024 * 1024) { toast("ছবি ২.৫ MB-এর বেশি — ছোট ছবি দিন।", "err"); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 720 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      cb(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}
function refocus(placeholder) {
  const el = document.querySelector('input[placeholder="' + placeholder + '"]');
  if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}

/* ---------------- shell / router ---------------- */
const ROUTES = { home: viewHome, about: viewAbout, academics: viewAcademics,
  notices: viewNotices, gallery: viewGallery, admission: viewAdmission,
  contact: viewContact, login: viewLogin, portal: viewPortal };
function currentRoute() {
  const r = (location.hash || "#/home").replace("#/", "").split("?")[0];
  return ROUTES[r] ? r : "home";
}
function render(keepScroll) {
  const route = currentRoute();
  const u = currentUser();
  $("#brandName").textContent = S.settings.schoolName;
  document.title = S.settings.schoolName + " School & College — Futuristic Digital Campus";
  const nav = [["home","হোম"],["about","আমাদের সম্পর্কে"],["academics","একাডেমিক"],
    ["notices","নোটিস"],["gallery","গ্যালারি"],["admission","ভর্তি"],["contact","যোগাযোগ"]];
  $("#navLinks").innerHTML = nav.map(n =>
    `<a href="#/${n[0]}" class="${route === n[0] ? "active" : ""}">${n[1]}</a>`).join("");
  $("#authArea").innerHTML = u
    ? `<a class="btn btn-primary btn-sm" href="#/portal">${esc(u.name.split(" ")[0])} · Portal</a>`
    : `<a class="btn btn-primary btn-sm" href="#/login">Login</a>`;
  const dock = [["home","🏠","হোম"],["notices","📢","নোটিস"],["admission","🎓","ভর্তি"],
    ["gallery","🖼️","গ্যালারি"],[u ? "portal" : "login","👤",u ? "Portal" : "Login"]];
  $("#dock").innerHTML = dock.map(d =>
    `<a href="#/${d[0]}" class="${route === d[0] ? "active" : ""}"><span class="di">${d[1]}</span>${d[2]}</a>`).join("");
  const tickerItems = [...S.notices].sort((a,b)=>(b.pinned-a.pinned)||(a.publishedAt<b.publishedAt?1:-1))
    .slice(0, 5).map(n => "📢 " + n.title).join(" &nbsp;&nbsp;•&nbsp;&nbsp; ");
  $("#tickerInner").innerHTML = tickerItems;
  $("#app").innerHTML = ROUTES[route]();
  $("#footer").innerHTML = `<div class="footer-inner">
    <div class="grid grid-3">
      <div><h3>${esc(S.settings.schoolName)} School & College</h3>
        <p class="small">${esc(S.settings.address)}<br>📞 ${esc(S.settings.phone)}<br>✉️ ${esc(S.settings.email)}</p></div>
      <div><h3>দ্রুত লিংক</h3><p class="small">
        <a href="#/admission">অনলাইন ভর্তি</a><br><a href="#/notices">নোটিস বোর্ড</a><br>
        <a href="#/academics">একাডেমিক</a><br><a href="#/login">Portal Login</a></p></div>
      <div><h3>Digital Campus</h3><p class="small">Student · Teacher · Guardian · Admin portal,
        live attendance, online result ও fee payment — সব এক জায়গায়।</p></div>
    </div>
    <hr style="border-color:rgba(125,211,252,.25)">
    <div class="spread small"><span>© ${new Date().getFullYear()} ${esc(S.settings.schoolName)} School & College</span>
    <span>Design & Developed by <b>Dhara Dev</b></span></div></div>`;
  if (!keepScroll) window.scrollTo({ top: 0 });
  afterRender();
}
function afterRender() {
  /* scroll reveal */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { threshold: 0.08 });
  $$(".reveal:not(.in)").forEach(el => io.observe(el));
  /* animated counters */
  $$("[data-count]").forEach(el => {
    const target = Number(el.dataset.count), suffix = el.dataset.suffix || (el.textContent.includes("%") ? "%" : "");
    const start = performance.now(), dur = 1100;
    const tick = now => {
      const p = Math.min(1, (now - start) / dur);
      const v = target * (1 - Math.pow(1 - p, 3));
      el.textContent = (Number.isInteger(target) ? Math.round(v).toLocaleString("en-IN") : v.toFixed(1)) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  /* hero parallax tilt */
  const hero = $("#hero"), visual = $("#heroVisual");
  if (hero && visual && matchMedia("(pointer:fine)").matches) {
    hero.addEventListener("pointermove", e => {
      const r = hero.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5;
      const dy = (e.clientY - r.top) / r.height - 0.5;
      visual.querySelectorAll(".holo").forEach(card => {
        const depth = Number(card.dataset.depth || 12);
        card.style.transform = `translate(${dx * depth}px, ${dy * depth}px) rotateY(${dx * 7}deg) rotateX(${-dy * 7}deg)`;
      });
    });
    hero.addEventListener("pointerleave", () =>
      visual.querySelectorAll(".holo").forEach(c => c.style.transform = ""));
  }
  /* magnetic buttons (desktop) */
  if (matchMedia("(pointer:fine)").matches) {
    $$(".magnetic").forEach(btn => {
      btn.addEventListener("pointermove", e => {
        const r = btn.getBoundingClientRect();
        btn.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.14}px, ${(e.clientY - r.top - r.height / 2) * 0.22}px)`;
      });
      btn.addEventListener("pointerleave", () => btn.style.transform = "");
    });
  }
  startCountdown();
}
let countdownTimer = null;
function startCountdown() {
  clearInterval(countdownTimer);
  const box = $("#countdown");
  if (!box || !box.dataset.date) return;
  const target = new Date(box.dataset.date + "T09:00:00").getTime();
  const update = () => {
    let diff = Math.max(0, target - Date.now());
    const d = Math.floor(diff / 86400000); diff %= 86400000;
    const h = Math.floor(diff / 3600000); diff %= 3600000;
    const m = Math.floor(diff / 60000);
    const s = Math.floor(diff % 60000 / 1000);
    const set = (k, v) => { const el = box.querySelector('[data-cd="' + k + '"]'); if (el) el.textContent = v; };
    set("d", d); set("h", h); set("m", m); set("s", s);
  };
  update();
  countdownTimer = setInterval(update, 1000);
}

/* ---------------- theme ---------------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("cm_theme", theme);
  $("#themeBtn").textContent = theme === "dark" ? "☀" : "◐";
  document.querySelector('meta[name="theme-color"]')
    .setAttribute("content", theme === "dark" ? "#0B1120" : "#F8FAFC");
}

/* ---------------- command palette (Ctrl+K) ---------------- */
let paletteItems = [], paletteSel = 0;
function paletteIndex() {
  const pages = [["🏠 হোম","#/home"],["ℹ️ আমাদের সম্পর্কে","#/about"],["📚 একাডেমিক","#/academics"],
    ["📢 নোটিস বোর্ড","#/notices"],["🖼️ গ্যালারি","#/gallery"],["🎓 অনলাইন ভর্তি","#/admission"],
    ["✉️ যোগাযোগ","#/contact"],["👤 Portal Login","#/login"]];
  const items = pages.map(p => ({ label: p[0], sub: "Page", go: () => location.hash = p[1] }));
  S.notices.forEach(n => items.push({ label: "📢 " + n.title, sub: "নোটিস · " + n.category,
    go: () => { location.hash = "#/notices"; setTimeout(() => App.readNotice(n.id), 80); } }));
  S.teachers.forEach(t => items.push({ label: "🧑‍🏫 " + t.name, sub: "শিক্ষক · " + t.department,
    go: () => { acadFilter.q = t.name; location.hash = "#/academics"; render(); } }));
  items.push({ label: "📊 রেজাল্ট দেখুন", sub: "Student Portal",
    go: () => { portalTab = "results"; location.hash = currentUser() ? "#/portal" : "#/login"; render(); } });
  items.push({ label: "💳 ফি পরিশোধ করুন", sub: "Student / Guardian Portal",
    go: () => { portalTab = "fees"; location.hash = currentUser() ? "#/portal" : "#/login"; render(); } });
  return items;
}
function openPalette() {
  $("#palette").hidden = false;
  $("#paletteInput").value = "";
  renderPalette("");
  setTimeout(() => $("#paletteInput").focus(), 30);
}
function closePalette() { $("#palette").hidden = true; }
function renderPalette(q) {
  paletteItems = paletteIndex()
    .filter(i => (i.label + i.sub).toLowerCase().includes(q.toLowerCase())).slice(0, 9);
  paletteSel = 0;
  $("#paletteResults").innerHTML = paletteItems.length
    ? paletteItems.map((i, idx) => `<div class="palette-item ${idx === paletteSel ? "sel" : ""}"
        data-idx="${idx}"><div><b>${esc(i.label)}</b><br><small class="muted">${esc(i.sub)}</small></div></div>`).join("")
    : '<div class="empty">কিছু পাওয়া যায়নি।</div>';
  $$("#paletteResults .palette-item").forEach(el => {
    el.addEventListener("click", () => { closePalette(); paletteItems[Number(el.dataset.idx)].go(); });
  });
}

/* ---------------- AI campus assistant (rule-based) ---------------- */
function chatReply(qRaw) {
  const q = qRaw.toLowerCase();
  const has = (...words) => words.some(w => q.includes(w));
  const st = S.settings;
  if (has("ভর্তি","admission","apply","আবেদন"))
    return "2027 শিক্ষাবর্ষে Class 6–11-এ অনলাইন ভর্তি চলছে 🎓 ভর্তি ফি " + money(st.admissionFee) +
      "। উপরের “ভর্তি” মেনু থেকে multi-step ফর্ম পূরণ করে Tracking ID নিন।";
  if (has("ফি","fee","বেতন","payment","পেমেন্ট","bkash","nagad"))
    return "স্কুলের মাসিক ফি " + money(st.monthlyFee) + ", কলেজের " + money(st.collegeFee) +
      "। Student/Guardian Portal-এর Fees ট্যাব থেকে bKash/Nagad/Card-এ পরিশোধ করে QR receipt ডাউনলোড করা যায়। (Demo-তে payment simulated)";
  if (has("রুটিন","routine","ক্লাস কখন","সময়সূচি"))
    return "ক্লাস রুটিন Academics পেজে শ্রেণি অনুযায়ী দেখা যাবে, আর Student Portal-এ নিজের শ্রেণির রুটিন সরাসরি পাবেন। ক্লাস সকাল ৯টা থেকে শুরু।";
  if (has("পরীক্ষা","exam","রেজাল্ট","result","gpa"))
    return "বার্ষিক পরীক্ষার রুটিন Academics পেজে দেওয়া আছে। রেজাল্ট ও GPA Student/Guardian Portal-এর Results ট্যাবে marksheetসহ দেখা যাবে।";
  if (has("নোটিস","notice","ছুটি","holiday"))
    return "সর্বশেষ নোটিস: “" + (S.notices[0] ? S.notices[0].title : "—") +
      "”। সব নোটিস Notice Board-এ category অনুযায়ী সাজানো আছে।";
  if (has("যোগাযোগ","contact","ফোন","phone","ঠিকানা","address","হটলাইন"))
    return "আমাদের ঠিকানা: " + st.address + "। হটলাইন: " + st.phone + ", ইমেইল: " + st.email + "।";
  if (has("লগইন","login","portal","পাসওয়ার্ড","password"))
    return "উপরে ডানদিকের Login বাটন থেকে Student/Teacher/Guardian/Admin portal-এ ঢুকুন। Demo পরীক্ষার জন্য login পেজেই এক-ক্লিক demo অ্যাকাউন্ট দেওয়া আছে।";
  if (has("শিক্ষক","teacher"))
    return "আমাদের " + S.teachers.length + " জন demo শিক্ষকের তালিকা Academics পেজে বিভাগ অনুযায়ী filter করে দেখা যাবে।";
  if (has("হ্যালো","hello","hi","আসসালামু","সালাম"))
    return "ওয়ালাইকুম আসসালাম! 👋 আমি " + st.schoolName + " ক্যাম্পাস অ্যাসিস্ট্যান্ট। ভর্তি, ফি, রুটিন, পরীক্ষা বা নোটিস নিয়ে জিজ্ঞেস করুন।";
  return "দুঃখিত, এটা ঠিক বুঝতে পারিনি। ভর্তি, ফি, রুটিন, পরীক্ষা, নোটিস বা যোগাযোগ নিয়ে জিজ্ঞেস করুন — অথবা হটলাইনে কল করুন: " + st.phone + "।";
}
function addChatMsg(text, who) {
  const div = document.createElement("div");
  div.className = "msg " + who;
  div.textContent = text;
  $("#chatBody").appendChild(div);
  $("#chatBody").scrollTop = $("#chatBody").scrollHeight;
}

/* ---------------- boot ---------------- */
async function boot() {
  applyTheme(localStorage.getItem("cm_theme") || "light");
  await loadState();
  await new Promise(r => setTimeout(r, 650)); /* logo + skeleton moment */
  $("#boot").hidden = true;
  ["topbar","app","footer","dock","chatFab"].forEach(id => $("#" + id).hidden = false);
  render();

  window.addEventListener("hashchange", () => { closeModal(); closePalette(); render(); });
  $("#themeBtn").addEventListener("click", () =>
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
  $("#searchBtn").addEventListener("click", openPalette);
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      $("#palette").hidden ? openPalette() : closePalette();
    }
    if (e.key === "Escape") { closePalette(); closeModal(); $("#chatPanel").hidden = true; }
    if (!$("#palette").hidden && paletteItems.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        paletteSel = (paletteSel + (e.key === "ArrowDown" ? 1 : -1) + paletteItems.length) % paletteItems.length;
        $$("#paletteResults .palette-item").forEach((el, i) =>
          el.classList.toggle("sel", i === paletteSel));
      }
      if (e.key === "Enter" && document.activeElement === $("#paletteInput")) {
        e.preventDefault();
        const item = paletteItems[paletteSel];
        closePalette();
        if (item) item.go();
      }
    }
  });
  $("#paletteInput").addEventListener("input", e => renderPalette(e.target.value));
  $("#palette").addEventListener("click", e => { if (e.target.id === "palette") closePalette(); });
  $("#modalWrap").addEventListener("click", e => { if (e.target.id === "modalWrap") closeModal(); });

  /* chatbot */
  const quick = ["ভর্তি কবে?","মাসিক ফি কত?","পরীক্ষার রুটিন","সর্বশেষ নোটিস","যোগাযোগ"];
  $("#chatQuick").innerHTML = quick.map(q =>
    `<button class="chip" data-q="${q}">${q}</button>`).join("");
  $$("#chatQuick .chip").forEach(chip => chip.addEventListener("click", () => {
    addChatMsg(chip.dataset.q, "me");
    setTimeout(() => addChatMsg(chatReply(chip.dataset.q), "bot"), 350);
  }));
  let chatOpened = false;
  $("#chatFab").addEventListener("click", () => {
    const panel = $("#chatPanel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden && !chatOpened) {
      chatOpened = true;
      addChatMsg("আসসালামু আলাইকুম! 👋 আমি " + S.settings.schoolName +
        " ক্যাম্পাস অ্যাসিস্ট্যান্ট। ভর্তি, ফি, রুটিন বা নোটিস নিয়ে জিজ্ঞেস করুন।", "bot");
    }
  });
  $("#chatClose").addEventListener("click", () => $("#chatPanel").hidden = true);
  $("#chatForm").addEventListener("submit", e => {
    e.preventDefault();
    const q = $("#chatInput").value.trim();
    if (!q) return;
    $("#chatInput").value = "";
    addChatMsg(q, "me");
    setTimeout(() => addChatMsg(chatReply(q), "bot"), 350);
  });
}
document.addEventListener("DOMContentLoaded", boot);
