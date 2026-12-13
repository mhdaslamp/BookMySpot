# System Architecture Document — **BookMySpot**

**Project:** TDD Kata: Event Ticket Booking System (`BookMySpot`)  
**Phase:** Phase 1 — Architecture Design  
**Source of Truth:** [requirements.md](../requirements.md)  
**Status:** Draft for Stakeholder Review  

---

## 1. Architecture Overview & Architectural Style

**BookMySpot** uses a **Modular Monolith** backend paired with a **Single-Page Application (SPA)** frontend, communicating over a stateless **RESTful JSON API** backed by a single **PostgreSQL** relational database.

- **Why Modular Monolith (and not Microservices)?**
  - The domain has three tightly coupled entities (`User`, `Event`, `Booking`) that require **ACID transactions** across `Event` and `Booking` (to prevent overselling and ensure atomic seat restoration).
  - A modular monolith in NestJS gives clean separation of concerns (`AuthModule`, `EventsModule`, `BookingsModule`) and SOLID boundaries without distributed-transaction complexity, network hops, or multi-service deployment overhead.
- **Assessment-Mandatory vs. Engineering Decisions:**
  - *Assessment-Mandatory:* RESTful API, non-in-memory database, JWT authentication, React + Tailwind SPA, TDD + SOLID.
  - *Engineering Decisions:* NestJS + Prisma + PostgreSQL on the backend; Vite + TypeScript + React Router + TanStack Query on the frontend.

---

## 2. High-Level System Architecture

```mermaid
flowchart LR
    User["Browser (React + Vite + Tailwind SPA)"]
    Router["React Router & TanStack Query"]
    API["NestJS REST API (Modular Monolith)"]
    Guards["JWT AuthGuard & RolesGuard"]
    Modules["AuthModule / EventsModule / BookingsModule"]
    Prisma["Prisma ORM (Transactions & Decimal)"]
    DB[("PostgreSQL Database")]

    User --> Router
    Router -->|"HTTPS / JSON + Bearer JWT"| API
    API --> Guards
    Guards --> Modules
    Modules --> Prisma
    Prisma -->|"ACID SQL Queries"| DB
```

---

## 3. Frontend Architecture & Component Organization

The frontend is a client-rendered **React + TypeScript** SPA built with **Vite** and styled with **Tailwind CSS**.

- **Routing (`React Router`):**
  - Public routes: `/login`, `/register` (redirect to `/events` if already authenticated).
  - Protected routes (`USER` & `ADMIN`): `/events` (Upcoming Events Dashboard + Search/Filter), `/bookings` ("My Bookings" page).
  - Admin-only routes (`ADMIN`): `/admin/events` (Create, Update, Delete Events, Add Seats).
  - Route guards check auth state and role before rendering, while the backend enforces true security.
- **Server State (`TanStack Query`):**
  - Manages API fetching, caching, loading/error states, and automatic cache invalidation after mutations (e.g., booking tickets invalidates `['events']` and `['bookings', 'me']`; cancelling invalidates both as well).
- **Auth State (`AuthContext`):**
  - Stores decoded user info (`id`, `name`, `email`, `role`) and JWT token; attaches `Authorization: Bearer <token>` to API requests; handles `401 Unauthorized` by clearing session and redirecting to `/login`.
- **Component Organization:**
  - `pages/`: Route-level views (`LoginPage`, `RegisterPage`, `EventsPage`, `MyBookingsPage`, `AdminEventsPage`).
  - `components/`: Reusable UI (`EventCard`, `SearchFilterBar`, `BookingModal`, `BookingRow`, `AdminEventForm`, `AddSeatsModal`, `ProtectedRoute`, `AdminRoute`).
  - `api/`: Typed HTTP client functions per domain (`auth.api.ts`, `events.api.ts`, `bookings.api.ts`).

---

## 4. Backend Architecture (NestJS Modules)

NestJS organizes the backend into cohesive, loosely coupled feature modules following SOLID principles:

- **`PrismaModule` (Global):** Manages `PrismaService` lifecycle (DB connection/disconnection) and exposes database access to feature modules.
- **`AuthModule`:**
  - `AuthController`: `POST /api/auth/register`, `POST /api/auth/login` *(optional: `GET /api/auth/me`, Google OAuth)*.
  - `AuthService`: Email normalization (trim + lowercase), password hashing/verification via `bcrypt`, JWT signing via `@nestjs/jwt`.
  - `JwtStrategy` / `JwtAuthGuard` / `RolesGuard`: Reusable authentication and RBAC guards.
