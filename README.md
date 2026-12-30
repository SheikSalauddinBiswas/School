# CampusMark School & College — Futuristic Digital Campus

A production-shaped school/college management web app: public website,
online admission, notice board, gallery, and Student / Teacher / Guardian /
Admin portals with attendance, results & GPA, fee payment, assignments,
library, leave, CMS, analytics and audit log.

Design & Developed by **Dhara Dev**. Sample institution name "CampusMark"
is editable from Admin → CMS once the client's real name/logo are known.

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) + React 19 + TypeScript (strict) |
| Styling | Tailwind CSS v4 + design tokens (`app/globals.css`) |
| Database | PostgreSQL (Neon) via Prisma ORM — relational schema + migrations |
| Auth | Server-side login, bcrypt password hashes, signed httpOnly cookie session (jose), role-based access in middleware **and** per-record checks in every API route |
| Validation | Zod on every API input |
| Payments | Gateway adapter boundary (`lib/payments.ts`) — simulated adapter shipped; bKash/SSLCommerz/Nagad plug in behind the same interface |
| Hosting | Vercel (framework auto-detected) |

## Architecture

```
Browser ──► Next.js App Router
              ├─ Server Components (public pages + portals, real routes)
              ├─ Client Components (forms, theme, Ctrl+K palette, chatbot)
              ├─ API Routes (/api/*, zod-validated, audit-logged writes)
              └─ Middleware (session + role guard for /portal/*)
                        │
                   lib/store.ts  (repository interface)
                    ├─ PrismaStore ──► PostgreSQL (Neon)   [DATABASE_URL set]
                    └─ MemoryStore ──► seeded demo data    [no DATABASE_URL]
```

**Demo mode:** if `DATABASE_URL` is not set, the app runs on seeded
in-memory demo data so the client presentation works immediately.
`/api/health` reports this honestly (`database: "demo"`), the portal header
shows "ডেমো মোড", and data resets on server restart. With Neon connected,
demo data/accounts, one-click demo logins and the simulated payment
gateway stay **off** unless `DEMO_MODE=true` is set — use that only for the
client-demo deployment, and remove it (plus change demo passwords) before
real student data. In production database mode a strong `AUTH_SECRET`
(>=32 chars) is required; the app refuses to sign sessions without it.

## Routes

Public: `/` `/about` `/academics` `/academics/teachers` `/notices`
`/notices/[id]` `/gallery` `/admission` `/admission/track` `/contact` `/login`

Portal: `/portal` (redirects by role) · `/portal/student` (+ `/results`
`/fees` `/id-card` `/assignments` `/leave`) · `/portal/teacher`
(+ `/attendance` `/marks` `/assignments` `/leave`) · `/portal/guardian` ·
`/portal/admin` (+ `/admissions` `/students` `/teachers` `/finance` `/cms`
`/audit`)

API: `/api/health` `/api/auth/*` `/api/search` `/api/chat` `/api/notices`
`/api/admissions` `/api/admissions/track` `/api/contact` `/api/attendance`
`/api/marks` `/api/fees/pay` `/api/assignments` `/api/leave` `/api/profile`
`/api/admin/*`

## Demo logins (change/remove before real data)

| Role | Email | Password |
|---|---|---|
| Admin | admin@campusmark.edu | admin123 |
| Teacher | teacher@campusmark.edu | teacher123 |
| Student | student@campusmark.edu | student123 |
| Guardian | guardian@campusmark.edu | guardian123 |

The login page shows one-click demo cards for phone testing.
**Before entering real student data:** change these passwords (in-app
password change exists), set a strong `AUTH_SECRET`, and connect Neon.

## Local setup

```bash
npm install
cp .env.example .env        # set DATABASE_URL + AUTH_SECRET (optional for demo mode)
npm run db:generate
npm run db:migrate          # only when DATABASE_URL is set
npm run db:seed             # idempotent demo seed
npm run dev                 # http://localhost:3000
```

Without `DATABASE_URL`, `npm run dev` works immediately in demo mode.

## Deploy on Vercel + Neon

1. Import this repository in Vercel — framework preset **Next.js** is
   auto-detected. Build command: `npm run vercel-build`
   (generates Prisma client, runs `prisma migrate deploy` only when
   `DATABASE_URL` is present, then `next build`).
2. **Storage → Neon**: create/connect a Neon database. Vercel injects
   `DATABASE_URL` automatically.
3. **Settings → Environment Variables**: add `AUTH_SECRET`
   (long random value >=32 chars, e.g. `openssl rand -base64 48`) and,
   for the client-demo deployment, `DEMO_MODE=true` (seeds demo data +
   demo logins + simulated payments into Neon). Optionally
   `NEXT_PUBLIC_SITE_URL` with the final domain.
   For serverless speed, prefer Neon's **pooled** connection string
   (the `-pooler` host Vercel injects) so each function instance reuses
   PgBouncer connections instead of opening new ones per request.
4. **Redeploy** after adding variables. First request seeds demo data if
   the database is empty; `/api/health` should then report
   `database: "connected"` and the portal header "Cloud connected".

## Verify

```bash
npm run typecheck
npm run lint
npm test          # vitest: grades/GPA, payments, validation, auth, seed
npm run build     # prisma generate + next build
```

## Security notes

- Passwords are bcrypt-hashed; sessions are signed, httpOnly, SameSite=Lax,
  Secure in production. Login has rate limiting + 5-attempt/15-minute lockout.
- Every API route re-checks role **and record ownership** (student = own
  data, guardian = own child, teacher = own classes/subjects).
- Admission tracking requires the guardian phone number, not just the ID.
- Fee payment is idempotent (idempotency key → deterministic transaction);
  duplicate payments cannot double-charge an invoice.
- Writes are audit-logged (Admin → Audit). Security headers are set in
  `next.config.ts`. Secrets live only in environment variables.

## Honest limitations

- **Payment gateway is simulated** (labelled in the UI): no real money
  moves until merchant credentials for bKash/SSLCommerz/Nagad are added
  behind `lib/payments.ts`.
- **SMS/email notifications** are recorded in-app (guardian notification
  records); no SMS provider is connected yet.
- Demo credentials and demo data must be replaced before real use.
- Photo upload stores the file name only in this version; connect object
  storage (Cloudinary/S3/R2) for real uploads.
