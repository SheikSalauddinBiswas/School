import bcrypt from "bcryptjs";
import { gradeFor } from "./grades";
import type {
  Admission, AppNotification, Assignment, Attendance, AuditLog, ClassRoom,
  ContactMessage, Exam, FeeInvoice, GalleryItem, Guardian, LeaveRequest,
  LibraryLoan, Notice, ProfileChangeRequest, ResultRow, SchoolEvent,
  SiteSettings, Student, Subject, Submission, Teacher, User,
} from "./types";

export interface SeedCollections {
  settings: SiteSettings;
  users: User[]; classes: ClassRoom[]; subjects: Subject[];
  students: Student[]; teachers: Teacher[]; guardians: Guardian[];
  attendance: Attendance[]; exams: Exam[]; results: ResultRow[];
  invoices: FeeInvoice[]; admissions: Admission[]; notices: Notice[];
  gallery: GalleryItem[]; events: SchoolEvent[]; assignments: Assignment[];
  submissions: Submission[]; libraryLoans: LibraryLoan[];
  leaveRequests: LeaveRequest[]; profileRequests: ProfileChangeRequest[];
  messages: ContactMessage[]; notifications: AppNotification[]; auditLogs: AuditLog[];
}

const day = 86400000;
const iso = (d: Date) => d.toISOString();
const daysAgo = (n: number) => new Date(Date.now() - n * day);
const daysAhead = (n: number) => new Date(Date.now() + n * day);

const studentNames = [
  "আরিফুল ইসলাম", "নুসরাত জাহান", "তানভীর হাসান", "সুমাইয়া আক্তার",
  "রাহাত চৌধুরী", "মেহজাবিন রহমান", "শাকিল আহমেদ", "ফারিয়া ইসলাম",
  "ইমরান হোসেন", "আনিকা তাবাসসুম", "সাকিব আল হাসান", "রুমানা পারভীন",
  "নাঈম উদ্দিন", "শারমিন সুলতানা", "হাসিবুল ইসলাম", "তাসনিয়া ফেরদৌস",
];
const studentNamesEn = [
  "Ariful Islam", "Nusrat Jahan", "Tanvir Hasan", "Sumaiya Akter",
  "Rahat Chowdhury", "Mehzabin Rahman", "Shakil Ahmed", "Faria Islam",
  "Imran Hossain", "Anika Tabassum", "Sakib Al Hasan", "Rumana Parvin",
  "Nayeem Uddin", "Sharmin Sultana", "Hasibul Islam", "Tasnia Ferdous",
];
const teacherSeed = [
  ["রফিকুল ইসলাম", "সহকারী প্রধান শিক্ষক", "গণিত"],
  ["শাহানা পারভীন", "সিনিয়র শিক্ষক", "বাংলা"],
  ["মোস্তফা কামাল", "সিনিয়র শিক্ষক", "ইংরেজি"],
  ["নাজমা আক্তার", "শিক্ষক", "বিজ্ঞান"],
  ["আব্দুল করিম", "শিক্ষক", "তথ্য ও যোগাযোগ প্রযুক্তি"],
  ["ফাতেমা বেগম", "শিক্ষক", "সমাজবিজ্ঞান"],
  ["জাহিদ হাসান", "শিক্ষক", "ইসলাম ও নৈতিক শিক্ষা"],
  ["রুমা দাশ", "শিক্ষক", "শারীরিক শিক্ষা"],
] as const;

const teacherSeedEn = [
  ["Rafiqul Islam", "Assistant Head Teacher", "Mathematics"],
  ["Shahana Parvin", "Senior Teacher", "Bangla"],
  ["Mostafa Kamal", "Senior Teacher", "English"],
  ["Nazma Akter", "Teacher", "Science"],
  ["Abdul Karim", "Teacher", "Information & Communication Technology"],
  ["Fatema Begum", "Teacher", "Social Science"],
  ["Zahid Hasan", "Teacher", "Islam & Moral Education"],
  ["Ruma Dash", "Teacher", "Physical Education"],
] as const;
const classNamesEn: Record<number, string> = {
  6: "Class Six", 7: "Class Seven", 8: "Class Eight", 9: "Class Nine",
  10: "Class Ten", 11: "Class Eleven", 12: "Class Twelve",
};

