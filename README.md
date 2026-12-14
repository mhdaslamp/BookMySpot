# BookMySpot — Event Ticket Booking System

A full-stack Event Ticket Booking System built with **NestJS**, **Prisma**, **PostgreSQL**, **React**, **TypeScript**, **Vite**, and **Tailwind CSS**, developed using strict **Test-Driven Development (TDD)**.

## Features
- **Authentication & RBAC:** JWT-based registration (`USER` role) and login (`1h` expiry), `bcrypt` password hashing, and role-based access control (`USER` vs. `ADMIN`).
- **Event Management (Admin):** Create, update, delete (blocked with `409` if bookings exist), and add seats (`POST /api/events/:id/add-seats`) with normalized `eventCode` uniqueness.
- **Event Discovery & Search:** Protected upcoming events listing (`dateTime ASC`, includes sold-out) and `AND`-combined search by name, venue, category, date range, and price range.
- **Ticket Booking & Cancellation:** Atomic PostgreSQL transaction (`UPDATE ... RETURNING`) preventing overselling under concurrent requests, exact `Decimal` price snapshots (`ticketPriceAtBooking`, `totalPrice`), owner-only cancellation, and atomic seat restoration.
- **Frontend SPA:** Public landing page, login/register, upcoming events dashboard with vertical `3:4` posters, booking confirmation modal, My Bookings with cancel confirmation modal, and Admin Event Management UI.

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js 18+
- Docker Desktop (for local PostgreSQL)

### 1. Start PostgreSQL
```bash
docker compose up -d
```

### 2. Backend Setup
```bash
cd backend
cp .env.example .env
npm install
npx prisma migrate deploy
npm run prisma:seed
npm run start:dev
```
Backend runs at `http://localhost:3000/api`.
- **Seeded Admin:** `admin@bookmyspot.local` / `ChangeMe123!`

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

---

## Automated Tests
See [docs/test-report.md](docs/test-report.md) for the full test suite results:
- **Backend Unit Tests:** `npm --prefix backend test` (4 suites, 20 tests passing)
- **Backend E2E & Concurrency Tests:** `cd backend && npx jest --rootDir . --testRegex ".*\.e2e-spec\.ts$" --runInBand` (5 suites, 25 tests passing)
- **Frontend Tests:** `npm --prefix frontend test` (4 suites, 7 tests passing)

---

## Screenshots

### 1. Public Landing Page
![Public Landing Page](docs/screenshots/landing-page.jpg)

### 2. Upcoming Events Dashboard & Search
![Upcoming Events Dashboard](docs/screenshots/events-dashboard.jpg)

### 3. My Bookings & Cancellation
![My Bookings](docs/screenshots/my-bookings.png)

### 4. Admin Event Management — Create Event
![Admin Create Event](docs/screenshots/admin-create-event.png)

### 5. Admin Event Management — Event List & Seat Controls
![Admin Event List](docs/screenshots/admin-event-list.jpg)

---

## My AI Usage

### AI Tools Used
- **Google Antigravity (Gemini):** Used throughout requirements engineering, architecture design, TDD (RED → GREEN → REFACTOR), and UI refinement.

### How AI Was Used
- **Requirements & Architecture:** Analyzed the assessment PDF, identified 12 ambiguities (`AMB-01`–`AMB-12`), and produced `requirements.md` and `docs/architecture.md`.
- **TDD Implementation:** Wrote failing unit and Supertest E2E tests first (including concurrent booking/cancellation race-condition tests), then implemented NestJS services/controllers and React/Tailwind components to pass them.
- **Debugging & Verification:** Diagnosed local PostgreSQL port conflicts (remapped Docker to `5433`), DTO whitespace trimming before `@IsEmail()`, and React Testing Library query selectors.

### Reflection on Workflow Impact
Using AI in a structured **SRS → Architecture → Red-Green-Refactor** workflow kept every feature aligned with the specification, accelerated boilerplate and test creation, and ensured concurrency edge cases (overselling, price drift, double-cancellation) were tested early.

---

## AI Chat History
Complete, unedited AI session transcripts are stored in `prompts/`.
