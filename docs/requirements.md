# Software Requirements Specification (SRS) — **BookMySpot**

**Project:** TDD Kata: Event Ticket Booking System (`BookMySpot`)  
**Phase:** Requirements Engineering (Resolved Baseline for Approval)  
**Status:** Updated with Resolved Engineering Decisions — Pending Final Approval  

---

## Traceability & Classification Legend
- **`[Assessment - Mandatory]`**: Explicitly required by the assessment PDF or directly implied by its mandatory business rules.
- **`[Engineering Decision]`**: Binding design/requirement decision made during requirements engineering to resolve an ambiguity (`AMB-01`–`AMB-12`).
- **`[Optional]`**: Recommended enhancement or "brownie point" beyond the core assessment scope.

---

## 1. Functional Requirements

### 1.1 Authentication & User Management (`AuthModule`)

| ID | Classification | Purpose & Module | Expected Behaviour | Acceptance Criterion |
| :--- | :--- | :--- | :--- | :--- |
| **FR-001** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-02, AMB-03]` | **User Registration**<br>*Module:* `AuthModule` | Allow a new user to register via `POST /api/auth/register` with `name`, `email`, and `password`. Normalize `email` (trim whitespace, lowercase), enforce uniqueness, hash `password` securely, and persist the user with role `USER` (ignoring/rejecting any client-supplied role). | **AC-FR-001:** Valid `name`, `email`, and `password` creates a `USER` record with hashed password and returns `201 Created`; duplicate `email` (including case/whitespace variants) returns `409 Conflict` without creating a second user. |
| **FR-002** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-12]` | **User Login & JWT Issuance**<br>*Module:* `AuthModule` | Authenticate an existing user via `POST /api/auth/login` using normalized `email` and `password`. On success, issue a signed JWT with configurable 1-hour expiry (`exp`) containing `sub` (user ID) and `role`. On failure, return `401 Unauthorized` with a generic error. | **AC-FR-002:** Valid credentials return `200 OK` with a signed JWT (`1h` default TTL); invalid credentials return `401 Unauthorized`. |
| **FR-003** | `[Optional]` | **Current User Profile Retrieval**<br>*Module:* `AuthModule` | Provide `GET /api/auth/me` so the SPA can restore user identity and role on page reload. | **AC-FR-003:** Valid JWT returns `200 OK` with safe user profile (`id`, `name`, `email`, `role`); missing/invalid JWT returns `401 Unauthorized`. |
| **FR-003B** | `[Optional]`<br>`[Engineering Decision: AMB-02]` | **Sign in with Google (OAuth2)**<br>*Module:* `AuthModule` | Allow users to sign up / sign in via Google OAuth2 as an optional convenience alongside email/password. Verified Google email is normalized; if no account exists, a `USER` account is created; issues the same backend JWT (`1h` TTL). | **AC-FR-003B:** Valid Google ID token creates/links a `USER` account and returns a backend JWT; invalid Google token returns `401 Unauthorized`. |

### 1.2 Event Management (`EventModule`)