/** Fallback settings for an empty/unseeded database (never throws). */
export const DEFAULT_SETTINGS: SiteSettings = {
  id: "main",
  schoolName: "CampusMark",
  tagline: "School & College — Futuristic Digital Campus",
  address: "১২৩, কলেজ রোড, চট্টগ্রাম",
  phone: "০১৮০০-০০০০০০",
  email: "info@campusmark.edu",
  principalName: "অধ্যাপক ড. মাহমুদুল হাসান",
  principalMessage:
    "প্রিয় শিক্ষার্থী ও অভিভাবকবৃন্দ, প্রযুক্তি আর মানবিক মূল্যবোধের সমন্বয়ে আমরা গড়ে তুলছি আগামী প্রজন্মের ডিজিটাল ক্যাম্পাস। প্রতিটি শিক্ষার্থীর অগ্রগতি এখন স্বচ্ছ, পরিমাপযোগ্য এবং অভিভাবকের হাতের মুঠোয়।",
  heroTitle: "আগামী প্রজন্মের ডিজিটাল ক্যাম্পাস",
  heroSubtitle:
    "ভর্তি, নোটিস, রেজাল্ট, উপস্থিতি ও ফি — সবকিছু একটাই স্মার্ট প্ল্যাটফর্মে। শিক্ষার্থী, শিক্ষক ও অভিভাবকের জন্য আলাদা নিরাপদ পোর্টাল।",
  tickerText:
    "২০২৭ শিক্ষাবর্ষে ভর্তি চলছে — অনলাইনে আবেদন করুন  •  বার্ষিক পরীক্ষার রুটিন প্রকাশিত হয়েছে  •  ডিসেম্বরের ফি জমা দেওয়ার শেষ তারিখ ৩১ ডিসেম্বর",
  taglineEn: "School & College — Futuristic Digital Campus",
  addressEn: "123, College Road, Chattogram",
  principalNameEn: "Professor Dr. Mahmudul Hasan",
  principalMessageEn:
    "Dear students and guardians, by combining technology with human values we are building the digital campus of the next generation. Every student's progress is now transparent, measurable, and right in the guardian's hand.",
  heroTitleEn: "The Digital Campus of the Next Generation",
  heroSubtitleEn:
    "Admission, notices, results, attendance and fees — everything on one smart platform, with separate secure portals for students, teachers and guardians.",
  tickerTextEn:
    "Admission open for the 2027 academic year — apply online  •  Annual exam routine published  •  Last date to pay December fees: 31 December",
  admissionOpen: true,
  monthlyFeeDefault: 3000,
  statsStudents: 1088,
  statsTeachers: 48,
  statsPassRate: 98,
};

