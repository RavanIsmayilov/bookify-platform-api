# Bookify Platform API

A production-style, multi-tenant appointment and reservation management backend for clinics, beauty salons, consulting businesses, repair centers, and education providers. Built with NestJS, PostgreSQL, Prisma, Redis, and BullMQ.

This is a portfolio-grade backend demonstrating real scheduling algorithms, timezone-safe date handling, booking-conflict prevention at both the application and database level, concurrency control, multi-tenancy, payments, notifications, background jobs, and security hardening — not a CRUD tutorial.

[![CI](https://github.com/RavanIsmayilov/bookify-platform-api/actions/workflows/ci.yml/badge.svg)](https://github.com/RavanIsmayilov/bookify-platform-api/actions/workflows/ci.yml)

---

## Table of contents

- [Key features](#key-features)
- [Technology stack](#technology-stack)
- [Architecture overview](#architecture-overview)
- [Project structure](#project-structure)
- [Entity relationships](#entity-relationships)
- [Environment variables](#environment-variables)
- [Local setup](#local-setup)
- [Docker setup](#docker-setup)
- [Front end](#front-end)
- [Tests](#tests)
- [CI pipeline](#ci-pipeline)
- [Kubernetes](#kubernetes)
- [Monitoring](#monitoring)
- [Backup and recovery](#backup-and-recovery)
- [Diagnostics](#diagnostics)
- [Runbooks](#runbooks)
- [GitOps](#gitops)
- [Prisma commands](#prisma-commands)
- [Seed credentials](#seed-credentials)
- [Swagger / API docs](#swagger--api-docs)
- [Multi-tenancy strategy](#multi-tenancy-strategy)
- [Timezone strategy](#timezone-strategy)
- [Availability algorithm](#availability-algorithm)
- [Booking conflict-prevention strategy](#booking-conflict-prevention-strategy)
- [Booking lifecycle](#booking-lifecycle)
- [Hold-to-booking flow](#hold-to-booking-flow)
- [Payment and refund flow](#payment-and-refund-flow)
- [Reminder-processing flow](#reminder-processing-flow)
- [Security decisions](#security-decisions)
- [Manual verification steps](#manual-verification-steps)
- [Known limitations](#known-limitations)
- [Future improvements](#future-improvements)

---

## Key features

- **Multi-tenant** organizations with complete data isolation, derived strictly from the authenticated user (never from request bodies).
- **Role-based access control** (OWNER / ADMIN / MANAGER / STAFF) via reusable guards, not scattered `if` checks.
- **JWT auth** with short-lived access tokens, rotating refresh tokens, hashed refresh-token storage, and **refresh-token reuse detection** with full token-family revocation.
- **Deterministic, reusable availability engine** that accounts for service duration/buffers, staff qualifications, weekly schedules, exceptions (breaks, vacations, closures, holidays), existing bookings, active holds, minimum notice, and maximum advance booking window — with no N+1 queries.
- **Temporary booking holds** with Redis-cached availability, BullMQ-scheduled automatic expiry, and atomic, idempotent conversion into confirmed bookings.
- **Booking lifecycle state machine** (PENDING → CONFIRMED → CHECKED_IN → IN_PROGRESS → COMPLETED, with CANCELLED/NO_SHOW branches) with immutable snapshots and full history.
- **Database-level booking-conflict protection** via a PostgreSQL `EXCLUDE` constraint (using `btree_gist`) — a true last line of defense against race conditions, independent of application logic.
- **Optimistic concurrency control** (`version` field) on bookings for reschedule/lifecycle operations.
- **Idempotent** booking creation, hold creation/conversion, payment intents, and webhook processing.
- **Fake payment provider** (dev-safe, no external credentials) with intents, simulated success/failure, full/partial refunds, and signed webhooks.
- **Background jobs** (BullMQ) for hold expiry, notification delivery (with exponential backoff retries), and appointment reminders (deterministic job IDs, cancel-on-reschedule/cancel).
- **Immutable audit log** covering every meaningful business mutation.
- **Efficient reporting/dashboard endpoints** using database-side aggregation (`groupBy`, `aggregate`, raw `date_trunc` queries) — never loading full datasets into memory.
- **Public booking API** (unauthenticated) with stricter rate limiting, minimal data exposure, and enumeration-resistant hold tokens.
- **Consistent API envelope**, centralized error handling, Pino structured logging with sensitive-field redaction, Helmet, CORS, and readiness/liveness probes.

## Technology stack

Node.js 24 LTS · TypeScript (strict) · NestJS 11 · PostgreSQL 16 · Prisma ORM 5 · Redis 7 · BullMQ · JWT + Passport · class-validator/class-transformer · Luxon · Swagger/OpenAPI · Pino (`nestjs-pino`) · Docker & Docker Compose · ESLint + Prettier · Jest · GitHub Actions · Trivy.

## Architecture overview

The codebase follows a **feature-based modular architecture** with a light separation between presentation (controllers/DTOs), application (services holding business logic), and infrastructure (Prisma, Redis, BullMQ, payment/notification providers behind interfaces). Controllers are thin; all business rules live in services. Infrastructure concerns are abstracted behind interfaces (`PaymentProviderPort`, `EmailProvider`, `SmsProvider`) so the domain never depends on a concrete vendor.

Two independent Node processes are built from the same codebase:

- **API process** (`src/main.ts`) — HTTP server, Swagger docs, all synchronous request handling.
- **Worker process** (`src/workers/main.ts`) — consumes BullMQ queues (hold expiry, notification delivery, reminders) with graceful shutdown. It shares the same Prisma schema and business modules but runs no HTTP server.

## Project structure

```text
src/
  config/                  Environment validation + typed configuration
  common/                  Cross-cutting concerns: guards, filters, interceptors,
                           decorators, error types, pagination, timezone/interval/
                           money utilities
  infrastructure/
    database/              PrismaService (connection lifecycle, health check)
    cache/                 RedisService (availability cache, pattern invalidation)
    queue/                 BullMQ root connection module
    logging/               Pino HTTP logging + redaction config
    notifications/         EmailProvider/SmsProvider interfaces + dev logger impls
    payments/              PaymentProviderPort interface + FakePaymentProvider
  modules/
    auth/                  Registration, login, refresh rotation, reuse detection
    organizations/         Tenant settings
    users/                 Org users + role management
    branches/               Branches (locations)
    services/               Service catalog + branch availability
    staff/                  Staff profiles, branch/service assignments, overrides
    customers/              Customer records, dedupe, private-notes protection
    schedules/              Weekly recurring schedules + exceptions
    availability/           Deterministic availability calculation engine
    holds/                  Temporary booking holds
    bookings/               Booking lifecycle state machine
    payments/               Payment intents, refunds, webhooks
    notifications/          Notification producer + in-app read/unread
    audit-logs/             Immutable audit trail
    reports/                Dashboard & analytics (DB-side aggregation)
    public/                 Unauthenticated public booking flow
    health/                 Liveness/readiness probes
  workers/                 BullMQ processors + worker process entry point
  app.module.ts
  main.ts
frontend/                  Web app (React), see Front end
prisma/
  schema.prisma
  migrations/              Including a hand-written EXCLUDE constraint migration
  seed.ts
```

## Entity relationships

```mermaid
erDiagram
    ORGANIZATION ||--o{ USER : employs
    ORGANIZATION ||--o{ BRANCH : has
    ORGANIZATION ||--o{ SERVICE : offers
    ORGANIZATION ||--o{ CUSTOMER : has
    USER ||--o| STAFF_PROFILE : "may be"
    STAFF_PROFILE }o--o{ BRANCH : "assigned to"
    STAFF_PROFILE }o--o{ SERVICE : qualified_for
    SERVICE }o--o{ BRANCH : "offered at"
    STAFF_PROFILE ||--o{ WEEKLY_SCHEDULE : works
    STAFF_PROFILE ||--o{ SCHEDULE_EXCEPTION : "has exceptions"
    BRANCH ||--o{ SCHEDULE_EXCEPTION : "has closures"
    BOOKING_HOLD }o--|| STAFF_PROFILE : reserves
    BOOKING_HOLD ||--o| BOOKING : converts_to
    BOOKING }o--|| BRANCH : at
    BOOKING }o--|| SERVICE : for
    BOOKING }o--|| STAFF_PROFILE : with
    BOOKING }o--|| CUSTOMER : by
    BOOKING ||--o{ BOOKING_HISTORY : logs
    BOOKING ||--o{ PAYMENT : "paid via"
    PAYMENT ||--o{ PAYMENT_EVENT : records
    ORGANIZATION ||--o{ AUDIT_LOG : records
    ORGANIZATION ||--o{ NOTIFICATION : sends
    NOTIFICATION ||--o{ NOTIFICATION_ATTEMPT : logs
```

## Environment variables

See [`.env.example`](.env.example) for the full list with sane development defaults. Highlights:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_HOST` / `REDIS_PORT` | Redis connection (cache + BullMQ) |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Separate secrets per token type (rotate independently) |
| `HOLD_TTL_SECONDS` | How long a booking hold stays active before auto-expiry |
| `MIN_BOOKING_NOTICE_MINUTES` / `MAX_ADVANCE_BOOKING_DAYS` | Booking policy guardrails |
| `CANCELLATION_DEADLINE_HOURS` | How close to the appointment a customer-initiated cancellation is still allowed |
| `REMINDER_OFFSETS_MINUTES` | Comma-separated minute offsets before the appointment to send reminders (default `1440,60`) |
| `PAYMENTS_WEBHOOK_SECRET` | HMAC secret used by the fake payment provider to sign/verify webhooks |

## Local setup

```bash
npm install
cp .env.example .env
# edit .env if needed (defaults work with the Docker Compose services below)

# start PostgreSQL + Redis only (skip the api/worker services for local dev)
docker compose up -d postgres redis

npx prisma generate
npx prisma migrate deploy
npm run seed

npm run start:dev      # API on http://localhost:3000
npm run worker:dev     # in a second terminal
```

## Docker setup

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f api
```

The `api` service runs `prisma migrate deploy` automatically on container start before launching the server. The web app is on http://localhost:8080 and passes `/api` calls to the `api` service.

## Front end

[`frontend/`](frontend) is the web app for the clinic's staff and its customers. Try the live demo at https://bookify-delta-ruddy.vercel.app: it has made-up data, needs no sign-in and runs without the API.

| Page | What it does |
| --- | --- |
| Calendar | One specialist's week: bookings, held times and free gaps. Click a gap to book it |
| Bookings | Confirm, check in, move or cancel a booking, and see its history |
| Customers | Find or add a customer and see their visits |
| Team | Weekly hours and time off |
| Reports | Revenue, popular services, busy hours, CSV export |
| `/book/<slug>` | Public page where a customer holds a time and books it |

React 19, TypeScript 7, Vite 8, Tailwind CSS 4, TanStack Router and Query, Base UI, Zod.

```bash
cd frontend
npm install
npm run dev         # http://localhost:5173, uses the API on port 3000
npm run dev:demo    # no API needed, src/demo answers in the browser
npm test            # unit tests
npm run test:e2e    # Playwright tests against the demo build, needs Chrome
```

## Tests

```bash
npm test                              # unit tests, no services needed
docker compose up -d postgres redis   # the integration tests need both
npm run prisma:migrate:deploy
npm run test:e2e
```

The integration tests run the real HTTP pipeline against PostgreSQL and Redis. One of them sends five concurrent requests for the same slot and checks that exactly one succeeds.

## CI pipeline

Every pull request and every push to `main` runs [`ci.yml`](.github/workflows/ci.yml):

| Job | What it checks |
| --- | --- |
| Lint, unit tests, build | ESLint, Prettier, type check, unit tests, `nest build` |
| Frontend checks | Biome, type check, unit tests, Playwright tests on desktop and phone sizes, dependency audit |
| Integration tests | Migrations and API tests against PostgreSQL and Redis containers |
| Dependency audit | Fails on high or critical vulnerabilities in production packages |
| Deploy to a k3d cluster | Tests the alert rules, installs the Helm chart, calls the API through the HTTPS ingress, then installs monitoring, checks that metrics, alerts and logs arrive, and runs the recovery drill |
| Terraform and Argo CD | Prepares a cluster with Terraform, deploys the chart with Argo CD, and checks that a manual change is undone |
| Build, scan and publish image | Starts the full Compose stack from the image, scans it with Trivy, and on `main` pushes it to GHCR as `sha-<commit>` and `latest` |

Third-party actions are pinned to commit SHAs; Dependabot proposes updates weekly.

## Kubernetes

Requires Docker, [k3d](https://k3d.io), kubectl and Helm (`brew install k3d kubectl helm`).

```bash
scripts/local-cluster.sh up      # create the cluster, build the image, deploy
open https://bookify.localhost:8443/docs
scripts/local-cluster.sh deploy  # redeploy after a change
scripts/local-cluster.sh down    # delete the cluster and its data
```

The chart in [`deploy/helm/bookify`](deploy/helm/bookify) deploys:

| Resource | Notes |
| --- | --- |
| API | Two replicas, startup/liveness/readiness probes, zero-downtime rolling updates, disruption budget, optional autoscaling |
| Migrations | Init container; Prisma's database lock makes it safe with several replicas |
| Worker | Separate Deployment, scaled independently of the API |
| PostgreSQL, Redis | Single-instance StatefulSets for local and test use; disable them to use managed services |
| Ingress | HTTPS with the TLS Secret named in `ingress.tlsSecret` |
| Access | Containers run as non-root with a read-only filesystem; network policies let only the API and worker reach the databases; a read-only support role can see workloads, events and logs but not Secrets |

The chart does not create secrets. It reads them from the Secret named in `existingSecret`; the local script generates random values.

Rate-limit counters are kept in memory, so each API replica counts separately.

## Monitoring

```bash
scripts/monitoring.sh install    # Prometheus, Alertmanager, Grafana, Loki, Alloy
scripts/local-cluster.sh deploy  # turns on Bookify's metrics, alerts and dashboard
scripts/monitoring.sh grafana    # open Grafana; the dashboard is called "Bookify"
```

- **Metrics**: the API and worker serve `/metrics` on a separate port that the ingress does not expose. They cover request rate, errors and latency per route, queue depth, and job results.
- **Alerts**: nine rules in [`alerts.yaml`](deploy/helm/bookify/files/alerts.yaml), with unit tests (`scripts/test-alerts.sh`). Health checks are left out of the error rate so they cannot hide real failures. Alerts show in Alertmanager; no receiver is configured by default.
- **Logs**: Alloy sends pod logs and Kubernetes events to Loki. Every API log line carries the `x-request-id`, so one request can be followed in Grafana: `{namespace="bookify"} | json | req_id="<id>"`.

## Backup and recovery

A CronJob dumps PostgreSQL every day, checks that the dump is readable, stores it with a checksum and deletes dumps older than 14 days. An alert fires if no backup succeeds for 26 hours.

```bash
scripts/backup.sh create      # back up now
scripts/backup.sh list
scripts/backup.sh download    # copy the newest dump off the cluster
scripts/backup.sh restore     # restore the newest dump
scripts/dr-drill.sh           # destroy the database volume and recover it (k3d only)
```

A restore goes into a new database that is then swapped in, so the previous one is kept and a wrong restore can be undone. CI runs the recovery drill on every change and reports the measured recovery time.

The backup volume is in the same cluster as the database, so losing the whole cluster loses both: copy dumps elsewhere with `download`. Redis is not backed up; reminders scheduled there are lost with its volume.

## Diagnostics

`scripts/diagnose.py` checks deployments, pods, jobs, volumes, backup age and error logs, and prints what is wrong. It only reads, and exits with 1 when it finds a problem.

## Runbooks

[`docs/runbooks`](docs/runbooks/README.md) (in Azerbaijani) covers deployment and rollback, backup and recovery, every alert, first-line troubleshooting, and an incident report template.

## GitOps

```bash
scripts/gitops.sh up      # needs Terraform and jq as well
scripts/gitops.sh status
scripts/gitops.sh ui      # open Argo CD
```

[Terraform](infra/terraform) prepares the cluster: a namespace that rejects privileged pods, random secrets, and Argo CD. Argo CD then deploys the chart from `main` and keeps the cluster equal to it: a release is a pull request that changes `image.tag` in [`application.yaml`](deploy/argocd/application.yaml), a rollback is a revert, and manual changes are undone.

The Terraform state contains the generated passwords, so it is ignored by Git. Use an encrypted remote backend for a shared cluster.

[`.gitlab-ci.yml`](.gitlab-ci.yml) has the lint, test, audit and image steps for GitLab. It has not been run on a GitLab instance yet.

## Prisma commands

```bash
npm run prisma:generate        # regenerate the Prisma Client
npm run prisma:migrate:dev     # create + apply a new migration (dev)
npm run prisma:migrate:deploy  # apply pending migrations (prod/CI)
npm run prisma:studio          # browse the database
npm run seed                   # run prisma/seed.ts
```

The initial migration (`prisma/migrations/20260101000000_init/migration.sql`) was generated from `schema.prisma` via `prisma migrate diff --from-empty --to-schema-datamodel` (no live database required), then hand-extended with a PostgreSQL `EXCLUDE` constraint that Prisma's schema DSL cannot express — see [Booking conflict-prevention strategy](#booking-conflict-prevention-strategy).

## Seed credentials

The seed script creates **two organizations** to demonstrate tenant isolation, each with an owner, admin, manager, and two staff members, all using the password below:

```text
Password (all seeded users): Passw0rd!2026
```

| Organization | Slug | Owner | Admin | Manager | Staff |
| --- | --- | --- | --- | --- | --- |
| Acme Wellness Clinic | `acme-wellness` | owner@acme-wellness.test | admin@acme-wellness.test | manager@acme-wellness.test | staff1@acme-wellness.test, staff2@acme-wellness.test |
| Bright Smile Studio | `bright-smile` | owner@bright-smile.test | admin@bright-smile.test | manager@bright-smile.test | staff1@bright-smile.test, staff2@bright-smile.test |

Each organization also seeds branches, services with varying durations/buffers, staff-branch/staff-service assignments (including overrides), recurring weekly schedules, a vacation exception, a branch closure, customers, bookings in multiple statuses (completed + paid, confirmed, pending, cancelled), an active hold, an expired hold, and audit records.

## Swagger / API docs

Once the API is running: **http://localhost:3000/docs**

The Swagger UI lets you walk the entire availability → hold → booking → payment flow manually: browse `GET /api/v1/availability`, create a hold with `POST /api/v1/holds`, confirm it with `POST /api/v1/bookings` (or the public equivalents under `/api/v1/public/organizations/{slug}/...`), then create a payment intent and simulate success.

## Multi-tenancy strategy

Every business resource carries an `organizationId`. The authenticated user's `organizationId` (from the validated JWT, re-verified against the database on every request) is the **only** source of tenant context — request bodies are never trusted for this. All Prisma queries filter by `organizationId` explicitly, and organization-scoped unique constraints (e.g. `@@unique([organizationId, code])` on branches) prevent cross-tenant collisions. A global `OrganizationActiveGuard` blocks all protected operations the moment an organization is deactivated, independent of individual user state.

## Timezone strategy

- Every organization/branch stores its own IANA timezone (validated with Luxon's `IANAZone.isValidZone`).
- **All timestamps are stored in UTC** in the database (`DateTime` columns with no timezone offset ambiguity).
- Local wall-clock time (weekly schedule `startLocalTime`/`endLocalTime`) is converted to UTC **only at the availability-engine boundary**, via `localTimeToUtc()`, which resolves the correct UTC offset for that specific calendar date — this is what makes DST transitions correct (a 9am start in `America/New_York` maps to a different UTC offset in January vs. July automatically).
- Calendar-date iteration in the availability engine walks days in the **branch's** timezone (or an explicitly requested response timezone), never the server's local timezone.
- All interval arithmetic (schedules, exceptions, bookings, holds) uses half-open UTC intervals `[start, end)`, so a slot ending at 10:00 never conflicts with one starting at 10:00.

## Availability algorithm

Implemented as a **pure, deterministic function** (`calculateAvailability` in `src/modules/availability/availability-calculator.ts`) that takes pre-fetched rows and returns slots — no I/O inside the algorithm itself, so it's easy to reason about in isolation.

For each calendar date in the requested range and each qualified staff candidate:

1. Look up applicable weekly-schedule intervals for that day of week, filtered by `effectiveFrom`/`effectiveUntil`.
2. Convert each local interval to a UTC interval and merge overlapping/adjacent ones.
3. Subtract all blocking intervals: staff exceptions (day off, break, vacation, custom interval), branch/organization exceptions (closures, holidays), existing non-cancelled bookings, and active holds — via half-open interval subtraction.
4. Slice the remaining free windows into slots on a configurable grid (`DEFAULT_SLOT_INTERVAL_MINUTES`), accounting for the service's buffer-before/duration/buffer-after (with per-staff duration overrides).
5. Discard slots that violate the minimum booking notice or maximum advance-booking window.

The service layer batches all database reads for the entire staff list and date range up front (no N+1 queries) and caches the computed result in Redis for 30 seconds, keyed by organization/branch/service/staff/date-range/timezone, invalidated whenever a booking or hold is created, cancelled, or rescheduled for that organization.

## Booking conflict-prevention strategy

Conflict prevention happens at **two independent layers**:

1. **Application layer** — before creating or rescheduling a booking (or hold), the service checks for any existing non-cancelled booking or active hold for that staff member whose `[blockedFrom, blockedUntil)` interval overlaps the requested one, where the blocked interval is `startAt - bufferBefore` through `serviceEndAt + bufferAfter`.
2. **Database layer** — Prisma's schema DSL cannot express PostgreSQL `EXCLUDE` constraints, so this is added by hand in `prisma/migrations/20260101000000_init/migration.sql`:

   ```sql
   CREATE EXTENSION IF NOT EXISTS btree_gist;

   ALTER TABLE "bookings"
     ADD CONSTRAINT "bookings_no_staff_overlap"
     EXCLUDE USING gist (
       "staffId" WITH =,
       tstzrange("blockedFrom", "blockedUntil", '[)') WITH &&
     )
     WHERE (status NOT IN ('CANCELLED', 'NO_SHOW'));
   ```

   An equivalent constraint exists on `booking_holds` for active holds. This guarantees, at the database engine level, that **no concurrency scenario** — however unlikely — can ever leave two overlapping bookings for the same staff member, even if two requests race past the application-level check simultaneously. The global exception filter maps the resulting Postgres error into a clean `409 BOOKING_CONFLICT` response.

Booking numbers are generated with a short collision-resistant alphabet and retried on the rare unique-constraint collision. Bookings carry a `version` column used for optimistic locking on reschedule/lifecycle transitions (a stale `version` produces a `409 OPTIMISTIC_LOCK_FAILURE`).

## Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: created (customer/API flow)
    [*] --> CONFIRMED: created (admin flow)
    PENDING --> CONFIRMED: confirm / payment succeeds
    PENDING --> CANCELLED: cancel
    CONFIRMED --> CHECKED_IN: check-in
    CONFIRMED --> CANCELLED: cancel
    CONFIRMED --> NO_SHOW: no-show
    CHECKED_IN --> IN_PROGRESS: start
    CHECKED_IN --> NO_SHOW: no-show
    CHECKED_IN --> CANCELLED: cancel
    IN_PROGRESS --> COMPLETED: complete
    COMPLETED --> [*]
    CANCELLED --> [*]
    NO_SHOW --> [*]
```

Every transition is an explicit command endpoint (`PATCH /bookings/:id/confirm`, `/check-in`, `/start`, `/complete`, `/cancel`, `/no-show`) — there is no generic "set status" endpoint. Every transition writes a `BookingHistory` row and an audit log entry.

## Hold-to-booking flow

```mermaid
sequenceDiagram
    participant C as Customer (public API)
    participant API as Bookify API
    participant DB as PostgreSQL
    participant Q as BullMQ

    C->>API: GET availability
    API->>DB: compute free slots
    API-->>C: slots

    C->>API: POST holds (staff, service, startAt)
    API->>DB: conflict check + insert hold (ACTIVE)
    API->>Q: schedule expire-hold job (delay = HOLD_TTL_SECONDS)
    API-->>C: hold token + expiresAt

    C->>API: POST bookings/confirm (holdToken, customer info)
    API->>DB: UPDATE hold SET status='CONVERTED' WHERE status='ACTIVE'
    Note over API,DB: Conditional UPDATE = race-free.<br/>Concurrent confirms: only one wins.
    API->>DB: create Booking (holdId, PENDING/CONFIRMED)
    API-->>C: booking confirmation

    Q--)API: expire-hold job fires (if not converted)
    API->>DB: UPDATE hold SET status='EXPIRED' WHERE status='ACTIVE'
```

## Payment and refund flow

```mermaid
sequenceDiagram
    participant Staff as Staff/Admin
    participant API as Bookify API
    participant Provider as Fake Payment Provider
    participant DB as PostgreSQL

    Staff->>API: POST payments/intents (bookingId)
    API->>Provider: createIntent(amount, currency)
    Provider-->>API: providerReference (authorized)
    API->>DB: create Payment (AUTHORIZED) + PaymentEvent

    Staff->>API: POST payments/:id/simulate-success
    API->>Provider: simulateSuccess(providerReference)
    Provider-->>API: signed webhook envelope
    API->>API: verify HMAC signature
    API->>DB: create PaymentEvent (unique webhookEventId, dedupes retries)
    API->>DB: update Payment -> PAID, confirm booking if PENDING
    API-->>Staff: 200 OK

    Staff->>API: POST payments/:id/refund { amount? }
    API->>API: assert refund <= amount - refundedAmount
    API->>Provider: refund(providerReference, amount)
    API->>DB: update Payment refundedAmount/status, create PaymentEvent
```

## Reminder-processing flow

```mermaid
sequenceDiagram
    participant API as Bookify API
    participant Q as BullMQ (reminders queue)
    participant W as Worker process
    participant DB as PostgreSQL
    participant N as Email/SMS provider (dev logger)

    API->>Q: on booking create/reschedule, add delayed jobs<br/>jobId = reminder:{bookingId}:{offsetMinutes}
    Note over API,Q: Deterministic job IDs make re-scheduling idempotent
    API->>Q: on cancel/reschedule, remove old reminder job IDs

    Q--)W: job becomes due (e.g. 24h or 1h before startAt)
    W->>DB: load booking, skip if cancelled/completed/no-show
    W->>DB: create Notification (deduped by dedupeKey)
    W->>Q: enqueue send-notification job (attempts=5, exponential backoff)

    Q--)W: send-notification job runs
    W->>N: send email or SMS
    W->>DB: record NotificationAttempt + update status (SENT/FAILED)
```

## Security decisions

- **Password hashing**: bcrypt with a configurable salt round count.
- **JWT**: separate secrets for access vs. refresh tokens; refresh tokens are stored **hashed** (SHA-256) with a `familyId`; **reuse of an already-rotated refresh token revokes the entire token family** (theft detection).
- **Rate limiting**: a generous global default plus stricter per-route overrides for auth (`10/60s`), the public booking API (`30/60s`), and payment webhooks (`60/60s`).
- **Validation**: global `ValidationPipe` with `whitelist: true` + `forbidNonWhitelisted: true` — unknown fields are rejected, not silently dropped-and-ignored.
- **Helmet** + explicit, environment-driven CORS origin list.
- **Request-body size limits** via configurable `BODY_LIMIT`.
- **Request/correlation IDs** (`X-Request-Id`) generated or propagated by middleware, included in every error response and log line.
- **Sensitive-field redaction** in Pino logs (passwords, tokens, refresh tokens).
- **Global exception filter** maps Prisma error codes (`P2002`, `P2025`, `P2034`, FK violations, and the raw Postgres exclusion-constraint violation) to clean, typed API errors — internal error details never leak to clients.
- **Webhook signature verification** (HMAC-SHA256) before any webhook payload is trusted.
- **Idempotency keys** honored on booking creation, hold creation/conversion, and payment intents.
- **No secrets committed to git** — `.env` is gitignored; `.env.example` documents every variable with safe defaults.

## Manual verification steps

To walk through the parts the automated tests do not cover:

1. `GET /health` and `GET /ready` return `200`.
2. `POST /api/v1/auth/register` creates an organization + owner; log in with `POST /api/v1/auth/login`.
3. As the owner, create a branch, a service, and a staff profile (attach an existing STAFF-role user), then a weekly schedule for that staff/branch.
4. Call `GET /api/v1/availability` for that service/branch/staff and confirm slots appear only within the configured schedule, respecting the minimum-notice window.
5. Create a hold (`POST /api/v1/holds`), then confirm it (`POST /api/v1/bookings/confirm` equivalent via the hold token) and verify the slot disappears from subsequent availability calls.
6. Try creating a second hold/booking for the exact same staff/time — expect a `409 BOOKING_CONFLICT` / `SLOT_UNAVAILABLE`.
7. Walk the booking through its lifecycle commands (`confirm` → `check-in` → `start` → `complete`) and confirm invalid transitions (e.g. `complete` before `start`) are rejected with `409 INVALID_STATE_TRANSITION`.
8. Create a payment intent, simulate success, and confirm the booking moves from `PENDING` to `CONFIRMED` automatically.
9. Refund the payment partially, then again for the remainder; a third refund attempt should fail with `PAYMENT_INVALID_AMOUNT`.
10. Check `GET /api/v1/audit-logs` and confirm every action above produced an entry.
11. Log in as a user from the **other** seeded organization and confirm none of the first organization's data is visible, even when guessing valid IDs.

## Known limitations

- **Login is by email only**, and email uniqueness is enforced **per organization**, not globally — if two different organizations happen to provision a staff member with the identical email address, login-by-email is ambiguous. Production systems typically resolve this via a login-time organization/subdomain selector; out of scope here.
- **In-app notifications** (`NotificationChannel.IN_APP`) exist in the schema/API, but the seeded/generated notification flow targets email/SMS to customers; the in-app channel is a scaffold for internal staff-facing alerts.
- **Payment "confirmation"** is modeled as part of the webhook flow (an intent is authorized, then a `payment.succeeded` webhook captures it) rather than as a separate explicit step — mirroring how real gateways like Stripe work.
- **CSV export** loads the full result set for the requested date range into memory before streaming it; very large exports would benefit from cursor-based streaming.
- **Test coverage is partial**: scheduling logic, booking concurrency, authentication and health checks are tested; payments, reports and notifications are not.
- **Webhook signature verification** re-serializes the parsed JSON body rather than verifying against the raw request bytes, which is adequate for the bundled fake provider but not how a production HMAC check against a real gateway (e.g. Stripe) should be wired (those require the raw, unparsed body).

## Future improvements

- Subdomain- or header-based tenant resolution for a globally unambiguous login flow.
- Streaming CSV export for large report ranges.
- A real payment provider adapter (Stripe) implementing the existing `PaymentProviderPort` interface, proving the abstraction.
- WebSocket/SSE push for real-time availability updates and in-app notifications.
- Soft-delete / data retention policies for GDPR-style customer data export and erasure.