| ID | Classification | Purpose & Module | Expected Behaviour | Acceptance Criterion |
| :--- | :--- | :--- | :--- | :--- |
| **FR-004** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-06, AMB-08, AMB-11]` | **Create Event (Admin Only)**<br>*Module:* `EventModule` | Allow `ADMIN` to create an event via `POST /api/events` with `eventCode`, `name`, `venue`, `category`, `dateTime` (UTC), `ticketPrice` (`>= 0`, exact decimal), and `seatsAvailable` (`>= 0` integer). Normalize `eventCode` (trim + uppercase) before uniqueness check. | **AC-FR-004:** `ADMIN` with valid unique data receives `201 Created`; non-admin receives `403 Forbidden`; duplicate normalized `eventCode` returns `409 Conflict`. |
| **FR-005** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-01, AMB-08, AMB-09, AMB-10]` | **List Upcoming Events**<br>*Module:* `EventModule` | Protected by JWT (`USER`/`ADMIN`). `GET /api/events` returns all upcoming events (`event.dateTime > current server UTC time`), sorted by `dateTime ASC`, including sold-out events (`seatsAvailable === 0`). Excludes past/started events. | **AC-FR-005:** Unauthenticated request returns `401 Unauthorized`; authenticated request returns `200 OK` with upcoming events (including `0`-seat events) sorted ascending by `dateTime`. |
| **FR-006** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-01, AMB-07, AMB-08, AMB-10]` | **Search & Filter Events**<br>*Module:* `EventModule` | Protected by JWT (`USER`/`ADMIN`). `GET /api/events/search` filters upcoming events (`dateTime > now`) by `name` (case-insensitive partial), `venue` (case-insensitive partial), `category`, date range, and price range. Multiple filters combine with `AND`. Results sorted by `dateTime ASC`. | **AC-FR-006:** Unauthenticated request returns `401 Unauthorized`; authenticated search with combined filters returns `200 OK` with matching upcoming events only; invalid ranges return `400 Bad Request`. |
| **FR-007** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-05, AMB-06]` | **Update Event Details (Admin Only)**<br>*Module:* `EventModule` | Allow `ADMIN` to perform a **complete `PUT` update** via `PUT /api/events/:id` for `eventCode`, `name`, `venue`, `category`, `dateTime`, and `ticketPrice`. **Must not** allow modifying `seatsAvailable` directly via `PUT`. Normalizes `eventCode` and enforces uniqueness across other events. | **AC-FR-007:** `ADMIN` sending complete valid payload updates event (`200 OK`) while `seatsAvailable` remains unchanged; duplicate `eventCode` returns `409 Conflict`; non-admin receives `403 Forbidden`. |
| **FR-008** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-04]` | **Delete Event (Admin Only)**<br>*Module:* `EventModule` | Allow `ADMIN` to delete an event via `DELETE /api/events/:id` only if no booking records (`confirmed` or `cancelled`) exist for that event. If any booking records exist, reject with `409 Conflict` to preserve booking history. | **AC-FR-008:** `ADMIN` deleting an unbooked event succeeds (`200`/`204`); deleting an event with existing bookings returns `409 Conflict`; non-admin receives `403 Forbidden`. |
| **FR-009** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-08, AMB-10]` | **Add Seats to Event (Admin Only)**<br>*Module:* `EventModule` | Allow `ADMIN` to add seats via `POST /api/events/:id/add-seats` with `{ "seats": N }` (`N` whole integer `>= 1`). Reject if event has already started/passed (`event.dateTime <= now`). Atomically increments `seatsAvailable`. | **AC-FR-009:** `ADMIN` adding `50` seats to an upcoming event with `10` seats results in `60` seats (`200 OK`); adding seats to a past event returns `400`/`409`; invalid `seats` returns `400 Bad Request`. |
| **FR-010** | `[Optional]` | **Pagination on Event Queries**<br>*Module:* `EventModule` | Support `page` and `limit` query parameters on `GET /api/events` and `GET /api/events/search`. | **AC-FR-010:** Requesting `page=2&limit=10` returns at most 10 events plus pagination metadata. |

### 1.3 Ticket Booking & Cancellation (`BookingModule`)

