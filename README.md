# NUV Hair Restoration — `NUV لزراعة الشعر والترميم`

A bilingual (Arabic RTL / English LTR) hair transplant and restoration clinic platform.
Built with Next.js App Router, TypeScript, Tailwind CSS v4 and Neon PostgreSQL.

The public site uses the NUV Aesthetics design (staggered headlines, line-by-line
reveals, the opening focus picture, Lenis scrolling and the
diagonal footer) in its own sage palette, with the NUV hat mark recoloured to match.

## Public pages

Every menu item is a page of its own, inside `app/(site)`. The layout there keeps the
header, footer and booking form mounted, so a choice made on one page carries to the next.

| Page | What it holds |
| --- | --- |
| `/` | Hero, intro, 3D hair types, index of the pages |
| `/hair-types` | One head loses its hair strand by strand on scroll, then the visitor plants it back; cards for all types below |
| `/hair-types/[type]` | A page for each type |
| `/techniques`, `/results`, `/calculator`, `/about`, `/faq` | One subject each |
| `/assessment`, `/care` | Photo assessment, aftercare and request tracking |

### The 3D head

`public/models` holds the man (`head-bald`), his full hair as a separate piece (`head-hair`) and a woman.
The consultation room behind the journey is `public/images/clinic-room.webp`, rendered for this site.
Hair between "full" and "bare" is drawn strand by strand on the bald model.

| Part | Where |
| --- | --- |
| List of types and their Norwood stage | `lib/hairTypes.ts` |
| Arabic and English text for each type | `lib/hairTypesCopy.ts` |
| Where each type has lost its hair, and where grafts go | `lib/hairField.ts` |
| Strands, scene, and the frame that loads them | `components/three/` |
| Still pictures for cards and for browsers without WebGL | `public/images/hair-types` |

The type a visitor picks in the photo assessment is saved with the request (`hair_type`)
and shown in the Leads tab.

## Parts

| Part | Where |
| --- | --- |
| Hero, intro, approach, doctors, journey, FAQ, footer | `components/landing/HomeSections.tsx` |
| Packages from the database | `components/landing/TechniquesSection.tsx` |
| Before/after photo with its credit, guide per stage | `components/landing/ResultsSection.tsx` |
| Lettering, hat drawing, opening, column lines | `components/landing/Brand.tsx` |
| Headings, stepped photo reveal, fact rows | `components/landing/Pieces.tsx` |
| Graft calculator with the clickable head map | `components/landing/StudioSection.tsx`, `GraftMap.tsx`, `lib/estimate.ts` |
| First-year growth slider | `components/landing/GrowthSlider.tsx` |
| Hair drawing maths, Norwood pattern | `lib/strands.ts` |
| Photos and where they come from | `lib/photos.ts` |
| Booking dialog and AI assistant | `components/landing/BookingDialog.tsx`, `BookingEngine.tsx` |
| Next free slot, opening status | `lib/availability.ts`, `lib/clinic.ts` |
| Request tracking by reference + phone | `app/api/track/route.ts`, `TrackRequest.tsx` |
| Copy, Arabic and English | `lib/landing.ts` |

Photos load from Pexels (free licence) and Wikimedia Commons (CC BY-SA, credited on the
page). They show other clinics and models, not NUV patients. To use your own, put the
file in `public/images` and change its `src` in `lib/photos.ts`.

## Clinic workspace

`/admin` starts with a doctor picker, then an overview (today, waiting requests,
follow-ups, stock). Next to appointments, patients, doctors, documents and packages
it has the doctor tools: a live graft counter, a donor and graft planner,
post-transplant follow-up, session courses and stock.

The tools live in the `workspace_records` table, which the app creates on first use
(`lib/clinicSetup.ts`). That step also turns the three untouched seed doctors into the
demo team in `lib/demoTeam.ts` and moves the demo rows to today once a day. The demo
doctors are invented and use stock portraits: replace them before real use.

Set `ADMIN_PASSWORD` to lock `/admin` and all clinic APIs (`proxy.ts`,
`lib/adminAuth.ts`). Sessions last 12 hours and end when the password changes.
**Without `ADMIN_PASSWORD` the workspace and patient data are open to anyone with
the address**, so keep it for demos.

## Quick start

```bash
npm install
cp .env.example .env.local   # then set DATABASE_URL
npm run db:setup             # apply db/schema.sql + db/seed.sql
npm run dev                  # http://localhost:3000
```

