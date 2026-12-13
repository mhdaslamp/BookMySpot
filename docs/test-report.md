# BookMySpot — Automated Test Report

## Summary
All backend unit tests, backend E2E/concurrency tests, frontend component tests, and production builds pass.

| Suite | Command | Result |
| :--- | :--- | :--- |
| **Backend Unit Tests** | `npm --prefix backend test` | **PASS** — 4 suites, 20 tests |
| **Backend E2E & Concurrency** | `cd backend && npx jest --rootDir . --testRegex ".*\.e2e-spec\.ts$" --runInBand` | **PASS** — 5 suites, 25 tests |
| **Frontend Vitest** | `npm --prefix frontend test` | **PASS** — 4 files, 7 tests |
| **Backend Build** | `npm --prefix backend run build` | **PASS** (`nest build`) |
| **Frontend Build** | `npm --prefix frontend run build` | **PASS** (`tsc -b && vite build`) |

## Covered Scenarios
- **Auth & RBAC:** Registration (`201`, normalized email, `USER` role, `409` duplicate, `400` role injection), Login (`200` + `1h` JWT, `401` invalid), `JwtAuthGuard` (`401`), `RolesGuard` (`403` for `USER` on Admin routes).
- **Events & Search:** Upcoming events (`dateTime ASC`, sold-out included), `AND`-combined search, Admin create/update/delete (`409` if bookings exist)/`add-seats` (`400` on past events).
- **Bookings & Concurrency:** Atomic `UPDATE ... RETURNING` seat deduction, `Decimal` `ticketPriceAtBooking` & `totalPrice`, overselling prevented under concurrent `Promise.all` requests, owner-only `GET /api/bookings/me`, and atomic owner-only cancellation + seat restoration (double-cancel prevented).
- **Frontend UI:** Auth forms, upcoming events dashboard, search/filters, disabled `Book Now` on sold-out/started events, `My Bookings` cancel confirmation, and Admin-only UI gating.