export async function buildSeed(): Promise<SeedCollections> {
  const settings: SiteSettings = { ...DEFAULT_SETTINGS };

  const classes: ClassRoom[] = [
    { id: "cls_6a", name: "ষষ্ঠ শ্রেণি", nameEn: classNamesEn[6], section: "A", level: 6, room: "১০১", classTeacherId: "tch_2" },
    { id: "cls_7a", name: "সপ্তম শ্রেণি", nameEn: classNamesEn[7], section: "A", level: 7, room: "১০২", classTeacherId: "tch_3" },
    { id: "cls_8a", name: "অষ্টম শ্রেণি", nameEn: classNamesEn[8], section: "A", level: 8, room: "২০১", classTeacherId: "tch_4" },
    { id: "cls_9a", name: "নবম শ্রেণি", nameEn: classNamesEn[9], section: "A", level: 9, room: "২০২", classTeacherId: "tch_1" },
    { id: "cls_10a", name: "দশম শ্রেণি", nameEn: classNamesEn[10], section: "A", level: 10, room: "৩০১", classTeacherId: "tch_5" },
    { id: "cls_11a", name: "একাদশ শ্রেণি", nameEn: classNamesEn[11], section: "A", level: 11, room: "৩০২", classTeacherId: "tch_6" },
    { id: "cls_12a", name: "দ্বাদশ শ্রেণি", nameEn: classNamesEn[12], section: "A", level: 12, room: "৩০৩", classTeacherId: "tch_7" },
  ];

  const subjectBase: [string, string, string, string][] = [
    // [id suffix, name, code prefix] — level 9 keeps the original ids
    // (sub_bangla, sub_math, ...) so teacher assignments keep working.
    ["bangla", "বাংলা", "BAN", "Bangla"],
    ["english", "ইংরেজি", "ENG", "English"],
    ["math", "গণিত", "MATH", "Mathematics"],
    ["science", "বিজ্ঞান", "SCI", "Science"],
    ["ict", "তথ্য ও যোগাযোগ প্রযুক্তি", "ICT", "Information & Communication Technology"],
    ["social", "সমাজবিজ্ঞান", "SOC", "Social Science"],
    ["religion", "ইসলাম ও নৈতিক শিক্ষা", "REL", "Islam & Moral Education"],
    ["physical", "শারীরিক শিক্ষা", "PHY", "Physical Education"],
  ];
  const subjects: Subject[] = [];
  for (let level = 6; level <= 12; level++) {
    for (const [suffix, name, code, nameEn] of subjectBase) {
      subjects.push({
        id: level === 9 ? `sub_${suffix}` : `sub_${suffix}_${level}`,
        name, nameEn, code: `${code}-${level}`, classLevel: level,
      });
    }
  }

  const users: User[] = [
    { id: "usr_admin", email: "admin@campusmark.edu", passwordHash: "", name: "CampusMark Admin", nameEn: "CampusMark Admin", role: "ADMIN", phone: "01800000000", avatarUrl: null, isActive: true, tokenVersion: 0, mustChangePassword: false },
  ];
  const teachers: Teacher[] = teacherSeed.map(([name, designation, department], i) => {
    const [nameEn, designationEn, departmentEn] = teacherSeedEn[i];
    const n = i + 1;
    users.push({
      id: `usr_tch_${n}`,
      email: n === 1 ? "teacher@campusmark.edu" : `teacher${n}@campusmark.edu`,
      passwordHash: "", name, nameEn, role: "TEACHER",
      phone: `0181000000${n}`, avatarUrl: null, isActive: true, tokenVersion: 0, mustChangePassword: false,
    });
    return {
      id: `tch_${n}`, userId: `usr_tch_${n}`, employeeId: `EMP-${1000 + n}`,
      designation, designationEn, department, departmentEn, joiningDate: iso(daysAgo(365 * (3 + n))),
      subjectIds: [["sub_math","sub_bangla","sub_english","sub_science","sub_ict","sub_social","sub_religion","sub_physical"][i]],
      classIds: n === 1 ? ["cls_9a", "cls_10a"] : [classes[i % classes.length].id],
    };
  });

  const students: Student[] = [];
  const guardians: Guardian[] = [];
  studentNames.forEach((name, i) => {
    const n = i + 1;
    const spread = [classes[0], classes[1], classes[2], classes[4], classes[5], classes[6]];
    const cls = i < 10 ? classes[3] : spread[(i - 10) % spread.length];
    users.push({
      id: `usr_stu_${n}`,
      email: n === 1 ? "student@campusmark.edu" : `student${n}@campusmark.edu`,
      passwordHash: "", name, nameEn: studentNamesEn[i], role: "STUDENT",
      phone: `019100000${String(n).padStart(2, "0")}`, avatarUrl: null, isActive: true, tokenVersion: 0, mustChangePassword: false,
    });
    users.push({
      id: `usr_grd_${n}`,
      email: n === 1 ? "guardian@campusmark.edu" : `guardian${n}@campusmark.edu`,
      passwordHash: "", name: `${name.split(" ").slice(-1)[0]} পরিবার`,
      nameEn: `${studentNamesEn[i].split(" ").slice(-1)[0]} Family`, role: "GUARDIAN",
      phone: `017100000${String(n).padStart(2, "0")}`, avatarUrl: null, isActive: true, tokenVersion: 0, mustChangePassword: false,
    });
    students.push({
      id: `stu_${n}`, userId: `usr_stu_${n}`, studentCode: `STU-${1000 + n}`,
      rollNo: (i % 10) + 1, regNo: `REG-2026-${1000 + n}`,
      classId: cls.id, section: cls.section,
      bloodGroup: ["A+", "B+", "O+", "AB+"][i % 4],
      dateOfBirth: iso(new Date(2011, i % 12, (i % 27) + 1)),
      guardianName: `অভিভাবক ${n}`, guardianNameEn: `Guardian ${n}`, guardianPhone: `017100000${String(n).padStart(2, "0")}`,
      address: "চট্টগ্রাম", addressEn: "Chattogram", photoUrl: null, lastPromotedYear: null,
    });
    guardians.push({ id: `grd_${n}`, userId: `usr_grd_${n}`, studentId: `stu_${n}`, relation: i % 2 ? "মা" : "বাবা", relationEn: i % 2 ? "Mother" : "Father" });
  });

  const attendance: Attendance[] = [];
  let attSeq = 0;
  for (let d = 20; d >= 1; d--) {
    const date = daysAgo(d);
    if (date.getDay() === 5) continue; // Friday weekend
    for (const stu of students.slice(0, 10)) {
      attSeq++;
      const absent = (attSeq * 7) % 23 === 0;
      const late = !absent && (attSeq * 5) % 17 === 0;
      attendance.push({
        id: `att_${attSeq}`, studentId: stu.id,
        date: date.toISOString().slice(0, 10),
        status: absent ? "ABSENT" : late ? "LATE" : "PRESENT",
        markedById: "usr_tch_1", note: null,
      });
    }
  }

  const exams: Exam[] = [
    { id: "exam_mid", name: "অর্ধবার্ষিক পরীক্ষা", nameEn: "Half-Yearly Examination", term: "Midterm", termEn: "Midterm", year: 2026 },
    { id: "exam_final", name: "বার্ষিক পরীক্ষা", nameEn: "Annual Examination", term: "Final", termEn: "Final", year: 2026 },
  ];
  const results: ResultRow[] = [];
  let resSeq = 0;
  for (const exam of exams) {
    for (const stu of students.slice(0, 10)) {
      subjects.filter((x) => x.classLevel === 9).slice(0, 6).forEach((sub, si) => {
        resSeq++;
        const base = exam.id === "exam_mid" ? 62 : 70;
        const marks = Math.min(98, base + ((resSeq * 13 + si * 7) % 30));
        const g = gradeFor(marks);
        results.push({
          id: `res_${resSeq}`, studentId: stu.id, examId: exam.id,
          subjectId: sub.id, marks, grade: g.grade, gpa: g.gpa,
        });
      });
    }
  }

  const now = new Date();
  const invoices: FeeInvoice[] = [];
  let invSeq = 0;
  for (const stu of students.slice(0, 10)) {
    for (let back = 2; back >= 0; back--) {
      const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
      invSeq++;
      const isCurrent = back === 0;
      const paid = !isCurrent || stu.id !== "stu_1";
      invoices.push({
        id: `inv_${invSeq}`, studentId: stu.id,
        month: d.getMonth() + 1, year: d.getFullYear(),
        amount: 3000, discount: stu.id === "stu_2" ? 500 : 0,
        dueDate: iso(new Date(d.getFullYear(), d.getMonth(), 28)),
        status: paid ? "PAID" : "DUE",
        paidAt: paid ? iso(new Date(d.getFullYear(), d.getMonth(), 10)) : null,
        trxId: paid ? `SIMSEED${invSeq}` : null,
        method: paid ? "bkash" : null,
      });
    }
  }

  const notices: Notice[] = [
    { id: "ntc_1", title: "২০২৭ শিক্ষাবর্ষে ভর্তি বিজ্ঞপ্তি", titleEn: "Admission Notice for the 2027 Academic Year", body: "ষষ্ঠ থেকে একাদশ শ্রেণিতে সীমিত আসনে ভর্তি চলছে। অনলাইনে আবেদন করে ট্র্যাকিং আইডি দিয়ে আবেদনের অবস্থা জানুন। ভর্তি পরীক্ষা আগামী মাসের প্রথম শুক্রবার সকাল ১০টায়।", bodyEn: "Admission is open for limited seats from Class Six to Class Eleven. Apply online and track your application with the tracking ID. The admission test will be held on the first Friday of next month at 10:00 AM.", category: "ADMISSION", pinned: true, fileName: null, publishedAt: iso(daysAgo(2)) },
    { id: "ntc_2", title: "বার্ষিক পরীক্ষার রুটিন প্রকাশ", titleEn: "Annual Exam Routine Published", body: "বার্ষিক পরীক্ষা আগামী সপ্তাহ থেকে শুরু হবে। প্রতিদিন সকাল ১০টা থেকে দুপুর ১টা পর্যন্ত পরীক্ষা চলবে। শিক্ষার্থীদের প্রবেশপত্র সংগ্রহের জন্য শ্রেণি শিক্ষকের সঙ্গে যোগাযোগ করতে বলা হলো।", bodyEn: "The annual examination starts next week. Exams will run daily from 10:00 AM to 1:00 PM. Students are asked to contact their class teacher to collect the admit card.", category: "EXAM", pinned: true, fileName: "exam-routine.pdf", publishedAt: iso(daysAgo(4)) },
    { id: "ntc_3", title: "শীতকালীন ছুটির বিজ্ঞপ্তি", titleEn: "Winter Vacation Notice", body: "শীতকালীন ছুটি উপলক্ষে আগামী ২৫ ডিসেম্বর থেকে ১ জানুয়ারি পর্যন্ত প্রতিষ্ঠান বন্ধ থাকবে। ২ জানুয়ারি থেকে যথারীতি ক্লাস চলবে।", bodyEn: "The institution will remain closed for winter vacation from 25 December to 1 January. Classes will resume as usual from 2 January.", category: "HOLIDAY", pinned: false, fileName: null, publishedAt: iso(daysAgo(6)) },
    { id: "ntc_4", title: "বিজ্ঞান মেলা ২০২৭", titleEn: "Science Fair 2027", body: "বার্ষিক বিজ্ঞান মেলায় অংশগ্রহণে আগ্রহী শিক্ষার্থীদের প্রকল্পের প্রস্তাবনা বিজ্ঞান বিভাগে জমা দিতে বলা হলো। সেরা তিনটি প্রকল্প জাতীয় পর্যায়ে পাঠানো হবে।", bodyEn: "Students interested in the annual science fair are asked to submit project proposals to the Science department. The best three projects will be sent to the national level.", category: "EVENT", pinned: false, fileName: null, publishedAt: iso(daysAgo(8)) },
    { id: "ntc_5", title: "মাসিক ফি জমা দেওয়ার শেষ তারিখ", titleEn: "Last Date for Monthly Fee Payment", body: "চলতি মাসের ফি অনলাইনে বিকাশ/নগদ/কার্ডের মাধ্যমে অথবা অফিসে জমা দেওয়া যাবে। বিলম্ব ফি এড়াতে মাসের ২৮ তারিখের মধ্যে পরিশোধ করুন।", bodyEn: "This month's fee can be paid online via bKash/Nagad/card or at the office. Please pay by the 28th of the month to avoid a late fee.", category: "GENERAL", pinned: false, fileName: null, publishedAt: iso(daysAgo(10)) },
    { id: "ntc_6", title: "অভিভাবক সভা", titleEn: "Guardians' Meeting", body: "নবম ও দশম শ্রেণির অভিভাবক সভা আগামী শনিবার সকাল ১১টায় অডিটোরিয়ামে অনুষ্ঠিত হবে। সকল অভিভাবককে উপস্থিত থাকার অনুরোধ করা হলো।", bodyEn: "The guardians' meeting for Class Nine and Class Ten will be held next Saturday at 11:00 AM in the auditorium. All guardians are requested to attend.", category: "EVENT", pinned: false, fileName: null, publishedAt: iso(daysAgo(12)) },
  ];

  const gallery: GalleryItem[] = [
    ["বিজ্ঞান মেলা", "Science Fair", "ইভেন্ট", "Events", "/gallery/science.svg"],
    ["বার্ষিক ক্রীড়া প্রতিযোগিতা", "Annual Sports Competition", "খেলাধুলা", "Sports", "/gallery/sports.svg"],
    ["কম্পিউটার ল্যাব", "Computer Lab", "ক্যাম্পাস", "Campus", "/gallery/lab.svg"],
    ["লাইব্রেরি", "Library", "ক্যাম্পাস", "Campus", "/gallery/library.svg"],
    ["সাংস্কৃতিক অনুষ্ঠান", "Cultural Programme", "ইভেন্ট", "Events", "/gallery/culture.svg"],
    ["রোবোটিক্স ক্লাব", "Robotics Club", "ক্লাব", "Clubs", "/gallery/robotics.svg"],
    ["খেলার মাঠ", "Playground", "খেলাধুলা", "Sports", "/gallery/field.svg"],
    ["পুরস্কার বিতরণী", "Prize-Giving Ceremony", "ইভেন্ট", "Events", "/gallery/award.svg"],
  ].map(([title, titleEn, album, albumEn, imageUrl], i) => ({
    id: `gal_${i + 1}`, title, titleEn, album, albumEn, imageUrl, kind: "image",
  }));

  const events: SchoolEvent[] = [
    { id: "evt_1", title: "ভর্তি পরীক্ষা", titleEn: "Admission Test", description: "ষষ্ঠ–একাদশ শ্রেণির ভর্তি পরীক্ষা। প্রবেশপত্র সঙ্গে আনতে হবে।", descriptionEn: "Admission test for Class Six to Class Eleven. Bring your admit card.", startsAt: iso(daysAhead(12)), location: "মূল ভবন", locationEn: "Main Building" },
    { id: "evt_2", title: "বিজ্ঞান মেলা", titleEn: "Science Fair", description: "শিক্ষার্থীদের প্রকল্প প্রদর্শনী ও মূল্যায়ন।", descriptionEn: "Student project exhibition and evaluation.", startsAt: iso(daysAhead(20)), location: "অডিটোরিয়াম", locationEn: "Auditorium" },
    { id: "evt_3", title: "বার্ষিক ক্রীড়া প্রতিযোগিতা", titleEn: "Annual Sports Competition", description: "আন্তঃশ্রেণি ক্রীড়া প্রতিযোগিতার ফাইনাল।", descriptionEn: "Finals of the inter-class sports competition.", startsAt: iso(daysAhead(28)), location: "খেলার মাঠ", locationEn: "Playground" },
  ];

  const assignments: Assignment[] = [
    { id: "asg_1", title: "গণিত: ত্রিকোণমিতি অনুশীলনী ৮.১", titleEn: "Mathematics: Trigonometry Exercise 8.1", description: "অনুশীলনী ৮.১-এর ১–১০ নম্বর অঙ্ক খাতায় করে ছবি/লেখা জমা দাও।", descriptionEn: "Solve problems 1-10 of Exercise 8.1 in your notebook and submit a photo or write-up.", classId: "cls_9a", subjectId: "sub_math", teacherId: "tch_1", dueAt: iso(daysAhead(4)), materialName: "trigonometry-notes.pdf", createdAt: iso(daysAgo(2)) },
    { id: "asg_2", title: "বাংলা: রচনা — আমার প্রিয় বই", titleEn: "Bangla: Essay — My Favourite Book", description: "৩০০ শব্দের মধ্যে রচনা লিখে জমা দাও।", descriptionEn: "Write and submit an essay within 300 words.", classId: "cls_9a", subjectId: "sub_bangla", teacherId: "tch_2", dueAt: iso(daysAhead(6)), materialName: null, createdAt: iso(daysAgo(3)) },
    { id: "asg_3", title: "ICT: HTML দিয়ে ওয়েবপেজ", titleEn: "ICT: A Web Page with HTML", description: "নিজের পরিচিতি দিয়ে একটি HTML পেজ তৈরি করে কোড জমা দাও।", descriptionEn: "Create an HTML page introducing yourself and submit the code.", classId: "cls_9a", subjectId: "sub_ict", teacherId: "tch_5", dueAt: iso(daysAhead(8)), materialName: "html-guide.pdf", createdAt: iso(daysAgo(1)) },
  ];
  const submissions: Submission[] = [
    { id: "subm_1", assignmentId: "asg_1", studentId: "stu_2", content: "অনুশীলনীর সব অঙ্ক সম্পন্ন করেছি।", contentEn: "I have completed all the exercises.", feedback: "খুব ভালো হয়েছে, ৯ নম্বর অঙ্কটা আবার দেখো।", feedbackEn: "Very well done — take another look at problem 9.", grade: "A", submittedAt: iso(daysAgo(1)) },
  ];

  const libraryLoans: LibraryLoan[] = [
    { id: "lib_1", studentId: "stu_1", bookTitle: "পথের পাঁচালী — বিভূতিভূষণ বন্দ্যোপাধ্যায়", bookTitleEn: "Pather Panchali — Bibhutibhushan Bandyopadhyay", borrowedAt: iso(daysAgo(6)), dueAt: iso(daysAhead(8)), returnedAt: null },
    { id: "lib_2", studentId: "stu_1", bookTitle: "আমার বন্ধু রাশেদ — মুহম্মদ জাফর ইকবাল", bookTitleEn: "Amar Bondhu Rashed — Muhammed Zafar Iqbal", borrowedAt: iso(daysAgo(30)), dueAt: iso(daysAgo(16)), returnedAt: iso(daysAgo(18)) },
  ];

  const admissions: Admission[] = [
    { id: "adm_1", trackingId: "ADM-2026-8K2P", applicantName: "সাবরিনা ইয়াসমিন", applicantNameEn: "Sabrina Yasmin", classApplied: "নবম শ্রেণি", classAppliedEn: "Class Nine", guardianName: "মো. সেলিম উদ্দিন", guardianNameEn: "Md. Selim Uddin", guardianPhone: "01812345678", email: "selim@example.com", dateOfBirth: iso(new Date(2012, 4, 12)), previousSchool: "চট্টগ্রাম সরকারি উচ্চ বিদ্যালয়", previousSchoolEn: "Chattogram Government High School", previousResult: "GPA 5.00", photoName: "photo.jpg", paymentStatus: "PAID", status: "PENDING", studentId: null, createdAt: iso(daysAgo(1)) },
    { id: "adm_2", trackingId: "ADM-2026-3M7Q", applicantName: "রিয়াদ হাসান", applicantNameEn: "Riyad Hasan", classApplied: "ষষ্ঠ শ্রেণি", classAppliedEn: "Class Six", guardianName: "শিরিন আক্তার", guardianNameEn: "Shirin Akter", guardianPhone: "01912345678", email: "shirin@example.com", dateOfBirth: iso(new Date(2014, 8, 3)), previousSchool: "প্রাথমিক বিদ্যালয়", previousSchoolEn: "Primary School", previousResult: "A+", photoName: null, paymentStatus: "PAID", status: "SHORTLISTED", studentId: null, createdAt: iso(daysAgo(3)) },
  ];

  // Hash each user's demo password independently (unique salt per user).
  // Cost 8: these are public demo passwords and 41 cost-10 hashes would
  // make demo cold-start take ~6s; real accounts use cost 10.
  const demoPassword: Record<User["role"], string> = {
    ADMIN: "admin123", TEACHER: "teacher123",
    STUDENT: "student123", GUARDIAN: "guardian123",
  };
  await Promise.all(users.map(async (u) => {
    u.passwordHash = await bcrypt.hash(demoPassword[u.role], 8);
  }));

  return {
    settings, users, classes, subjects, students, teachers, guardians,
    attendance, exams, results, invoices, admissions, notices, gallery, events,
    assignments, submissions, libraryLoans,
    leaveRequests: [
      { id: "lev_1", userId: "usr_stu_3", role: "STUDENT", fromDate: iso(daysAhead(2)), toDate: iso(daysAhead(3)), reason: "পারিবারিক অনুষ্ঠান", reasonEn: "Family event", status: "PENDING", createdAt: iso(daysAgo(1)) },
    ],
    profileRequests: [],
    messages: [
      { id: "msg_1", name: "কামরুল হাসান", nameEn: "Kamrul Hasan", email: "kamrul@example.com", phone: "01612345678", subject: "ভর্তি সংক্রান্ত জিজ্ঞাসা", subjectEn: "Admission enquiry", body: "একাদশ শ্রেণিতে বিজ্ঞান বিভাগে আসন খালি আছে কিনা জানতে চাই।", bodyEn: "I would like to know whether seats are available in Class Eleven, Science group.", isRead: false, createdAt: iso(daysAgo(1)) },
    ],
    notifications: [
      { id: "notif_1", userId: "usr_grd_1", title: "ফি বকেয়া স্মরণিকা", titleEn: "Fee due reminder", body: "চলতি মাসের ফি এখনো বকেয়া আছে। অনলাইনে পরিশোধ করা যাবে।", bodyEn: "This month's fee is still outstanding. It can be paid online.", isRead: false, createdAt: iso(daysAgo(1)) },
    ],
    auditLogs: [
      { id: "aud_1", actorId: "usr_admin", actorName: "CampusMark Admin", actorNameEn: "CampusMark Admin", action: "SEED", entity: "System", entityId: null, detail: "Demo data initialised", detailEn: "Demo data initialised", createdAt: iso(daysAgo(1)) },
    ],
  };
}