- **`EventsModule`:**
  - `EventsController`: `GET /api/events`, `GET /api/events/search`, `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`.
  - `EventsService`: `eventCode` normalization (trim + uppercase), uniqueness validation, `AND`-combined search filtering, UTC `dateTime > now` checks, `DELETE` conflict check (`409` if bookings exist), and atomic `add-seats`.
- **`BookingsModule`:**
  - `BookingsController`: `POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`.
  - `BookingsService`: Transactional booking creation, exact decimal price calculation (`ticketPriceAtBooking`, `totalPrice`), concurrency-safe seat deduction, ownership verification, and atomic cancellation + seat restoration.

---

## 5. Database Interaction & Prisma's Role

- **Prisma ORM** serves as the typed data-access layer over **PostgreSQL**:
  - **Schema & Migrations:** Declarative `schema.prisma` with `Prisma.Decimal` for monetary fields (`ticketPrice`, `ticketPriceAtBooking`, `totalPrice`)—avoiding JavaScript `number` floating-point arithmetic (`AMB-11`).
  - **Transactions:** `prisma.$transaction(...)` wraps multi-step writes (booking + seat decrement; cancellation + seat restoration) into a single ACID transaction.
  - **Seeding:** A dedicated Prisma seed script provisions the initial `ADMIN` account (`AMB-03`).

---

## 6. Authentication & Authorization Flow

1. **Registration (`POST /api/auth/register`):** Validates `name`, `email`, `password`; normalizes `email`; hashes password with `bcrypt`; always assigns `role = USER` (`AMB-03`).
2. **Login (`POST /api/auth/login`):** Verifies `email` + `password` against `passwordHash`; issues a signed JWT (`sub`, `email`, `role`, `exp` = configurable `1h` per `AMB-12`).
3. **Request Authorization:**
   - `JwtAuthGuard` validates the `Bearer` token on all protected routes (`Events` and `Bookings`, per `AMB-01`) and attaches `req.user`. Missing/invalid/expired tokens return `401 Unauthorized`.
   - `RolesGuard` checks `@Roles('ADMIN')` metadata on admin-only endpoints (`POST/PUT/DELETE /api/events*`, `POST /api/events/:id/add-seats`). Non-admins receive `403 Forbidden`.
   - **Ownership Check (BOLA):** `BookingsService.cancel` verifies `booking.userId === req.user.id` before cancelling; mismatches return `403 Forbidden`.

---

## 7. API Request Lifecycle (NestJS Order of Execution)

```text
Incoming HTTP Request
  -> 1. Middleware (CORS, helmet/body-parser, request logging)
  -> 2. Guards (JwtAuthGuard -> RolesGuard)
        * Executes BEFORE pipes; rejects unauthenticated (401) or unauthorized (403) requests immediately.
  -> 3. Interceptors (Pre-controller hooks)
  -> 4. Pipes (Global ValidationPipe on route params, query, and body DTOs -> 400 on failure)
  -> 5. Controller -> Service (Business rules, UTC checks, Prisma transaction)
  -> 6. Interceptors (Post-controller response transformation)
  -> 7. Exception Filters (Global HttpExceptionFilter catches errors from any stage -> JSON error response)
  -> Outgoing HTTP Response
```

---

## 8. Booking Workflow (Seat Validation & Price Snapshot)

1. `BookingsController` receives `POST /api/events/:id/book` with `{ tickets }` (validated as whole integer `>= 1`).
2. Inside `prisma.$transaction`:
   - Fetch `Event` by `id` (`404` if not found).
   - Verify `event.dateTime > new Date()` (UTC) (`400`/`409` if started/passed per `AMB-08`).
   - Execute **atomic conditional seat deduction** (see Section 10). If 0 rows updated, reject with `409 Conflict` (insufficient seats).
   - Compute `ticketPriceAtBooking = event.ticketPrice` and `totalPrice = event.ticketPrice * tickets` using `Decimal` arithmetic (`AMB-11`).
   - Insert `Booking` with `status: 'confirmed'`, `bookedAt: now (UTC)`, `ticketPriceAtBooking`, and `totalPrice`.
3. Commit transaction and return `201 Created`.

---

## 9. Cancellation Workflow (Ownership & Seat Restoration)

