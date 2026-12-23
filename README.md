# NUV Hair Restoration — `NUV لزراعة الشعر والترميم`

A bilingual (Arabic RTL / English LTR) hair transplant and restoration clinic platform.
Built with Next.js App Router, TypeScript, Tailwind CSS v4 and Neon PostgreSQL.

The visual language follows the Haven Constructions editorial reference: a white
canvas, near-black hairline rules, a quiet regular-weight display scale, a single
centred menu pill, and generous whitespace between full-width sections. Content is
100% hair restoration — hairline engineering, DHI Sapphire, FUE Micro, PRP Boost,
the Norwood graft calculator, the recovery timeline and the Phase 2 3D scalp slot.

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
| `/api/appointments` | `GET`, `POST`, `PATCH`, `DELETE` |
| `/api/consents` | `GET`, `POST` (create/update/sign) |
| `/api/ai-booking` | `POST` — answers + non-binding draft recommendation |
| `/api/export/appointments` | `GET` — monthly CSV (UTF-8 BOM) |

All input is validated with Zod. Conflict responses return `409` with
`code: "SLOT_CONFLICT"` and alternative slots. The AI endpoint never creates or
confirms a booking; it checks the requested slot and returns a draft that needs
clinic approval.

## Open clinic workspace

The clinic workspace has **no password gate**. `/admin` opens the dashboard
directly from the header menu, the footer link or a typed URL. Data routes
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
  admin/page.tsx           Clinic dashboard (no password gate)
  admin/login/             Redirect to /admin for old links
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

All copy lives in `lib/i18n.ts`. **English (LTR) is the default**; Arabic (RTL)
is the secondary option. The header carries a quiet `EN | ع` switch
(`components/LanguageToggle.tsx`) that matches the other header links. It writes
the `nuv_lang` cookie (one year, `path=/`) and calls `router.refresh()`, so the
server re-renders with the new `<html lang>` and `<html dir>` — no reload and no
page flash. The switch is on `/` and `/admin`. Without a cookie, every route
renders English. The cookie name and max-age live in `lib/langCookie.ts` so the
client switch and the server reader cannot drift apart.

Native date inputs paint their own localized placeholder, which mirrors into
unreadable text on an Arabic browser. `components/DateInput.tsx` keeps the
native picker, hides that placeholder while the field is empty, and shows a
neutral `dd / mm / yyyy` hint instead.

## Motion

`components/ScrollReveal.tsx` reveals blocks marked with `data-reveal` as they
enter the viewport, using one `IntersectionObserver` per page. Blocks rise 16px
over ~1s with a long ease; `data-reveal="media"` blocks settle with a small scale
instead. Only `opacity` and `transform` animate, the hidden state is gated by the
`reveal-ready` class on `<html>` (so content is visible without JavaScript), and
`prefers-reduced-motion: reduce` removes the animation entirely. Sticky headers
use a solid `bg-canvas`, so scrolled text never shows through.

## Phase 2 — 3D scalp mapper

`components/landing/HairClinicSceneSlot.tsx` is a lightweight, reserved
container. It exposes `id="hair-clinic-scene-slot"` and
`data-ready-for="react-three-fiber"`, so a `.glb` + React Three Fiber component
can replace its placeholder without changing the page structure. No 3D
dependencies are installed yet.
