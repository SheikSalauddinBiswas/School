# Architecture — CampusMark Digital Campus

## Layers
- **Presentation**: Next.js App Router. Server Components by default;
  Client Components only for forms, theme, Ctrl+K palette, chatbot,
  charts, flip ID card, gallery lightbox.
- **Routing**: real file-system routes for every public page and portal
  screen (no hash routing). Route groups `(public)` and `(portal)` give
  each area its own layout/chrome without affecting URLs.
- **API**: REST route handlers under `app/api/*`, zod-validated, calm
  error JSON `{ ok:false, error:{ code, message } }`, audit log on writes.
- **Auth**: bcrypt + signed JWT in httpOnly cookie (jose). Middleware
  guards `/portal/*` by role segment; every API route re-checks role and
  record ownership. Login rate limit + 5-attempt/15-minute lockout.
- **Data**: repository interface `lib/store.ts`.
  - `PrismaStore` → PostgreSQL (Neon), relational schema in
    `prisma/schema.prisma`, migrations in `prisma/migrations/`.
  - `MemoryStore` → seeded demo data when `DATABASE_URL` is absent;
    `/api/health` and the portal header label demo mode honestly.
  - One seed builder (`lib/seed-data.ts`) feeds both, so demo and
    production start from identical data.
- **Payments**: `lib/payments.ts` adapter boundary. Simulated adapter
  shipped; real bKash/SSLCommerz/Nagad adapter implements the same
  interface and verifies IPN signatures server-side before marking paid.

## Data model (blueprint)
User, Student, Teacher (+ TeacherSubject/TeacherClass joins), Guardian,
ClassRoom, Subject, Attendance (unique student+date), Exam, Result
(unique student+exam+subject, grade/GPA computed server-side), FeeInvoice
(unique student+month+year), Payment (unique trxId), Admission (unique
trackingId), Notice, GalleryItem, Event, Assignment, Submission (unique
assignment+student), LibraryLoan, LeaveRequest, ProfileChangeRequest,
Message, Notification, AuditLog, SiteSettings. Indexes on the searches the
app actually runs (class, status, date, category+publishedAt, ...).

## Key flows
- Admission: 6-step form → POST /api/admissions (simulated fee) →
  tracking ID → guardian tracks with phone verification → Admin approves
  → login user + student record + temporary password created → audit.
- Attendance: teacher (own class only) → upsert per student+date →
  student/guardian views + guardian notification record for absences.
- Marks: teacher (own subject only, CSV import supported) → server
  computes grade/GPA → student marksheet (print/PDF).
- Fees: invoice → simulated gateway with idempotency key → payment row +
  invoice PAID + QR receipt; retries cannot double-charge.
- CMS: admin notices/gallery/events/settings appear on the public site
  immediately (server-rendered from the store).

## Deployment
Vercel + Neon. `npm run vercel-build` = prisma generate → migrate deploy
(only with DATABASE_URL) → next build. Env: DATABASE_URL (Neon Storage),
AUTH_SECRET (required for real data), NEXT_PUBLIC_SITE_URL (optional).
