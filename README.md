# CampusMark — Futuristic School & College Management Web App

A futuristic digital-campus web app for a school/college: public website plus
**Student, Teacher, Guardian and Admin portals**, built from the client's
blueprint with a Neo-Glass / Cyber-Academic design system. Mobile-first,
Bangla-first UI, installable PWA shell, deployable on **Vercel + Neon**
(same proven standalone pattern as MasterKhata).

> **Demo status:** this repository ships with realistic demo data and demo
> logins so the client can test every portal. The institution name
> **CampusMark** is a sample — rename it (and the logo) from
> **Admin → CMS → Homepage ও প্রতিষ্ঠানের তথ্য** once the client's own
> name/logo are known. Payment gateway and SMS are **simulated** in this
> version and labelled as such in the UI — no real money moves.

Design & Developed by **Dhara Dev**.

---

## Features

### Public website
- Live announcement ticker, interactive hero with holographic cards
  (mouse parallax), bento-grid campus stats, event countdown
- **Ctrl+K command palette** — jump to notices, teachers, results, fees
- Scroll-telling history timeline, principal's message, top students,
  event calendar
- About (mission/vision, governing body, facilities)
- Academics — classes/sections, syllabus download, class & exam routines,
  teacher directory with department filter + search
- Digital Notice Board — category filter (পরীক্ষা/ছুটি/ভর্তি/ইভেন্ট),
  search, read + print/PDF
- Media Gallery — albums, masonry layout, lightbox, video-tour slot
- **Online Admission** — 6-step smart form (personal → guardian →
  previous result → photo upload → payment → admit card print) with
  tracking ID and application-status lookup
- Contact — map link, hotline, message form (saved to Admin inbox)
- AI Campus Assistant chatbot (rule-based, answers from app data:
  admission, fees, routine, exams, notices, contact)
- Dark **Deep Midnight Glass** / light **Frosted Pearl** dual theme,
  glassmorphism, aurora + grid backdrop, magnetic buttons,
  skeleton loading, mobile bottom-dock navigation