/**
 * English fields for seeded rows, keyed by model + id. Used to fill only
 * empty *En columns on databases seeded before these fields existed;
 * admin-entered English is never overwritten.
 */
export const SEED_ENGLISH_PATCHES: Record<string, Record<string, Record<string, string>>> = {
  notice: Object.fromEntries([
    ["ntc_1", { titleEn: "Admission Notice for the 2027 Academic Year", bodyEn: "Admission is open for limited seats from Class Six to Class Eleven. Apply online and track your application with the tracking ID. The admission test will be held on the first Friday of next month at 10:00 AM." }],
    ["ntc_2", { titleEn: "Annual Exam Routine Published", bodyEn: "The annual examination starts next week. Exams will run daily from 10:00 AM to 1:00 PM. Students are asked to contact their class teacher to collect the admit card." }],
    ["ntc_3", { titleEn: "Winter Vacation Notice", bodyEn: "The institution will remain closed for winter vacation from 25 December to 1 January. Classes will resume as usual from 2 January." }],
    ["ntc_4", { titleEn: "Science Fair 2027", bodyEn: "Students interested in the annual science fair are asked to submit project proposals to the Science department. The best three projects will be sent to the national level." }],
    ["ntc_5", { titleEn: "Last Date for Monthly Fee Payment", bodyEn: "This month's fee can be paid online via bKash/Nagad/card or at the office. Please pay by the 28th of the month to avoid a late fee." }],
    ["ntc_6", { titleEn: "Guardians' Meeting", bodyEn: "The guardians' meeting for Class Nine and Class Ten will be held next Saturday at 11:00 AM in the auditorium. All guardians are requested to attend." }],
  ]),
  galleryItem: Object.fromEntries([
    ["gal_1", { titleEn: "Science Fair", albumEn: "Events" }],
    ["gal_2", { titleEn: "Annual Sports Competition", albumEn: "Sports" }],
    ["gal_3", { titleEn: "Computer Lab", albumEn: "Campus" }],
    ["gal_4", { titleEn: "Library", albumEn: "Campus" }],
    ["gal_5", { titleEn: "Cultural Programme", albumEn: "Events" }],
    ["gal_6", { titleEn: "Robotics Club", albumEn: "Clubs" }],
    ["gal_7", { titleEn: "Playground", albumEn: "Sports" }],
    ["gal_8", { titleEn: "Prize-Giving Ceremony", albumEn: "Events" }],
  ]),
  event: Object.fromEntries([
    ["evt_1", { titleEn: "Admission Test", descriptionEn: "Admission test for Class Six to Class Eleven. Bring your admit card.", locationEn: "Main Building" }],
    ["evt_2", { titleEn: "Science Fair", descriptionEn: "Student project exhibition and evaluation.", locationEn: "Auditorium" }],
    ["evt_3", { titleEn: "Annual Sports Competition", descriptionEn: "Finals of the inter-class sports competition.", locationEn: "Playground" }],
  ]),
  assignment: Object.fromEntries([
    ["asg_1", { titleEn: "Mathematics: Trigonometry Exercise 8.1", descriptionEn: "Solve problems 1-10 of Exercise 8.1 in your notebook and submit a photo or write-up." }],
    ["asg_2", { titleEn: "Bangla: Essay — My Favourite Book", descriptionEn: "Write and submit an essay within 300 words." }],
    ["asg_3", { titleEn: "ICT: A Web Page with HTML", descriptionEn: "Create an HTML page introducing yourself and submit the code." }],
  ]),
  exam: {
    exam_mid: { nameEn: "Half-Yearly Examination", termEn: "Midterm" },
    exam_final: { nameEn: "Annual Examination", termEn: "Final" },
  },
  libraryLoan: {
    lib_1: { bookTitleEn: "Pather Panchali — Bibhutibhushan Bandyopadhyay" },
    lib_2: { bookTitleEn: "Amar Bondhu Rashed — Muhammed Zafar Iqbal" },
  },
};
