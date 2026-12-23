# NUV Hair Restoration — `NUV لزراعة الشعر والترميم`

A bilingual (Arabic RTL / English LTR) hair transplant and restoration clinic platform.
Built with Next.js App Router, TypeScript, Tailwind CSS v4 and Neon PostgreSQL.

The visual language follows architectural editorial minimalism: warm stone canvas,
crisp white surfaces, hairline borders, sharp 90-degree corners, generous whitespace
and a strong display-type hierarchy.

## Quick start

```bash
npm install
cp .env.example .env.local   # then set DATABASE_URL, ADMIN_PASSWORD, ADMIN_SESSION_SECRET
npm run db:setup             # apply db/schema.sql + db/seed.sql
npm run dev                  # http://localhost:3000
```

`.env.local` is git-ignored. Never commit the real connection string or the
admin password.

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
singleton and short retries for transient network errors. If `DATABASE_URL` is
missing, API routes return a clean `503` and the landing page falls back to mock
packages.

## API routes

| Route | Methods |
| --- | --- |
| `/api/packages` | `GET`, `POST` (create or update) |
| `/api/doctors` | `GET`, `POST` (create/update), `PATCH` |
| `/api/patients` | `GET`, `POST` (create/update), `PATCH` |
| `/api/bookings` | `POST` — public booking (creates a `pending` appointment) |
| `/api/appointments` | `GET`, `POST`, `PATCH`, `DELETE` (admin session) |
| `/api/consents` | `GET`, `POST` (create/update/sign) |
| `/api/ai-booking` | `POST` — answers + non-binding draft recommendation |
| `/api/export/appointments` | `GET` — monthly CSV (UTF-8 BOM, admin session) |
| `/api/admin/login` | `GET` status, `POST` sign in, `DELETE` sign out |

All input is validated with Zod. Conflict responses return `409` with
`code: "SLOT_CONFLICT"` and alternative slots. The AI endpoint never creates or
confirms a booking; it checks the requested slot and returns a draft that needs
clinic approval.

## Public and clinic routes

| Public (no session) | Clinic only (admin session) |
| --- | --- |
| `GET /api/packages` (active packages) | `GET /api/packages?includeInactive=true` |
| `POST /api/bookings` (booking form) | `POST/PATCH/DELETE /api/appointments` |
| `POST /api/ai-booking` (consultation) | `GET /api/appointments` |
| `GET /` and the landing page | `GET /api/doctors`, `POST`, `PATCH` |
| `GET /admin/login` | `GET /api/patients`, `POST`, `PATCH` |
| | `GET /api/consents`, `POST` |
| | `GET /api/export/appointments` (CSV) |
| | `/admin`, `/admin/documents/[id]` |

Public bookings always start as `pending`; the clinic confirms them in the
dashboard. The admin session is a signed, `HttpOnly` cookie (`nuv_admin_session`,
12 hours) created by `POST /api/admin/login` and cleared by `DELETE` on the same
route. Failed logins are throttled (8 per IP per 10 minutes).

## Clinic dashboard access

`/admin` needs two environment variables:

| Variable | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | The shared clinic password |
| `ADMIN_SESSION_SECRET` | Random value that signs the session cookie |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

When either value is missing, the dashboard stays closed and login returns
`503`. The guard lives in `lib/auth.ts`: `requireAdminPage()` protects the
pages, `assertAdminRequest()` protects the API routes. Change the password by
updating `ADMIN_PASSWORD` and redeploying; existing cookies expire on their own
after 12 hours, or you can rotate `ADMIN_SESSION_SECRET` to end all sessions at
once.

## Structure

```
app/
  page.tsx                 Landing page (server component)
  admin/page.tsx           Clinic dashboard (session required)
  admin/login/             Clinic sign-in form
  admin/documents/[id]/    Printable A4 medical documents
  api/                     Route handlers
components/
  landing/                 Hero, philosophy, packages, calculator,
                           timeline, 3D scene slot, booking engine
  admin/                   Admin tabs and shared UI (an appointment row opens
                           the patient's medical snapshot and full file)
db/                        schema.sql, seed.sql
lib/                       db, validation, i18n, estimates, assistant
types/clinic.ts            Shared domain types
```

## Bilingual UI

All copy lives in `lib/i18n.ts`. The header carries a quiet `EN | ع` switch
(`components/LanguageToggle.tsx`) that matches the other header links. It writes
the `nuv_lang` cookie (one year, `path=/`) and calls `router.refresh()`, so the
server re-renders with the new `<html lang>` and `<html dir>` — no reload and no
page flash. The switch is on `/`, `/admin` and `/admin/login`; Arabic is the
default. The cookie name and max-age live in `lib/langCookie.ts` so the client
switch and the server reader cannot drift apart.

Native date inputs paint their own localized placeholder, which mirrors into
unreadable text on an Arabic browser. `components/DateInput.tsx` keeps the
native picker, hides that placeholder while the field is empty, and shows a
neutral `dd / mm / yyyy` hint instead.

## Motion

`components/ScrollReveal.tsx` reveals blocks marked with `data-reveal` as they
enter the viewport, using one `IntersectionObserver` per page. Only `opacity`
and `transform` animate, the hidden state is gated by the `reveal-ready` class on
`<html>` (so content is visible without JavaScript), and
`prefers-reduced-motion: reduce` removes the animation entirely. Sticky headers
use a solid `bg-canvas`, so scrolled text never shows through.

## Phase 2 — 3D scalp mapper

`components/landing/HairClinicSceneSlot.tsx` is a lightweight, reserved
container. It exposes `id="hair-clinic-scene-slot"` and
`data-ready-for="react-three-fiber"`, so a `.glb` + React Three Fiber component
can replace its placeholder without changing the page structure. No 3D
dependencies are installed yet.