### Student portal
- Dashboard (today's classes, attendance %, GPA, due-fee alert, notices)
- Weekly routine, attendance chart + recent record
- Results per term with GPA analysis graph (vs previous term) and
  printable marksheet
- Monthly fee invoices, bKash/Nagad/Card payment flow (simulated),
  QR-coded digital money receipt (print/PDF)
- Homework submission with teacher feedback, study materials,
  library book tracking, leave application
- **3D flip digital ID card** (tap to flip: photo/roll ↔ QR + emergency)
- Profile edit (photo/phone/address/password); sensitive-field changes
  (roll/class/date of birth) via Admin-approval request

### Teacher portal
- Digital attendance (Present/Late/Absent) in under a minute — reflects
  instantly in Student and Guardian views; absent students generate a
  guardian notification record
- Marks entry with automatic grade/GPA calculation and **CSV import**
  (`roll,marks` per line)
- Assignment creation, submission review with feedback + marks
- Study-material publishing, own class schedule, profile, leave application

### Guardian portal
- Child overview: attendance, latest GPA, due fees, notifications
- Attendance, results + marksheet, fee payment + receipt, notices

### Admin panel (Super Admin)
- Analytics dashboard — students, teachers, fee collection vs due,
  today's attendance, 6-month collection chart, class-wise chart
- Admission approval — shortlist/approve/reject; approving auto-creates
  the student record **and** a student login (temporary password shown)
- Student/teacher management, discount & scholarship fields, promotion
  (whole class to next class), class/section/subject management
- Finance — fee setup (school/college/admission), monthly invoice
  generation, offline cash payment verification, income/expense entry,
  printable monthly income–expense report
- CMS — publish notices, add gallery photos, create events, edit
  homepage/institution info without code
- Approvals — leave applications, profile-change requests
- Contact-message inbox, full **audit log**, JSON backup export/restore

### Data model (per blueprint)
`Users, Students, Teachers, Classes, Subjects, Attendance, Results,
FeeInvoices, Admissions, Notices, Gallery` (+ events, assignments,
submissions, materials, library, leaves, messages, notifications,
expenses, profile requests, audit). Role-based access: each role only
sees its own portal. Passwords are stored as SHA-256 hashes, never
shown in plain text.

---

## Demo logins

Shown on the login screen too — one click to enter each portal:

| Role     | Email                    | Password      |
|----------|--------------------------|---------------|
| Admin    | `admin@campusmark.edu`   | `admin123`    |
| Teacher  | `teacher@campusmark.edu` | `teacher123`  |
| Student  | `student@campusmark.edu` | `student123`  |
| Guardian | `guardian@campusmark.edu`| `guardian123` |

⚠️ Change/remove these before any real client data goes in.

---

## Run locally

No build step. Any static server works (cloud sync simply stays off
without the API, data persists in `localStorage`):

```bash
npm run dev          # python3 -m http.server 5173
# open http://localhost:5173
npm run check        # JS syntax checks
```

## Deploy on Vercel + Neon (shared cloud data)

1. In Vercel: **Add New → Project → Import** this GitHub repository
   (`SheikSalauddinBiswas/School`). Framework preset: **Other**;
   no build command, output is the repo root.
2. In the Vercel project: **Storage → Create Database → Neon** (free
   tier) and connect it to the project. This injects the
   **`DATABASE_URL`** environment variable automatically.
   (Aliases `DATABASE_URL_UNPOOLED`, `POSTGRES_URL`,
   `POSTGRES_URL_NON_POOLING`, `POSTGRES_PRISMA_URL` are also accepted.)
3. **Redeploy** the project so the function picks up the env var.
4. Open the site: the first visit seeds demo data into Neon; from then
   on every device shares the same data. The portal header shows
   “☁ Cloud connected”.

Until step 2 is done the site still works — each device keeps its own
data in `localStorage` (“📱 This device (demo)” in the portal header).

### How sync works
- `GET /api/state` loads the whole school state JSON from Neon
  (single-row `school_state` table, created automatically).
- `PUT /api/state` saves with a monotonic `revision`; the client sends
  `expectedVersion` = the revision it loaded. If another device saved
  first, the save is rejected `409` and nothing is overwritten — the
  client reloads the latest data and asks the user to retry.
  **No silent overwrite of attendance, marks or fees.**
- No database configured → API answers `503 database_not_configured`
  and the client calmly uses its local fallback.

## Project structure

```
index.html              App shell (ticker, navbar, dock, chatbot, palette)
css/styles.css          Neo-Glass design system (dual theme)
js/app.js               Whole app: seed data, sync, public site, 4 portals
api/state.js            Vercel serverless route (GET/PUT state)
api/_stateCore.js       Version-checked state handler (unit-testable)
api/_db.js              Neon connection (accepts all env aliases)
assets/icon.svg         App icon / favicon
manifest.webmanifest    PWA manifest
vercel.json             Security/cache headers
docs/ARCHITECTURE.md    Architecture summary
docs/UI-UX.md           UI/UX summary (full file: 16-page PDF)
```

## Honest limitations (before real client launch)

- **Payments are simulated.** bKash/Nagad/Card flows and receipts are
  complete in the UI, but no gateway is connected and no money moves.
  Production needs the client's merchant account
  (bKash PGW / Nagad / SSLCommerz / ShurjoPay) plus server-side
  callback verification.
- **SMS/email are simulated.** Absence alerts and admission decisions
  create notification records in-app; real SMS/email sending needs a
  provider account and server-side sending.
- **Auth hardening needed before real student data.** This demo keeps
  the whole state in one JSON document served by `/api/state` and does
  role checks in the client (passwords hashed). Before storing real
  student/guardian data, move to server-side authentication (JWT +
  bcrypt + RBAC per the blueprint), per-role API authorization, and
  split tables (PostgreSQL + Prisma) so a browser never receives other
  students' records.
- **File storage:** photos are compressed in-browser and kept in state
  (fine for demo scale). Production should use Cloudinary/S3/R2 for
  gallery, student photos and notice PDFs.
- Demo data (students, results, fees) is sample content — replace via
  Admin panel, or restore a clean backup, before handover.

## Roadmap (blueprint phases)

1. ✅ Design system + public frontend + portals (this repo)
2. Client branding (name/logo), real content, domain
3. Server auth (JWT/RBAC) + relational tables
4. Real payment gateway + SMS/email provider
5. File storage (Cloudinary/R2), security review, launch
