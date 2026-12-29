# Architecture — CampusMark School & College Web App

Standalone (GitHub/Vercel) copy of the client school/college web app,
kept in step with the Muse Space version (`futuristic-school-college-website`)
and the delivered 16-page UI/UX design PDF
(`school-project-ui-ux-design.pdf`).

## Stack (this repo)

| Layer | Choice | Why |
|---|---|---|
| Frontend | Plain HTML/CSS/JS, hash routing | No build step, fast on phones, same proven pattern as MasterKhata standalone |
| Styling | Hand-written design system (`css/styles.css`) | Neo-Glass dual theme, glassmorphism, aurora/grid |
| API | Vercel serverless function `api/state.js` | Zero-server ops on Vercel free tier |
| Database | Neon Postgres via `@neondatabase/serverless` | Free tier, `DATABASE_URL` injected by Vercel Marketplace |
| State | One JSON document, single row `school_state` | Whole-school demo state; revision-checked saves |
| Fallback | `localStorage` cache | Works before env setup and offline-ish |

The blueprint's production stack (React/Next.js + Node + PostgreSQL/Prisma
+ JWT/RBAC + Cloudinary + SSLCommerz/bKash + Socket.io) remains the
long-term target; this repo is the deployable client-demo step that
already implements every blueprint module functionally. See README
“Honest limitations” for what must harden before real student data.

## Sync protocol

- `GET /api/state` → `{ data, updatedAt, version }`
  (`data: null` on a fresh database; client seeds and saves).
- `GET /api/state?ping=1` → heartbeat `{ ok, version }`.
- `PUT /api/state` with `{ data, expectedVersion }`:
  - `expectedVersion: null` = first save, lands only if cloud is empty.
  - `expectedVersion: n` = atomic compare-and-swap on revision `n`.
  - Mismatch → `409 version_conflict`, **nothing overwritten**; client
    reloads latest state and tells the user calmly to retry.
- No `DATABASE_URL` (or aliases) → `503 database_not_configured`;
  client uses localStorage and labels the portal “This device (demo)”.
- State is shape-validated server-side (known list fields must be
  arrays, 4 MB cap under Vercel's body limit).

## Client structure (`js/app.js`)

1. Helpers (escaping, dates, money, SHA-256, grade/GPA)
2. `seedState()` — realistic demo school (users/students/teachers/
   classes/subjects/attendance/results/invoices/notices/gallery/…)
3. State + sync (`loadState`, debounced `persist`, audit trail)
4. Public views (home/about/academics/notices/gallery/admission/contact)
5. Portal shell + Student / Teacher / Guardian / Admin tabs
6. `App` actions (auth, admission, attendance, marks, payment, CMS…)
7. Shell: router, nav/dock/footer/ticker, theme, Ctrl+K palette,
   rule-based chatbot, boot with skeleton

Cross-role consistency is by construction: one shared state object, so
teacher attendance appears in student/guardian views, admin notices
appear on the public board, admissions land in the admin list, and fee
payments flip invoices to Paid with a printable QR receipt.

## Security notes (demo)

- Passwords stored as SHA-256 hashes; demo credentials are public by
  design for client testing and must be removed before real data.
- Role checks are client-side; `/api/state` serves the whole document.
  Production requires server-side auth + per-role authorization and
  relational tables (blueprint §4) so browsers never receive other
  students' records.
- No secrets in this repo; the only env var is `DATABASE_URL`
  (injected by Vercel/Neon, never committed).