1. `BookingsController` receives `POST /api/bookings/:id/cancel`.
2. Inside `prisma.$transaction`:
   - Fetch `Booking` with its `Event` (`404` if not found).
   - Verify `booking.userId === req.user.id` (`403 Forbidden` if not owner).
   - Verify `event.dateTime > new Date()` (UTC) (`400`/`409` if event already started/passed).
   - Execute **atomic conditional status update**: update `Booking` where `id = :id AND status = 'confirmed'` to `status = 'cancelled'`. If 0 rows updated (already cancelled), reject with `409 Conflict` and **do not** restore seats.
   - Atomically increment `Event.seatsAvailable` by `booking.tickets`.
3. Commit transaction and return `200 OK`.

---

## 10. Database Transaction & Concurrency Strategy (Preventing Overselling & Price Drift)

To prevent race conditions (TOCTOU) when two users book the last remaining seats simultaneously, when an Admin updates `ticketPrice` mid-booking, or when a user double-clicks cancel:

- **Booking (Atomic Raw SQL `UPDATE ... RETURNING` inside `prisma.$transaction`):**
  - *Why not `prisma.event.updateMany` alone?* `updateMany` with `where: { id, seatsAvailable: { gte: N }, dateTime: { gt: now } }` and `data: { seatsAvailable: { decrement: N } }` safely prevents overselling, **but** `updateMany` only returns `{ count }` and does not return the updated row. Reading `event.ticketPrice` *before* `updateMany` still leaves a window where an Admin `PUT /api/events/:id` could commit a new `ticketPrice` between the read and the `updateMany`.
  - *Chosen Strategy:* Inside `prisma.$transaction`, execute an atomic `UPDATE "Event" SET "seatsAvailable" = "seatsAvailable" - $1 WHERE id = $2 AND "seatsAvailable" >= $1 AND "dateTime" > NOW() RETURNING "ticketPrice"` via `prisma.$queryRaw`.
  - PostgreSQL acquires a row-level lock during the `UPDATE`, serializing concurrent writers. If `0` rows are returned (sold out, past event, or not found), the service throws and rolls back. Otherwise, the exact `ticketPrice` returned by `RETURNING` is stored in `ticketPriceAtBooking`, and `totalPrice` is computed from that exact same snapshot (`Decimal` arithmetic).
  - *Rollback:* If `prisma.booking.create` fails after the seat deduction, `prisma.$transaction` automatically rolls back the `Event` update.
- **Cancellation (Atomic State Guard):**
  - Inside `prisma.$transaction`, execute `prisma.booking.updateMany` with `where: { id, status: 'confirmed' }` and `data: { status: 'cancelled' }`.
  - Only if `count === 1` does the transaction increment `Event.seatsAvailable` by `booking.tickets`. Concurrent cancel requests cannot double-restore seats.

---

## 11. Error Handling & Validation Strategy

- **Input Validation:** NestJS `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) with `class-validator` DTOs rejects malformed types (e.g., floats for `tickets`, negative prices, invalid ISO dates) with `400 Bad Request`.
- **Domain & Persistence Errors:** A global `HttpExceptionFilter` maps:
  - Prisma unique constraint violation (`P2002`, e.g., duplicate `email` or `eventCode`) → `409 Conflict`.
  - Prisma record not found (`P2025`) or missing entity → `404 Not Found`.
  - Business rule violations (insufficient seats, past event, event has bookings on delete, already cancelled) → `400` or `409` with clear, non-leaking JSON error messages.

---

## 12. Testing Architecture

| Layer | Tools | Scope & Purpose |
| :--- | :--- | :--- |
| **Backend Unit Tests** | **Jest** | Test `AuthService`, `EventsService`, `BookingsService` business rules in isolation (mocked Prisma) following **Red-Green-Refactor**. |
| **Backend Integration / API Tests** | **Jest + Supertest** | Test full HTTP lifecycle (`ValidationPipe`, `JwtAuthGuard`, `RolesGuard`, PostgreSQL transactions, concurrency/overselling, `409` on delete with bookings). |
| **Frontend Unit / Component Tests** | **Vitest + React Testing Library** | Test forms, search/filter state, disabled "Book" button on sold-out/started events, "Cancel" button visibility, and Admin-only UI gating. |
| **End-to-End (E2E) Tests** *(Optional)* | **Playwright** | Justified **only** as a small smoke suite (e.g., login → book → cancel) if time permits; core TDD rigor is enforced via Jest + Supertest + Vitest. |

---

## 13. Proposed Folder Structures

### Backend (`backend/`)
```text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── common/          # Guards, decorators, filters, decimal helpers
│   ├── prisma/          # PrismaModule & PrismaService
│   ├── auth/            # AuthModule, controller, service, DTOs, JWT strategy
│   ├── events/          # EventsModule, controller, service, DTOs
│   ├── bookings/        # BookingsModule, controller, service, DTOs
│   ├── app.module.ts
│   └── main.ts
└── test/                # Supertest integration & concurrency tests
```

### Frontend (`frontend/`)
```text
frontend/
├── src/
│   ├── api/             # Axios/fetch client & typed API modules
│   ├── context/         # AuthContext
│   ├── components/      # Reusable UI components & route guards
│   ├── pages/           # Login, Register, Events, MyBookings, AdminEvents
│   ├── types/           # Shared TypeScript interfaces
│   ├── App.tsx
│   └── main.tsx
└── index.html
```

---

## 14. Environment Configuration & Secrets Management

- Configuration is loaded via `@nestjs/config` (`.env` locally, environment variables in CI/deployment; `.env` is gitignored, `.env.example` is committed).
- **Backend Variables:** `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN=1h`, `PORT`, `CORS_ORIGIN`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`.
- **Frontend Variables:** `VITE_API_BASE_URL` (plus optional `VITE_GOOGLE_CLIENT_ID` if `FR-003B` is implemented).