| ID | Classification | Purpose & Module | Expected Behaviour | Acceptance Criterion |
| :--- | :--- | :--- | :--- | :--- |
| **FR-011** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-08, AMB-10, AMB-11]` | **Book Event Tickets**<br>*Module:* `BookingModule` | Allow authenticated user to book `N` tickets via `POST /api/events/:id/book` with `{ "tickets": N }`. Validates `event.dateTime > now`, `N` is whole integer `>= 1`, and `N <= seatsAvailable`. Allows multiple bookings by the same user for the same event. Atomically decrements `seatsAvailable` by `N`, calculates `totalPrice = ticketPrice * N` using exact decimal arithmetic, and persists `Booking` with `status: "confirmed"`. | **AC-FR-011:** Booking `2` tickets for a future event priced at `19.99` with `10` seats creates a `confirmed` booking with exact `totalPrice = 39.98`, reduces `seatsAvailable` to `8`, and returns `201 Created`. |
| **FR-012** | `[Assessment - Mandatory]` | **Prevent Overselling Under Concurrency**<br>*Module:* `BookingModule` | Serialize/atomically execute seat check and decrement at the database level so concurrent bookings can never drive `seatsAvailable < 0`. | **AC-FR-012:** With `5` seats left, two concurrent requests for `3` tickets result in exactly one `201 Created` (`seatsAvailable = 2`) and one `409 Conflict` (`seatsAvailable` remains `2`). |
| **FR-013** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-10]` | **View Logged-In User's Bookings**<br>*Module:* `BookingModule` | `GET /api/bookings/me` returns all bookings (`confirmed` and `cancelled`) belonging to the authenticated user, sorted by `bookedAt DESC`. | **AC-FR-013:** User A receives only User A's bookings ordered newest-first (`bookedAt DESC`); User B's bookings are never included. |
| **FR-014** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-08]` | **Cancel Booking & Restore Seats**<br>*Module:* `BookingModule` | `POST /api/bookings/:id/cancel` allows only the booking owner to cancel a `confirmed` booking strictly before event start (`event.dateTime > now`). Atomically marks status `cancelled` and increments `event.seatsAvailable` by `booking.tickets`. Rejects double cancellation. | **AC-FR-014:** Owner cancelling a `confirmed` future booking sets status `cancelled` and restores `tickets` to `seatsAvailable`; second cancel returns `409`/`400` without restoring seats again; non-owner receives `403 Forbidden`. |

### 1.4 Frontend Single-Page Application (`FrontendUI`)

| ID | Classification | Purpose & Module | Expected Behaviour | Acceptance Criterion |
| :--- | :--- | :--- | :--- | :--- |
| **FR-015** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-01, AMB-02]` | **Registration & Login Views**<br>*Module:* `FrontendUI` | Provide React + Tailwind forms for registration (`name`, `email`, `password`) and login (`email`, `password`), plus optional Google Sign-In (`FR-003B`). Unauthenticated users are directed to login/register before viewing protected event listings. | **AC-FR-015:** User can register, log in, see validation/API errors, and access the dashboard upon authentication. |
| **FR-016** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-07, AMB-09]` | **Upcoming Events Dashboard & Search/Filter UI**<br>*Module:* `FrontendUI` | Display upcoming events (including sold-out events) sorted by `dateTime ASC`, with search/filter controls for `name`, `venue`, `category`, date range, and price range. | **AC-FR-016:** Applying filters calls `GET /api/events/search` and updates the displayed list; sold-out upcoming events remain visible. |
| **FR-017** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-08, AMB-09]` | **Ticket Booking & Disabled States**<br>*Module:* `FrontendUI` | Each event card has a "Book" button and ticket quantity selector (`>= 1`). "Book" button is disabled if `seatsAvailable === 0` or `event.dateTime <= now`. | **AC-FR-017:** Sold-out and started events show a disabled "Book" button; successful booking updates `seatsAvailable` in the UI. |
| **FR-018** | `[Assessment - Mandatory]`<br>`[Engineering Decision: AMB-08, AMB-10]` | **"My Bookings" Page & Cancellation UI**<br>*Module:* `FrontendUI` | Display logged-in user's bookings sorted by `bookedAt DESC`. Show "Cancel" button only when `status === "confirmed"` and `event.dateTime > now`. | **AC-FR-018:** Cancelled or started-event bookings do not show an active "Cancel" button; clicking "Cancel" updates status to `cancelled`. |
| **FR-019** | `[Assessment - Mandatory]` | **Admin Event & Seat Management UI**<br>*Module:* `FrontendUI` | Render Admin-only forms to create, update (without direct seat editing), delete events, and add seats. Hidden from `USER` role. | **AC-FR-019:** `ADMIN` can perform all event/seat management actions via UI; `USER` does not see Admin controls. |

---

## 2. Non-Functional Requirements