`.env.local` is git-ignored. Never commit the real connection string.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build (runs TypeScript) |
| `npm run start` | Start the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:setup` | Create tables and insert demo data (idempotent) |
| `npm run db:check` | Connection health and row counts |
| `npm run smoke` | End-to-end API/page test (server must be running) |

Set `BASE_URL` when the server is not on `http://localhost:3100`:

```bash
BASE_URL=http://localhost:3000 npm run smoke
```

## Database

`db/schema.sql` creates five tables: `doctors`, `patients`, `hair_packages`,
`appointments`, `consent_documents`.

A partial unique index prevents double booking:

```sql
CREATE UNIQUE INDEX uniq_doctor_active_slot
  ON appointments (doctor_id, appointment_date, time_slot)
  WHERE status IN ('pending', 'confirmed');
```

`db/seed.sql` is idempotent and uses dates relative to `CURRENT_DATE`, so the
calendar and monthly CSV export always contain current examples.

The database layer (`lib/db.ts`) uses `@neondatabase/serverless` with a lazy
singleton and short retries for transient network errors. It reads the first
set variable from this list, so a Vercel integration is never reported as
"not configured":

```
DATABASE_URL → POSTGRES_URL → NEON_DATABASE_URL → POSTGRES_PRISMA_URL → POSTGRES_URL_NON_POOLING
```

If no URL is set, API routes return a `503` with `code: "DB_NOT_CONFIGURED"` and
the landing page falls back to demo packages.

### Connection checks (start here when /admin shows an error)

`GET /api/health` runs four checks in order and never prints the password:

1. **env** — which environment variable supplied the URL (or that none is set).
2. **connect** — a `SELECT` with an 8s timeout and the response time.
3. **schema** — which of the five clinic tables exist.
4. **data** — row counts per table, and whether the database is empty.

It returns one of these codes, plus the masked host and database name:

| Code | Meaning | Fix |
| --- | --- | --- |
| `DB_OK` | Connected, rows present | None |
| `DB_EMPTY` | Connected, all tables empty | Seed demo data or add the first patient |
| `DB_NOT_CONFIGURED` | No URL in the environment | Set `DATABASE_URL` (local + Vercel) |
| `DB_UNREACHABLE` | Host refused, timed out or DNS failed | Check the Neon project, host and `?sslmode=require` |
| `DB_AUTH_FAILED` | Wrong password, role or database name | Reset the role password, paste the URL again |
| `DB_SCHEMA_MISSING` | Tables do not exist | Run `npm run db:setup` |

The admin workspace shows the same report in a panel above the tabs, with the
numbered fix steps in the active language. When the database is empty it also
shows a **Load demo data** button.

### Demo data on Vercel

`POST /api/admin/seed` with body `{"confirm":"SEED"}` applies `db/schema.sql`
and `db/seed.sql` statement by statement. It refuses to run when the database
already has rows (`409 SEED_NOT_EMPTY`), so it cannot overwrite clinic data.
This route is the only one that needs the SQL files at runtime; `next.config.ts`
adds them to that route's serverless bundle.

### Vercel steps

1. Create the Neon project, then copy the **pooled** connection string
   (the host ends with `-pooler`) and keep `?sslmode=require`.
2. In Vercel → Project → Settings → Environment Variables, add
   `DATABASE_URL` with that value for **Production** and **Preview**.
   A Neon/Vercel integration that injects `POSTGRES_URL` also works.
3. Apply the schema and demo rows to that same database:

   ```bash
   DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require" npm run db:setup
   DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require" npm run db:check
   ```

4. Redeploy so the new variable reaches the running build, then open
   `https://<your-app>/api/health`. It must return `status: "ok"` (or
   `"empty"`), not `503`.
5. If step 4 returns `DB_SCHEMA_MISSING` or `DB_EMPTY`, open `/admin` and use
   **Load demo data**.

`npm run db:check` prints the same connection result and row counts from your
machine. Both scripts read `.env.local` first and accept the same env aliases.

## API routes