---

## 15. Technology Decisions: Reasons & Trade-Offs

| Technology | Why Suitable | Meaningful Trade-Off |
| :--- | :--- | :--- |
| **NestJS + TypeScript** | Enforces modular architecture, DI, SOLID principles, and built-in `ValidationPipe`/Guards—ideal for TDD and clean code evaluation. | More boilerplate than Express, but pays off in testability and structure. |
| **Prisma ORM + PostgreSQL** | Strong ACID transactions, row-level locking for concurrency, native `Decimal` type, and type-safe queries. | Requires running a PostgreSQL instance locally/in CI (e.g., Docker) vs. zero-config SQLite. |
| **JWT + bcrypt** | Stateless, standard, matches assessment spec; `bcrypt` is battle-tested for password hashing. | Stateless JWTs cannot be revoked before `1h` expiry without a blocklist (acceptable for this scope). |
| **React + Vite + Tailwind** | Explicitly required React + Tailwind; Vite gives fast HMR and clean TypeScript support. | Client-side SPA requires explicit handling of `401` expiry and loading states. |
| **TanStack Query** | Eliminates manual `useEffect` fetching boilerplate and simplifies cache invalidation after book/cancel. | Adds a small learning curve/dependency compared to raw `fetch`. |
| **Jest + Supertest / Vitest** | Jest is NestJS's default test runner; Supertest tests real HTTP + DB transactions; Vitest integrates natively with Vite. | Running two test runners (Jest backend, Vitest frontend) is minor overhead for cleaner tooling alignment. |

---

## Final Review: Decisions Needed, Risks & Traceability

### Decisions Needing Your Approval
1. **Confirm Stack:** Approve `NestJS + Prisma + PostgreSQL` (backend) and `React + TypeScript + Vite + Tailwind + React Router + TanStack Query` (frontend).
2. **Playwright E2E:** Confirm whether Playwright E2E smoke tests should be **included** or **deferred** in favor of focusing on Jest + Supertest + Vitest.
3. **Google Sign-In (`FR-003B`):** Confirm whether to **defer** Google OAuth to post-MVP so core TDD deliverables stay focused, or include it in Phase 1.

### Risks & Unresolved Technical Questions
- **PostgreSQL Availability in CI/Local:** Evaluators running the project locally will need PostgreSQL (mitigated by providing a `docker-compose.yml` and clear `README.md` setup instructions).
- **Concurrency Testing:** Integration tests must target a real PostgreSQL instance (not mocked Prisma) to genuinely verify row-level locking under parallel `Promise.all` booking requests.

### SRS Traceability Check
- `FR-001`–`FR-003` → `AuthModule` (`JwtAuthGuard`, `bcrypt`, `JWT_EXPIRES_IN=1h`).
- `FR-004`–`FR-009` → `EventsModule` (`RolesGuard`, `eventCode` normalization, `AND` search, `PUT` without seats, `409` delete guard, `add-seats`).
- `FR-011`–`FR-014` → `BookingsModule` (atomic `prisma.$transaction`, `Decimal` `ticketPriceAtBooking` & `totalPrice`, ownership check, atomic cancel).
- `FR-015`–`FR-019` → `FrontendUI` (`ProtectedRoute`, `AdminRoute`, `TanStack Query` invalidation, disabled "Book" & conditional "Cancel").
- `NFR-001`–`NFR-007` → PostgreSQL persistence, atomic transactions, Jest/Supertest/Vitest TDD, SOLID NestJS modules, Tailwind responsive UI.