- **NFR-001 (Persistence) `[Assessment - Mandatory]`:** Persistent database (PostgreSQL, MongoDB, or SQLite). In-memory-only databases are prohibited.
- **NFR-002 (Concurrency & Atomicity) `[Assessment - Mandatory]`:** Booking and cancellation must be atomic/transactional to prevent overselling, lost updates, and double seat restoration.
- **NFR-003 (TDD, Git & Test Coverage) `[Assessment - Mandatory]`:**
  - **Test-First Discipline:** Tests must be written *before* implementing production functionality.
  - **Red-Green-Refactor:** Commit history must demonstrate a clear `RED → GREEN → REFACTOR` progression, especially for backend domain and API logic.
  - **Meaningful Coverage:** Aim for high test coverage with meaningful test cases covering all business rules, validation rules, concurrency, and edge cases, backed by a generated test report.
  - **Frequent Descriptive Commits:** Commit changes frequently with clear, descriptive messages narrating the development journey.
  - **AI Co-Authorship:** Every commit where an AI tool assisted (boilerplate, tests, debugging, etc.) must include the `Co-authored-by` trailer preceded by two empty lines.
- **NFR-004 (Code Quality) `[Assessment - Mandatory]`:** SOLID principles, clean architecture, clear naming, and meaningful comments/docstrings.
- **NFR-005 (Usability & Responsiveness) `[Assessment - Mandatory]`:** Responsive React + Tailwind SPA across desktop and mobile viewports.
- **NFR-006 (Monetary Precision) `[Engineering Decision: AMB-11]`:** Financial calculations (`totalPrice = ticketPrice * tickets`) must use exact decimal / integer minor-unit arithmetic; IEEE-754 floating-point arithmetic is prohibited for money.
- **NFR-007 (Time Consistency) `[Engineering Decision: AMB-08]`:** All timestamps stored and compared in UTC.

---

## 3. User Roles and Permissions