| Route | Methods |
| --- | --- |
| `/api/packages` | `GET`, `POST` (create or update) |
| `/api/doctors` | `GET`, `POST` (create/update), `PATCH` |
| `/api/patients` | `GET`, `POST` (create/update), `PATCH` |
| `/api/bookings` | `POST` — public booking (creates a `pending` appointment) |
| `/api/appointments` | `GET`, `POST`, `PATCH`, `DELETE` |
| `/api/consents` | `GET`, `POST` (create/update/sign) |
| `/api/ai-booking` | `POST` — answers + non-binding draft recommendation |
| `/api/export/appointments` | `GET` — monthly CSV (UTF-8 BOM) |
| `/api/health` | `GET` — staged database diagnosis (no secrets) |
| `/api/admin/seed` | `POST` — guarded demo data loader (empty database only) |

All input is validated with Zod. Conflict responses return `409` with
`code: "SLOT_CONFLICT"` and alternative slots. The AI endpoint never creates or
confirms a booking; it checks the requested slot and returns a draft that needs
clinic approval. Database failures return `503` with a `code` from the table
above, so the UI can name the cause instead of showing a generic banner.

## Open clinic workspace

The clinic workspace has **no password gate**. `/admin` opens the dashboard
directly from the header menu, the footer link or a typed URL. It keeps the five
tabs (Appointments, Patients & Medical Records, Doctors & Credentials,
Documents & Consent Forms, Packages & Pricing) and the EN/AR switch. Data loads
per source, so one failing endpoint no longer blanks every tab.

Hair-restoration tools in the workspace:

- Appointments: a list grouped by day (upcoming, waiting, past, all) and a week
  board, search and filters, confirm, complete, move to another time, cancel and
  reopen, and a monthly CSV export. Booked slots cannot be picked twice.
- Quick search (Ctrl/⌘ + K) over patients, visits and pages.
- Patients: Norwood filter, donor-area density, planned graft range and last
  visit, plus the full medical file editor.
- `DB_EMPTY` / `DB_SCHEMA_MISSING` show a guarded demo-data loader.

Data routes
(`/api/patients`, `/api/appointments`, `/api/consents`, `/api/doctors` writes,
`/api/packages?includeInactive=true`, the CSV export) are open to match that
behaviour. Public visitors can still book through `POST /api/bookings`, and new
bookings always start as `pending` for the clinic to confirm.

`/admin/login` is kept as a redirect to `/admin` so old links still work.

Because the workspace and its data routes are public, restrict access at the
deployment layer (for example a private network, an SSO proxy, or platform
password protection) before the site holds real patient data.

## Structure

```
app/
  page.tsx                 Landing page (server component)
  admin/page.tsx           Clinic workspace
  admin/login/             Password page, used when ADMIN_PASSWORD is set
  admin/documents/[id]/    Printable A4 medical documents
  api/                     Route handlers
components/
  landing/                 Hero, philosophy, packages, calculator,
                           3D scalp, timeline, doctors, booking
  admin/                   Admin tabs and shared UI (an appointment row opens
                           the patient's medical snapshot and full file)
db/                        schema.sql, seed.sql
lib/                       db, validation, i18n, estimates, assistant
types/clinic.ts            Shared domain types
```

## Bilingual UI

All copy lives in `lib/i18n.ts`. **English (LTR) is the default**; Arabic (RTL)
is the secondary option. The header carries a quiet `EN | ع` switch
(`LanguageSwitch` in `components/landing/SiteHeader.tsx`). It writes
the `nuv_lang` cookie (one year, `path=/`) and calls `router.refresh()`, so the
server re-renders with the new `<html lang>` and `<html dir>` — no reload and no
page flash. The switch is on `/` and `/admin`. Without a cookie, every route
renders English. The cookie name and max-age live in `lib/langCookie.ts` so the
client switch and the server reader cannot drift apart.

Native date inputs paint their own localized placeholder, which mirrors into
unreadable text on an Arabic browser. `components/DateInput.tsx` keeps the
native picker, hides that placeholder while the field is empty, and shows a
neutral `dd / mm / yyyy` hint instead.

## Open demo: every visitor gets a copy

While `ADMIN_PASSWORD` is not set, nobody can change the original data. Visitors read it in
read-only transactions, and their first change (or entering `/admin`) copies the clinic into a
Postgres schema of their own, `demo_<id>`, kept in a session cookie. "End demo" drops the copy;
idle copies go after two hours and at most 40 exist at once. See `lib/sandbox.ts`.

Set `ADMIN_PASSWORD` to run a real clinic: the sandbox switches off and changes are kept.