- **Unauthenticated Guest:** May access `POST /api/auth/register` and `POST /api/auth/login` (and optional Google OAuth). Denied (`401`) on all `/api/events*` and `/api/bookings*` endpoints.
- **Authenticated User (`USER`):** May browse/search upcoming events (`GET /api/events`, `GET /api/events/search`), book tickets (`POST /api/events/:id/book`), view own bookings (`GET /api/bookings/me`), and cancel own future bookings (`POST /api/bookings/:id/cancel`).
- **Administrator (`ADMIN`):** Seeded via database seed mechanism (`AMB-03`). Has all `USER` permissions plus `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, and `POST /api/events/:id/add-seats`. Cannot cancel another user's booking.

---

## 4. Core Business Entities & 5. Relationships

- **`User`**: `id`, `name`, `email` (unique, normalized lowercase), `passwordHash` (nullable only if `FR-003B` Google OAuth is implemented), `role` (`USER` | `ADMIN`), `createdAt`, `updatedAt`.
- **`Event`**: `id`, `eventCode` (unique, trimmed uppercase), `name`, `venue`, `category`, `dateTime` (UTC), `ticketPrice` (exact decimal `>= 0`), `seatsAvailable` (integer `>= 0`), `createdAt`, `updatedAt`.
- **`Booking`**: `id`, `userId` (FK -> `User`), `eventId` (FK -> `Event`), `tickets` (integer `>= 1`), `ticketPriceAtBooking` (`[Engineering Decision]` exact decimal snapshot preserving the original per-ticket price at the time of booking, even if `Event.ticketPrice` changes later), `totalPrice` (exact decimal snapshot), `bookedAt` (UTC), `status` (`confirmed` | `cancelled`).
- **Relationships:** `User 1:N Booking`, `Event 1:N Booking`. `Event` cannot be deleted if any `Booking` references it (`409 Conflict`).

---

## 6. API Requirements Summary

- **Auth (Public):** `POST /api/auth/register`, `POST /api/auth/login` *(Optional: `GET /api/auth/me`, Google OAuth endpoint)*.
- **Events (Protected — JWT required):**
  - `GET /api/events` (`USER`/`ADMIN`) — upcoming events, `dateTime ASC`.
  - `GET /api/events/search` (`USER`/`ADMIN`) — `AND`-combined filters, partial case-insensitive `name`/`venue`, upcoming only, `dateTime ASC`.
  - `POST /api/events` (`ADMIN` only).
  - `PUT /api/events/:id` (`ADMIN` only) — complete update, excludes `seatsAvailable`.
  - `DELETE /api/events/:id` (`ADMIN` only) — `409 Conflict` if bookings exist.
  - `POST /api/events/:id/add-seats` (`ADMIN` only) — `{ "seats": N }`, rejects past events.
- **Bookings (Protected — JWT required):**
  - `POST /api/events/:id/book` (`USER`/`ADMIN`) — `{ "tickets": N }`.
  - `GET /api/bookings/me` (`USER`/`ADMIN`) — caller's bookings, `bookedAt DESC`.
  - `POST /api/bookings/:id/cancel` (Booking Owner only) — before `event.dateTime`.

---

## 7. Business Rules & Validation Rules (Aligned with Decisions)

- **BR-01 (Event Code Uniqueness):** `eventCode` is trimmed and uppercased before validation/storage. Duplicates rejected (`409 Conflict`).
- **BR-02 (Ticket Count):** `tickets` must be a whole integer `>= 1` and `<= seatsAvailable`.
- **BR-03 (Past Event Cutoff):** An event is started/past when `event.dateTime <= current server UTC time`. Past events cannot be booked, cannot have seats added, and their bookings cannot be cancelled.
- **BR-04 (Price Calculation):** `totalPrice = event.ticketPrice * tickets` using exact decimal/integer minor-unit math. `ticketPrice >= 0` (free events allowed).
- **BR-05 (Multiple Bookings):** A user may place multiple separate bookings for the same event.
- **BR-06 (Cancellation & Seat Restoration):** Only the booking creator may cancel, only when `status === "confirmed"` and `event.dateTime > now`. Atomically sets `cancelled` and restores `tickets` to `seatsAvailable`.
- **BR-07 (PUT & Seat Isolation):** `PUT /api/events/:id` requires all editable event fields and ignores/rejects `seatsAvailable` mutations; seats are only added via `POST /api/events/:id/add-seats`.

---

## 8. Authentication, 9. Edge Cases, 10. Data Consistency & 11. Security

- **Auth & JWT:** `1h` configurable access-token TTL (`AMB-12`), `bcrypt`/`argon2` password hashing, RBAC middleware (`401` unauthenticated, `403` unauthorized), BOLA ownership check on `/cancel`.
- **Concurrency & Consistency:** Atomic conditional updates / DB transactions for `book` and `cancel` to prevent overselling, lost updates, and double seat restoration.
- **Security:** Public registration always forces `USER` role; `ADMIN` created only via DB seed; parameterized queries; strict type validation; no sensitive data in error responses.

---

## 12. Resolved Ambiguities & Engineering Decisions Log

| ID | Status | Decision Summary | Engineering Reasoning |
| :--- | :---: | :--- | :--- |
| **AMB-01** | **RESOLVED** | Keep `GET /api/events` and `GET /api/events/search` protected by JWT. | Strictly matches the assessment's `Events (Protected)` API specification and ensures uniform auth middleware across all event routes. |
| **AMB-02** | **RESOLVED** | Require `name`, `email`, `password`; normalize & enforce unique `email`. Google Sign-In noted as optional (`FR-003B`). | Provides clear user identity without bloating scope; email normalization prevents duplicate accounts (`User@x.com` vs `user@x.com`). |
| **AMB-03** | **RESOLVED** | Public registration always creates `USER`; `ADMIN` created via DB seed. | Prevents privilege escalation vulnerability while giving evaluators a deterministic way to test Admin flows. |
| **AMB-04** | **RESOLVED** | Reject `DELETE /api/events/:id` with `409 Conflict` if any booking records exist. | Preserves financial/booking audit history and prevents orphaned references in `GET /api/bookings/me`. |
| **AMB-05** | **RESOLVED** | Complete `PUT` updates; disallow direct `seatsAvailable` modification via `PUT`. | Aligns with REST `PUT` semantics and ensures all seat inventory changes go through `add-seats`, `book`, or `cancel`. |
| **AMB-06** | **RESOLVED** | Trim whitespace and uppercase `eventCode` before uniqueness check. | Prevents accidental near-duplicate codes (`evt-1` vs `EVT-1 `) and keeps lookups deterministic. |
| **AMB-07** | **RESOLVED** | Combine search filters with `AND`; case-insensitive partial match on `name`/`venue`; upcoming events only. | Matches standard user expectations for narrowing down upcoming events on a booking dashboard. |
| **AMB-08** | **RESOLVED** | Use UTC timestamps; event is started when `event.dateTime <= current server time`. | Eliminates timezone drift between client/server and defines an unambiguous boundary at `t = event.dateTime`. |
| **AMB-09** | **RESOLVED** | Include sold-out upcoming events in listings; Frontend disables "Book" button. | Directly satisfies the assessment UI rule ("disable if the event is sold out") and lets users see popular events. |
| **AMB-10** | **RESOLVED** | Allow multiple bookings per user per event; sort events `dateTime ASC`, bookings `bookedAt DESC`; reject `add-seats` on past events. | Supports realistic user behavior (buying extra tickets later), intuitive chronological sorting, and prevents mutating dead inventory. |
| **AMB-11** | **RESOLVED** | Allow free tickets (`0`); use exact decimal monetary calculations (no floats). | Supports free community events while eliminating IEEE-754 rounding bugs in `totalPrice`. |
| **AMB-12** | **RESOLVED** | JWT with configurable `1h` access-token expiry. | Balances security (short-lived token) with usability during a booking session. |

---

## 13. Assessment Alignment Check & Identified Gaps

1. **Alignment with Original Assessment:** All 11 API endpoints, all 5 core business rules, all 6 frontend feature areas, and all non-functional/process constraints (non-in-memory DB, TDD, SOLID, deliverables) have been documented in this SRS. Implementation and deliverable compliance are not yet complete and must be verified later through automated tests, Git commit history, and final submission checks.
2. **Contradictions / Tensions Checked:**
   - *Protected Events vs. Public Homepage (`AMB-01`):* Resolved cleanly—the SPA will present Login/Register first, then load the protected Upcoming Events dashboard once authenticated.
   - *`PUT` vs. `add-seats` (`AMB-05`):* Resolved cleanly—`seatsAvailable` is excluded from `PUT` and managed exclusively via `add-seats`, `book`, and `cancel`.
3. **Google Sign-In Note (`AMB-02` / `FR-003B`):**
   - **Important:** Google Sign-In is **not** in the original assessment and requires external OAuth client credentials. Keeping it `[Optional]` ensures the core assessment (`POST /api/auth/register` and `POST /api/auth/login`) remains self-contained and 100% testable offline/in CI.

---

## 14. Assessment Deliverables & Submission Requirements `[Assessment - Mandatory]`

All items below are **mandatory** assessment deliverables (not optional enhancements) and must be verified before final submission:

1. **Fresh Git Repository:**
   - Start a brand-new repository for this kata with the first commit dated after receiving the assessment (no reused or adapted repositories).
   - Submit via either a **public GitHub repository link** or a verified **Git bundle** (`git bundle create <your-full-name>.bundle --all` and `git bundle verify <your-full-name>.bundle`).
2. **AI Co-Authorship in Git History:**
   - Every commit where an AI tool was used must end with two empty lines followed by:
     `Co-authored-by: AI Tool Name <AI@users.noreply.github.com>`
3. **Comprehensive `README.md`:**
   - Clear explanation of the project.
   - Detailed local setup and run instructions for **both backend and frontend**.
   - Screenshots of the final application in action.
   - Mandatory section titled **exactly** `My AI Usage`, documenting:
     - Which AI tools were used.
     - How each tool was used.
     - Reflection on how AI impacted the workflow.
4. **Test Report:**
   - A test report showing the results of the automated test suite.
5. **Complete AI Chat History (`prompts/`):**
   - Store all AI chat sessions used for this assessment inside the root `prompts/` directory (or public share links).
   - Preserve original exported formats (`.md`, `.json`, `.jsonl`, or `.txt`); **do not summarize, edit, or convert** them (only redact credentials, personal information, or local file paths if needed).
6. **Optional Deployment (`[Optional]`):**
   - A live deployed application link (e.g., Vercel, Netlify, Heroku, AWS) for bonus points.
