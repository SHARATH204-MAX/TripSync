# TripSync

**A collaborative trip planner.** Plan trips, build day-by-day itineraries, invite
friends, split expenses, see who owes whom and settle up — with invitations,
notifications and an admin console around it.

TripSync ships as **one process on one port**: a Spring Boot API and a React SPA
are served from the same origin on **:8080**, backed by MySQL (schema owned by
Flyway), Redis, local document storage and Resend for invitation e-mail.

| Layer | Stack |
| --- | --- |
| **Backend** | Spring Boot 4.1 · Java 25 · Spring Security (stateless JWT) · Spring Data JPA · Flyway · springdoc/OpenAPI · Actuator |
| **Frontend** | React 19 · Vite · hand-rolled router (no react-router) · zero runtime deps beyond React |
| **Infra** | MySQL 8.4 · Redis 7 · Docker Compose · multi-stage Maven image |
| **Serve** | Single port **8080** (production) or 3000+8080 (dev) |

---

## Contents

1. [What TripSync does](#1-what-tripsync-does)
2. [Tech stack](#2-tech-stack)
3. [Architecture — how it works end to end](#3-architecture--how-it-works-end-to-end)
4. [Domain model & database](#4-domain-model--database)
5. [API reference](#5-api-reference)
6. [Frontend architecture](#6-frontend-architecture)
7. [Security model](#7-security-model)
8. [Running the project](#8-running-the-project)
9. [Configuration](#9-configuration)
10. [Invitations & e-mail (Resend)](#10-invitations--e-mail-resend)
11. [Verifying it yourself](#11-verifying-it-yourself)
12. [Project layout](#12-project-layout)
13. [Known quirks & gotchas](#13-known-quirks--gotchas)
14. [Troubleshooting](#14-troubleshooting)
15. [Roadmap](#15-roadmap)

---

## 1. What TripSync does

Four loops cover the whole product:

| Loop | What the user does | Main endpoints |
| --- | --- | --- |
| **Plan** | Create a trip (title, destination, dates), add itineraries per day, order activities with times and costs | `POST /api/trips`, `POST /api/trips/{id}/itineraries`, `…/activities` |
| **Share** | Invite people by e-mail, assign `EDITOR` / `VIEWER` roles, upload trip documents (PDF/images) | `POST /api/trips/{id}/invitations`, `POST …/documents` |
| **Settle** | Log expenses with per-member splits, watch balances move, record settlements | `POST …/expenses`, `GET …/balances`, `POST …/settlements/settlements` |
| **Track** | See invitation received/accepted/rejected notifications, admins manage every account | `GET /api/notifications`, `GET /api/admin/users` |

A signed-in user always lands somewhere sensible: `/auth?redirect=…` sends them
back to the page that bounced them after login.

---

## 2. Tech stack

| Concern | Choice | Why it is here |
| --- | --- | --- |
| API framework | Spring Boot 4.1 (Java 25) | MVC + Security + JPA + Actuator in one runtime |
| Auth | Stateless JWT (HS384, 1 h TTL) signed from `JWT_SECRET` | No sessions → the API is horizontally scalable and works from any origin |
| Persistence | MySQL 8.4, `spring.jpa.hibernate.ddl-auto=validate` | Schema is **owned by Flyway**, Hibernate only verifies it |
| Migrations | Flyway `V1…V7` | Reproducible schema from an empty database |
| Cache | Redis 7 as `spring.cache.type=redis` (TTL 10 min) | Provisioned and health-gated; see [quirk #6](#13-known-quirks--gotchas) |
| API docs | springdoc-openapi → Swagger UI at `/swagger-ui.html` | Public, human-readable contract |
| UI build | Vite → `tripsync/src/main/resources/static` | The SPA is **inside the jar**, so one container serves everything |
| UI runtime | React 19 + two small context providers | Router and auth are ~100 lines each instead of a library |
| E-mail | Resend REST API (HTTPS, best-effort) | Invitations must never fail because of a mail provider |
| Packaging | Multi-stage Dockerfile (Maven build → Temurin 25 JRE) | Same image in dev and prod |

---

## 3. Architecture — how it works end to end

### 3.1 System architecture

```
┌─ BROWSER · React 19 SPA ─────────────────────────────────────────────────────────┐
│ pages:  Auth · Trips · TripDetail (5 tabs) · Notifications                       │
│         Invitations · Account · Admin                                            │
│ api/client.js → Bearer token · error parsing · 401 → logout                      │
└──────────────────────────────────────────────────────────────────────────────────┘
                       │  GET /  ·  /assets/**  ·  /api/**  +  Authorization: Bearer
                       ▼
┌─ tripsync-app :8080 · Spring Boot 4 · single origin ─────────────────────────────┐
│ ┌─ serving ─────────────────────┐   ┌─ security ───────────────────────────────┐ │
│ │ static/index.html             │   │ JwtAuthenticationFilter                  │ │
│ │ /assets/** (Vite)             │   │   JWT → UserDetails → context            │ │
│ │ SpaForwardController:         │   │ SecurityFilterChain                      │ │
│ │   /trips, /trips/5,           │   │   /api/**  → authenticated               │ │
│ │   /notifications, /account    │   │   actuator → ROLE_ADMIN                  │ │
│ │   /auth, /invitations/accept  │   │   everything else → public               │ │
│ └───────────────────────────────┘   └──────────────────────────────────────────┘ │
│                                        │  authenticated request                  │
│                                        ▼                                         │
│ ┌─ @RestController · DTO in → DTO out ─────────────────────────────────────────┐ │
│ │ auth · trip · itinerary · expense · settlement                               │ │
│ │ document · invitation · notification · admin                                 │ │
│ └──────────────────────────────────────────────────────────────────────────────┘ │
│                                        ▼                                         │
│ ┌─ @Service · @Transactional ──────────────────────────────────────────────────┐ │
│ │ membership · roles · splits · balances · invitations                         │ │
│ │ e-mail (best effort) · notifications · document rules                        │ │
│ └──────────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ persistence ────────┐   ┌─ cache ───────────────┐   ┌─ side effects ────────┐ │
│ │ Spring Data JPA      │   │ Redis · TTL 10 min    │   │ Resend e-mail         │ │
│ │ repositories         │   │ no @Cacheable yet     │   │ uploads/documents     │ │
│ └──────────────────────┘   └───────────────────────┘   └───────────────────────┘ │
└────────────┬───────────────────────────┬────────────────────────────┬────────────┘
             ▼                           ▼                            ▼
┌────────────────────────┐   ┌───────────────────────┐   ┌─────────────────────────┐
│ MySQL 8.4              │   │ Redis 7               │   │ Resend API (HTTPS)      │
│ tripsync_db            │   │ cache backend         │   │ file system             │
│ Flyway V1 … V7         │   └───────────────────────┘   └─────────────────────────┘
└────────────────────────┘
```

Three rules explain the whole diagram:

1. **Everything user-facing is one origin.** The browser never calls a second
   host, so there is no CORS and the JWT can be attached to every request.
2. **Controllers are thin, services own transactions.** Authorization checks live
   in the `@Service` methods (membership, owner-only, edit rights).
3. **Side effects are best-effort.** E-mail is the only outbound side effect, and
   its failure never rolls back an invitation.

### 3.2 Build & run pipeline

```
                          ┌──────────────────────────────────────────┐
                          │ frontend/src   (React 19 + Vite)         │
                          └──────────────────────────────────────────┘
                                                │  npm run build  ·  Vite production bundle
                                                ▼
                          ┌──────────────────────────────────────────┐
                          │ tripsync/src/main/resources/static/      │
                          │    index.html + hashed /assets/**        │
                          └──────────────────────────────────────────┘
                                                │  baked into the jar (build.outDir)
                                                ▼
                          ┌──────────────────────────────────────────┐
                          │ mvn clean package -DskipTests            │
                          │    multi-stage Dockerfile (Temurin 25)   │
                          └──────────────────────────────────────────┘
                                                │  docker compose build app
                                                ▼
                          ┌──────────────────────────────────────────┐
                          │ tripsync-app container   :8080           │
                          └──────────────────────────────────────────┘
                                                │  depends_on: mysql:8.4 :3307  ·  redis:7 :6379
                                                ▼
                          ┌──────────────────────────────────────────┐
                          │ http://localhost:8080                    │
                          └──────────────────────────────────────────┘

                 ⚠  static/ is generated and git-ignored — build the SPA first
```

> `src/main/resources/static/` is **generated and git-ignored**. Always run the
> frontend build before the image build, otherwise the image contains an API but
> no UI.

### 3.3 One request, end to end

```
React page        client.js           Security      Controller/Service          MySQL
   │                  │                  │                  │                     │
      tripsApi.get(5)
   ├──────────────────►                  │                  │                     │
   │                  │                  │                  │                     │
                          read token → Authorization: Bearer
   │                  │                  │                  │                     │
                         GET /api/trips/5
   │                  ├──────────────────►                  │                     │
   │                  │                  │                  │                     │
                                             verify JWT · load UserDetails · SecurityContext
   │                  │                  │                  │                     │
                                            dispatch (authenticated)
   │                  │                  ├──────────────────►                     │
   │                  │                  │                  │                     │
                                                               select trip + membership
   │                  │                  │                  ├─────────────────────►
   │                  │                  │                  │                     │
                                                               rows
   │                  │                  │                  ◄─────────────────────┤
   │                  │                  │                  │                     │
                         200 application/json (TripResponse)
   │                  ◄─────────────────────────────────────┤                     │
   │                  │                  │                  │                     │
      state → re-render
   ◄──────────────────┤                  │                  │                     │
   │                  │                  │                  │                     │
```

### 3.4 When authentication fails

The API answers **401** (not 403) for anonymous or expired tokens, which is the
signal the SPA uses to log out:

```
React page             client.js            Spring Security
   │                       │                       │
      any apiRequest
   ├───────────────────────►                       │
   │                       │                       │
                              GET /api/notifications (expired token)
   │                       ├───────────────────────►
   │                       │                       │
                              401  {"status":401,...}
   │                       ◄───────────────────────┤
   │                       │                       │
                               onUnauthorizedHandler() → clear token
   │                       │                       │
      redirect  /auth?redirect=...
   ◄───────────────────────┤                       │
   │                       │                       │
```

A *valid* token for a resource the user may not touch (e.g. `/api/admin/users`
as a plain user) returns **403** from the handler instead.

### 3.5 Invitations, e-mail and the fallback link

```
Owner SPA            Controller             Service                MySQL                 Resend
   │                     │                     │                     │                     │
      POST /invitations  {email, role}
   ├─────────────────────►                     │                     │                     │
   │                     │                     │                     │                     │
                            inviteMember()
   │                     ├─────────────────────►                     │                     │
   │                     │                     │                     │                     │
                                                   owner only · no self-invite · no OWNER role
   │                     │                     │                     │                     │
                                                  INSERT invitation PENDING · 48h · token hash
   │                     │                     ├─────────────────────►                     │
   │                     │                     │                     │                     │
                                                  POST /emails  (onboarding@resend.dev)
   │                     │                     ├───────────────────────────────────────────►
   │                     │                     │                     │                     │
                                                  202 accepted → emailSent = true
   │                     │                     ◄───────────────────────────────────────────┤
   │                     │                     │                     │                     │
                                                  4xx → WARN · emailSent = false · no rollback
   │                     │                     ◄───────────────────────────────────────────┤
   │                     │                     │                     │                     │
                                                  notification for an existing user
   │                     │                     ├─────────────────────►                     │
   │                     │                     │                     │                     │
                            201 {inviteLink, emailSent}
   │                     ◄─────────────────────┤                     │                     │
   │                     │                     │                     │                     │
      copy-link box when emailSent = false
   ◄─────────────────────┤                     │                     │                     │
   │                     │                     │                     │                     │
      GET /invitations/accept → index.html
   ├─────────────────────►                     │                     │                     │
   │                     │                     │                     │                     │
                            POST .../accept?token=...
   │                     ├─────────────────────►                     │                     │
   │                     │                     │                     │                     │
                                                  INSERT trip_members · ACCEPTED · notify
   │                     │                     ├─────────────────────►                     │
   │                     │                     │                     │                     │
                            200
   │                     ◄─────────────────────┤                     │                     │
   │                     │                     │                     │                     │
```

### 3.6 Serving the SPA and the API from one port

```
GET /some-path
     │
     ├───── /api/**  or  /auth/change-password                     ──▶  authenticate → @RestController
     ├───── /assets/**  ·  /  ·  /swagger-ui  ·  /actuator/health  ──▶  static file / endpoint
     ├───── /trips  ·  /trips/5  ·  /notifications  ·  /account    ──▶  SpaForwardController
     │                                                                 → forward:/index.html  →  React router
     ├───── /auth  ·  /invitations/accept  ·  /admin/users         ──▶  SpaForwardController
     │                                                                 → forward:/index.html  →  React router
     ├───── /anything else                                         ──▶  Spring MVC 404 (JSON — never forwarded)
     └─────
```

- `/` is handled by Spring Boot's welcome page (`static/index.html`).
- The forward list is **explicit**, so `/assets/**` and the API can never be
  swallowed by a catch-all and no static file is ever masked as HTML.
- Unknown paths answer `404` rather than a misleading auth error.

### 3.7 Backend layering

The backend is organised as **vertical slices** — each feature owns its
controller, service, repository, entities and DTOs:

```
com.tripsync
├── auth/        login, UserDetails, JwtService, JwtAuthenticationFilter, SecurityConfig
├── user/        register, change password, admin user management, bootstrap admin
├── trip/        trips, members, roles
├── itinerary/   itineraries + activities
├── expense/     expenses, splits, balances
├── settlement/  debt settlement records
├── document/    upload/download/delete + filesystem storage
├── invitation/  invitations + Resend e-mail + invite links
├── notification/ in-app notifications
├── common/      BaseEntity, GlobalExceptionHandler, ApiErrorResponse
└── config/      SpaForwardController, CacheConfig, OpenApiConfig, AdminBootstrapConfiguration
```

Dependency direction is always `controller → service → repository → entity`;
DTOs keep JPA entities out of the JSON.

---

## 4. Domain model & database

### 4.1 Entity relationships

```
┌─ users ──────────────┐     ┌─ trips ────────────────┐     ┌─ trip_members ───────┐
│ id            PK     │     │ id            PK       │     │ id            PK     │
│ full_name            │     │ title                  │     │ trip_id     FK       │
│ email      UK        │     │ destination            │     │ user_id     FK       │
│ password_hash        │     │ start_date             │     │ role                 │
│ role                 │     │ end_date               │     │ joined_at            │
│ status               │     │ status                 │     └──────────────────────┘
└──────────────────────┘     │ owner_id  FK ──▶ users │
                             └────────────────────────┘

┌─ invitations ──────────┐     ┌─ itineraries ────────┐     ┌─ activities ─────────┐
│ id            PK       │     │ id            PK     │     │ id            PK     │
│ trip_id     FK         │     │ trip_id     FK       │     │ itinerary_id FK      │
│ invited_by  FK         │     │ itinerary_date       │     │ title                │
│ invitee_email          │     │ notes                │     │ start_time           │
│ proposed_role          │     └──────────────────────┘     │ end_time             │
│ token_hash             │                                  │ display_order        │
│ expires_at             │                                  └──────────────────────┘
└────────────────────────┘

┌─ expenses ───────────┐     ┌─ expense_splits ───────┐     ┌─ settlements ────────┐
│ id            PK     │     │ id            PK       │     │ id            PK     │
│ trip_id     FK       │     │ expense_id   FK        │     │ trip_id     FK       │
│ paid_by     FK       │     │ user_id      FK        │     │ payer_id     FK      │
│ title                │     │ share_amount           │     │ payee_id     FK      │
│ category             │     └────────────────────────┘     │ amount               │
│ amount               │                                    │ settled_at           │
└──────────────────────┘                                    └──────────────────────┘

┌─ documents ──────────┐     ┌─ notifications ────────┐
│ id            PK     │     │ id            PK       │
│ trip_id     FK       │     │ recipient_id FK        │
│ uploaded_by FK       │     │ trip_id      FK        │
│ storage_key UK       │     │ notification_type      │
│ content_type         │     │ title                  │
│ file_size            │     │ message                │
└──────────────────────┘     │ is_read                │
                             └────────────────────────┘

  relationships ( ──▶ = one-to-many, arrow points at the "many" side ):

    users ──owns─────────────▶ trips
                │
                ├──has───────▶ trip_members    (trip_id, user_id)
                ├──sends─────▶ invitations     (trip_id, invited_by_id)
                ├──holds─────▶ itineraries     ──▶ activities (itinerary_id)
                ├──spends────▶ expenses        ──▶ expense_splits (expense_id, user_id)
                ├──settles───▶ settlements     (trip_id, payer_id, payee_id)
                ├──stores────▶ documents       (trip_id, uploaded_by_id)
                └──notifies──▶ notifications   (trip_id, recipient_id)

    FK → users also on: trip_members.user_id · expenses.paid_by_id ·
    expense_splits.user_id · documents.uploaded_by_id · notifications.recipient_id
```

Every table also carries `created_at` / `updated_at` (`datetime(6)`) from
`BaseEntity`, plus CHECK constraints on money (`amount > 0`,
`share_amount >= 0`, `payer <> payee`) and indexes on the hot paths
(`trip_members.user_id`, `notifications(recipient, is_read, created)`, …).

### 4.2 Migrations

| File | Creates |
| --- | --- |
| `V1__create_users_and_trips.sql` | `users`, `trips` (+ owner FK) |
| `V2__create_trip_collaborartion_and_itinerary.sql` | `trip_members`, `invitations`, `itineraries`, `activities` + indexes |
| `V3__create_expenses_and_settlements.sql` | `expenses`, `expense_splits`, `settlements` + indexes |
| `V4__add_invitation_token_hash.sql` | hashed invitation tokens |
| `V5__increase_invitation_token_length.sql` | wider token column |
| `V6__create_documents_table.sql` | `documents` |
| `V7__create_notification_table.sql` | `notifications` |

Flyway runs automatically at startup and validates on every boot; Hibernate is
set to `validate` so an accidental entity change fails fast instead of silently
altering production tables.

### 4.3 Three role systems

| Level | Values | Enforced by |
| --- | --- | --- |
| **Platform role** | `USER`, `ADMIN` | `@PreAuthorize("hasRole('ADMIN')")` on `AdminUserController`; `/actuator/info` & `/metrics` require `ADMIN` |
| **Account status** | `ACTIVE`, `DISABLED` | `UserDetails.disabled` — a disabled account cannot log in **and** its existing JWT stops authenticating |
| **Trip role** | `OWNER`, `EDITOR`, `VIEWER` | Service-level checks: owner-only invitations/deletes, members-only reads, viewers cannot edit the itinerary |

### 4.4 Money: how balances are computed

`BalanceService.getBalances(tripId)` folds four sources per member:

```
netBalance = totalPaid − totalShare + settlementsSent − settlementsReceived
```

- `totalPaid` — sum of `expenses.amount` where `paid_by = member`
- `totalShare` — sum of `expense_splits.share_amount` for that member
- `settlementsSent` / `settlementsReceived` — sums over `settlements`

**Positive = the trip owes them, negative = they owe the trip.** Settlements
are recorded, not inferred, so the numbers reconcile against the ledger.

---

## 5. API reference

Base URL: `http://localhost:8080`. All bodies are JSON (except multipart upload).
`Bearer` = `Authorization: Bearer <accessToken>`.

### 5.1 Auth & account

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | public | `201` | BCrypt hash, role `USER` |
| POST | `/auth/login` | public | `200` `{accessToken, tokenType, expiresIn}` | `401` on bad credentials |
| PATCH | `/auth/change-password` | Bearer | `204` | needs current + new password |

### 5.2 Trips & members

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| POST | `/api/trips` | Bearer | `201` `TripResponse` | caller becomes `OWNER` |
| GET | `/api/trips` | Bearer | `200` `[]` | trips the caller belongs to |
| GET | `/api/trips/{id}` | Bearer | `200` | members only, else `403` |
| PATCH | `/api/trips/{id}` | Bearer | `200` | owner only; `400` if end < start |
| DELETE | `/api/trips/{id}` | Bearer | `204` | owner only |
| GET | `/api/trips/{id}/members` | Bearer | `200` `[]` | includes role + `joinedAt` |
| PATCH | `/api/trips/{id}/members/{userId}/role` | Bearer | `200` | owner only; `400` when touching `OWNER` |
| DELETE | `/api/trips/{id}/members/{userId}` | Bearer | `204` | owner only; owner cannot be removed |

### 5.3 Itinerary & activities

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| POST | `/api/trips/{id}/itineraries` | Bearer | `200` | one row per trip-date (unique) |
| GET | `/api/trips/{id}/itineraries` | Bearer | `200` `[]` | |
| GET | `/api/trips/{id}/itineraries/{iid}` | Bearer | `200` | |
| PUT | `/api/trips/{id}/itineraries/{iid}` | Bearer | `200` | edit rights |
| DELETE | `/api/trips/{id}/itineraries/{iid}` | Bearer | `204` | edit rights |
| POST | `/api/trips/{id}/itineraries/{iid}/activities` | Bearer | `200` | `startTime`/`endTime` required, end after start |
| GET | `/api/trips/{id}/itineraries/{iid}/activities` | Bearer | `200` `[]` | ordered by `displayOrder` |
| PUT | `…/activities/{aid}` | Bearer | `200` | edit rights |
| DELETE | `…/activities/{aid}` | Bearer | `204` | edit rights |

### 5.4 Expenses, balances & settlements

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| POST | `/api/trips/{id}/expenses` | Bearer | `201` (empty) | category + amount + splits |
| GET | `/api/trips/{id}/balances` | Bearer | `200` `[]` | `403` (empty body) for non-members |
| POST | `/api/trips/{id}/settlements/settlements` | Bearer | `201` (empty) | ⚠️ the doubled segment is the real path — see [quirk #1](#13-known-quirks--gotchas) |

There is deliberately **no `GET /expenses`** — the UI works purely from
`/balances`.

### 5.5 Documents

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| POST | `/api/trips/{id}/documents` | Bearer | `201` `DocumentResponse` | multipart `file`; `application/pdf`, `image/jpeg`, `image/png`, `image/webp`; ≤ 10 MB |
| GET | `/api/trips/{id}/documents` | Bearer | `200` `[]` | members only |
| GET | `/api/trips/{id}/documents/{docId}/download` | Bearer | `200` binary | streamed from disk |
| DELETE | `/api/trips/{id}/documents/{docId}` | Bearer | `204` | owner **or** uploader |

### 5.6 Invitations

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| POST | `/api/trips/{id}/invitations` | Bearer | `201` `{invitationId, inviteeEmail, proposedRole, status, expiresAt, inviteLink, emailSent}` | owner only; e-mail best-effort |
| POST | `/api/trips/{id}/invitations/accept?token=…` | Bearer | `200` | invitee only, ≤ 48 h, `409` if already processed |
| POST | `/api/trips/{id}/invitations/reject?token=…` | Bearer | `200` | invitee only |

### 5.7 Notifications

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| GET | `/api/notifications` | Bearer | `200` `[]` | newest first, drives the nav badge |
| PATCH | `/api/notifications/{id}/read` | Bearer | `200` | only the recipient's own row |

Types: `INVITATION_RECEIVED`, `INVITATION_ACCEPTED`, `INVITATION_REJECTED`.

### 5.8 Admin (role `ADMIN` only)

| Method | Path | Success | Notes |
| --- | --- | --- | --- |
| GET | `/api/admin/users` | `200` `[]` | `403` for non-admins |
| GET | `/api/admin/users/{id}` | `200` | |
| PATCH | `/api/admin/users/{id}` | `200` | profile edit |
| PATCH | `/api/admin/users/{id}/status` | `200` | `ACTIVE` / `DISABLED` |
| PATCH | `/api/admin/users/{id}/reset-password` | `204` | refuses admin accounts |
| DELETE | `/api/admin/users/{id}` | `204` | refuses admin accounts |

### 5.9 Meta

| Path | Access | Purpose |
| --- | --- | --- |
| `/actuator/health` | public | `{"status":"UP"}` — used by the container healthcheck |
| `/actuator/info`, `/actuator/metrics/**` | `ADMIN` | operational metrics |
| `/swagger-ui.html`, `/v3/api-docs` | public | interactive API docs |

### 5.10 Error envelope

Handled exceptions return `ApiErrorResponse`:

```json
{
  "timeStamp": "2026-12-08T13:19:07.719",
  "status": 400,
  "error": "Validation Failed",
  "message": "Please correct the request fields",
  "path": "/api/trips",
  "validationErrors": { "title": "Trip title is required" }
}
```

Uncaught exceptions fall through to Spring's `/error` (`{"status":500,"error":...}`)
— `client.js` accepts **both** shapes, reading `message || error`.

---

## 6. Frontend architecture

### 6.1 Routing & guards

The router is ~60 lines: `RouterContext` subscribes to `popstate` and exposes
`pathname`, `search`, `searchParams` and `navigate()` (using `history.pushState`).

| Path | Screen | Guard behaviour |
| --- | --- | --- |
| `/auth` | sign in / register tabs | authenticated users are redirected to `?redirect=` |
| `/`, `/trips` | trip list + create | anonymous → `/auth?redirect=…` |
| `/trips/:id` | trip workspace, 5 tabs | auth; membership enforced by the API |
| `/notifications` | notification list, mark read | auth |
| `/invitations/accept?tripId=&token=` | accept / decline | auth; reads query params |
| `/account` | profile, session, change password | auth |
| `/admin/users` | user management | waits for `metadataLoading`, then requires `isAdmin` |
| anything else | not forwarded — the server answers `404` JSON | |

A path that *does* load the shell but matches no screen (e.g. `/trips/abc`)
renders the styled `NotFoundPage`; a completely unknown path such as `/nope`
never reaches React because `SpaForwardController` only forwards the seven
routes the SPA owns.

`App.jsx` decides the screen with plain `if` matching — no route library, no
bundle cost — and returns `<Redirect>` components for navigation side effects.

### 6.2 The two contexts

| Context | Holds | Notable behaviour |
| --- | --- | --- |
| `AuthContext` | `token`, `userEmail`, `isAdmin`, `unreadCount`, `metadataLoading` | persists the JWT in `localStorage`; decodes it for `exp`/`sub`; `refreshMetadata()` proves the token by hitting `/api/notifications` and `/api/admin/users`; registers `setOnUnauthorized(logout)` so any `401` clears the session and redirects |
| `RouterContext` | current location + `navigate` | `searchParams` is derived each render |

Because the JWT contains **only `sub` (email)**, the role information the UI
needs is fetched after login: `isAdmin` comes from a successful
`/api/admin/users` probe, and per-trip roles come from `/api/trips/{id}/members`
matched against the same email (`TripDetailPage` derives `canEdit` / `isOwner`).

### 6.3 API layer

`src/api/client.js` is the only place that touches `fetch`:

- injects `Authorization: Bearer` unless `skipAuth` (login/register)
- serialises JSON, passes `FormData` through untouched
- parses errors into `ApiError(status, message, fieldErrors)`
- fires the global `onUnauthorized` hook on `401`
- handles `204` (→ `null`) and non-JSON responses
- `apiDownload()` streams file downloads with the token attached

`src/api/endpoints.js` groups calls into `authApi`, `tripsApi`, `itinerariesApi`,
`expensesApi`, `documentsApi`, `invitationsApi`, `notificationsApi`,
`adminUsersApi`.

### 6.4 Screens and components

```
src
├── main.jsx                 React entry
├── App.jsx                  route matching + guards + 404
├── context/                 AuthContext, RouterContext
├── api/                     client.js, endpoints.js
├── components/
│   ├── Layout.jsx           top nav, notification badge, admin link, logout
│   ├── Alert.jsx, LoadingScreen.jsx
│   └── trip/                the five workspace tabs
│       ├── OverviewTab      trip summary + edit
│       ├── MembersTab       invite form, roles, copy-invite-link box
│       ├── ItineraryTab     days, activities, times, costs
│       ├── ExpensesTab      balances, add expense, record settlement
│       └── DocumentsTab     upload, preview list, download, delete
├── pages/                   Auth, Trips, TripDetail, Notifications,
│                            Invitations, Account, AdminUsers, NotFound
└── styles/index.css         the whole design system (one stylesheet)
```

`TripDetailPage` loads `trip` + `members` once, then each tab fetches its own
data on mount — so switching tabs never blocks on a single monolithic request.

### 6.5 Styling

One hand-written stylesheet (`styles/index.css`) defines the tokens
(`--ink`, spacing, radii) and the full class vocabulary (`card`, `subcard`,
`btn btn-primary`, `field`, `data-table`, `badge-pill`, `workspace-tab`, …).
No CSS framework, no runtime CSS-in-JS.

---

## 7. Security model

`SecurityConfig` is the single source of truth:

```java
.requestMatchers("/api/**", "/auth/change-password").authenticated()
.requestMatchers("/actuator/info", "/actuator/metrics", "/actuator/metrics/**").hasRole("ADMIN")
.anyRequest().permitAll()   // SPA shell, /assets/**, login, register, swagger, health, /error
```

Additional behaviour:

- **CSRF disabled, sessions `STATELESS`** — the JWT is the only credential.
- **`JwtAuthenticationFilter`** runs before authorization: it verifies signature
  and expiry, reloads the user from the database, and skips disabled accounts.
  Malformed tokens simply leave the context empty (no 500s).
- **`@EnableMethodSecurity`** makes `@PreAuthorize` on the admin controller
  actually execute — without it, every authenticated user would pass.
- **Anonymous API calls return `401`** from a custom entry point (not `403`), which
  is what triggers the SPA's auto-logout; authorization failures return `403`.
- Passwords are **BCrypt**; invitation tokens are random 32-byte values stored
  only as **SHA-256 hex**, so a database leak cannot replay invites.
- Uploads are renamed to a random `UUID + extension`, validated against a content
  type allow-list and size cap, and stored outside any served path (download only
  through the controller).

---

## 8. Running the project

### 8.1 Prerequisites

- Docker + Docker Compose
- Node.js 20+ (only needed to rebuild the frontend)
- Ports **8080** (app), **3307** (MySQL), **6379** (Redis) free

### 8.2 Single-port run (the normal way)

```powershell
# 0. create your local secrets (once)
copy tripsync\.env.example tripsync\.env   # then edit the values

# 1. build the SPA into the backend's static resources
npm --prefix frontend run build

# 2. build the image (assets are baked into the jar) and start everything
docker compose -f tripsync/docker-compose.yml up -d --build app
```

Open **http://localhost:8080** — SPA, API, Swagger (`/swagger-ui.html`) and
health (`/actuator/health`) all on that one port.

MySQL (3307) and Redis (6379) are backing services; nothing user-facing needs
them exposed.

Infra only:

```powershell
docker compose -f tripsync/docker-compose.yml up -d mysql redis
```

### 8.3 Development (two ports, hot reload)

```powershell
# terminal 1 — API on 8080
docker compose -f tripsync/docker-compose.yml up -d mysql redis
$env:JWT_SECRET = '<from tripsync/.env>'
.\tripsync\mvnw -f tripsync spring-boot:run

# terminal 2 — Vite on 3000, proxies /auth, /api and /actuator to 8080
npm --prefix frontend run dev
```

`vite.config.js` handles both modes: `build.outDir` writes into the backend's
`static/`, and `server.proxy` forwards API prefixes during development.

### 8.4 Rebuild cheat-sheet

| You changed | Run |
| --- | --- |
| Frontend source | `npm --prefix frontend run build` then `docker compose -f tripsync/docker-compose.yml up -d --build app` |
| Java source | `docker compose -f tripsync/docker-compose.yml up -d --build app` |
| `.env` values | `docker compose -f tripsync/docker-compose.yml up -d --force-recreate app` |
| Migration SQL | `docker compose -f tripsync/docker-compose.yml up -d --build app` (Flyway applies on boot; never edit an applied migration) |

### 8.5 Seeded demo data

| Account | Password | Role on trip |
| --- | --- | --- |
| `demo@tripsync.dev` | `Password123` | `OWNER` of *Goa Getaway* (#2) and *Email Verification Trip* (#4) |
| `friend@tripsync.dev` | `Password123` | `EDITOR` on trip #2 |
| `guest@tripsync.dev` | `Password123` | pending invitation on trip #2 |

Trip #2 contains an itinerary, an activity, an expense (45.50) and balances,
so every tab has data on first open.

---

## 9. Configuration

Secrets live in `tripsync/.env` (git-ignored) and are injected as environment
variables; `application.properties` supplies the defaults.

Start from the committed template — **never commit `tripsync/.env`**:

```powershell
copy tripsync\.env.example tripsync\.env     # Windows
# cp tripsync/.env.example tripsync/.env     # macOS / Linux
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `DB_USERNAME` / `DB_PASSWORD` | `root` / — | MySQL credentials |
| `DB_URL` | `jdbc:mysql://localhost:3306/tripsync_db` | overridden in compose to `mysql:3306` |
| `JWT_SECRET` | **required** | base64 secret, ≥ 48 bytes → HS384 |
| `PORT` | `8080` | HTTP port |
| `APP_BASE_URL` | `http://localhost:8080` | absolute base for invite links |
| `RESEND_API_KEY` | — | `re_…` key for invitation e-mail |
| `RESEND_FROM_EMAIL` | `onboarding@resend.dev` | sender address |
| `ADMIN_BOOTSTRAP_ENABLED` / `_EMAIL` / `_PASSWORD` / `_FULL_NAME` | `false` | seeds the first `ADMIN` account on startup |
| `DOCUMENT_STORAGE_DIR` | `uploads/documents` | where uploaded files are written |
| `DOCUMENT_MAX_SIZE_BYTES` | `10485760` (10 MB) | upload cap (mirrored in `spring.servlet.multipart`) |
| `REDIS_HOST` / `REDIS_PORT` | `localhost:6379` | overridden in compose to service names |

Tunables that are properties rather than env vars: JWT TTL (3600000 ms),
invitation expiry (48 h), cache TTL (600000 ms).

---

## 10. Invitations & e-mail (Resend)

Flow: owner submits e-mail + role → a `PENDING` invitation is **committed first**
→ the e-mail is attempted → the API answers `201` with `inviteLink` **and**
`emailSent`.

```json
{
  "invitationId": 4,
  "tripId": 4,
  "inviteeEmail": "someone@example.com",
  "proposedRole": "EDITOR",
  "status": "PENDING",
  "expiresAt": "2026-12-10T13:55:58Z",
  "inviteLink": "http://localhost:8080/invitations/accept?tripId=4&token=…",
  "emailSent": true
}
```

Design decisions worth knowing:

- **Sending is inside `try/catch`.** Resend rejecting a send logs a `WARN` and
  sets `emailSent: false`; it never rolls back the invitation or turns into a 500.
- **`inviteLink` is always returned**, so the UI can show a copy box whenever
  e-mail cannot be trusted. The link itself is a normal SPA deep link: the
  browser loads `index.html`, React reads `tripId` + `token`, and only then calls
  `POST …/accept`.
- **Success is logged too** (`Resend accepted invitation e-mail … {"id":…}`), so
  "did it send?" is answerable from `docker logs tripsync-app`.

> ⚠️ **Resend testing mode.** Until you verify a domain at
> [resend.com/domains](https://resend.com/domains), Resend only delivers test
> e-mail **to your own Resend account address**; other recipients get a `403`/`422`
> and the API responds with `emailSent: false`. After verifying, set
> `RESEND_FROM_EMAIL=noreply@yourdomain.com` and
> `docker compose -f tripsync/docker-compose.yml up -d --force-recreate app`.
> Nothing else needs to change — the shareable link covers delivery in the meantime.

---

## 11. Verifying it yourself

Health and static shell:

```bash
curl -i http://localhost:8080/                    # 200 text/html
curl -i http://localhost:8080/trips/5             # 200 text/html (SPA forward)
curl -i http://localhost:8080/actuator/health     # 200 {"status":"UP"}
curl -i http://localhost:8080/assets/index-*.js   # 200 text/javascript (from index.html)
```

Auth and authorization:

```bash
# anonymous → 401 (drives the SPA auto-logout)
curl -i http://localhost:8080/api/trips

# sign in
curl -i -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@tripsync.dev","password":"Password123"}'

# valid token → 200
curl -i http://localhost:8080/api/trips -H "Authorization: Bearer $TOKEN"

# plain user hitting an admin route → 403 (proves @EnableMethodSecurity works)
curl -i http://localhost:8080/api/admin/users -H "Authorization: Bearer $TOKEN"
```

Invitation round-trip (watch `docker logs tripsync-app` for the Resend result):

```bash
curl -i -X POST http://localhost:8080/api/trips/2/invitations \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"email":"someone@example.com","role":"EDITOR"}'
# 201 with inviteLink + emailSent
```

A useful smoke test for the UI without a browser is `vite.ssrLoadModule` +
`renderToString` over every route in both anonymous and authenticated modes — it
catches render-time crashes in `App.jsx`, the contexts and all eight pages.

---

## 12. Project layout

```
TripSync/
├── README.md                     ← you are here
├── frontend/                     React SPA
│   ├── index.html
│   ├── vite.config.js            outDir → backend static/, dev proxy → :8080
│   └── src/
│       ├── main.jsx  App.jsx
│       ├── api/       client.js  endpoints.js
│       ├── context/   AuthContext.jsx  RouterContext.jsx
│       ├── components/ Layout  Alert  LoadingScreen  trip/*Tab
│       ├── pages/      Auth  Trips  TripDetail  Notifications
│       │               Invitations  Account  AdminUsers  NotFound
│       └── styles/     index.css
└── tripsync/                     Spring Boot API
    ├── Dockerfile                multi-stage Maven → Temurin 25 JRE
    ├── docker-compose.yml        mysql + redis + app
    ├── .env                      secrets (git-ignored)
    ├── pom.xml
    └── src/main/
        ├── java/com/tripsync/    auth, user, trip, itinerary, expense,
        │                         settlement, document, invitation,
        │                         notification, common, config
        └── resources/
            ├── application.properties
            ├── db/migration/     V1 … V7 (Flyway)
            └── static/           generated SPA build (git-ignored)
```

**Suggested reading order** for someone new to the codebase:

1. `config/SpaForwardController.java` + `auth/security/SecurityConfig.java` — how one port serves both apps
2. `trip/` slice end-to-end — the canonical controller → service → repository pattern
3. `invitation/service/TripInvitationService.java` — the most involved business flow (tokens, roles, e-mail, notifications)
4. `frontend/src/App.jsx` → `context/AuthContext.jsx` → `api/client.js` — how routing and auth work
5. `expense/service/BalanceService.java` — the money math

---

## 13. Known quirks & gotchas

Read these before debugging — each one is intentional or at least understood:

1. **Settlement path has a doubled segment:** `POST /api/trips/{tripId}/settlements/settlements`
   (class mapping + method mapping both contain `settlements`). The frontend
   calls it as-is, so changing one side breaks the feature.
2. **No expense list endpoint.** `/balances` is the only read model; the
   Expenses tab shows per-member totals, not a per-expense ledger.
3. **Validation field errors don't reach the UI.** The server returns
   `validationErrors`, `client.js` reads `fieldErrors` — so only the generic
   `message` is surfaced.
4. **Uncaught domain exceptions become `500`.** `ResourceNotFoundException` and
   `IllegalArgumentException` have no handler, so they fall through to Spring's
   `/error` (different JSON shape than `ApiErrorResponse`).
5. **The JWT carries only `sub` (email).** No roles or userId claims — the SPA
   derives `isAdmin` from a metadata probe and trip roles from the members list.
6. **Redis is provisioned but unused.** `spring.cache.type=redis` and
   `@EnableCaching` are on, yet there is no `@Cacheable` call site, so Redis
   currently contributes little beyond health checks.
7. **Uploaded files are not on a Docker volume.** `uploads/documents` lives inside
   the container, so `--force-recreate` keeps the DB rows but loses the bytes.
8. **Resend testing mode** limits delivery to the account's own address
   (see [§10](#10-invitations--e-mail-resend)).
9. **`static/` is generated.** Forgetting `npm run build` before an image build
   yields a working API with a blank UI.
10. **Notification controller mapping is `"api/notifications"` without a leading
    slash** — Spring normalises it, but it is inconsistent with every other controller.
11. **Activity creation requires `startTime` and `endTime`** (`@NotNull`);
    `displayOrder` is optional and defaults to `0`.
12. **Invitation tokens are single-use and expire after 48 h**; the raw token is
    returned exactly once (in `inviteLink`), only its SHA-256 hash is stored.
13. **"Mark all read" fans out one request per notification.** There is no batch
    endpoint, so `NotificationsPage` fires a `PATCH` for every unread item in
    parallel — fine for a handful, wasteful at a few hundred.
14. **Deep-link forwarding is an explicit list.** Only the seven SPA routes are
    forwarded, which keeps static assets and the API safe but means arbitrary
    unknown URLs return JSON `404` instead of the in-app 404 screen.

---

## 14. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| API works, UI is blank/404 | `static/` never built | `npm --prefix frontend run build`, rebuild image |
| Instant redirect to `/auth` on every page | expired JWT (1 h) or changed `JWT_SECRET` | log in again; if the secret changed, all tokens are invalid by design |
| `403` on `/api/admin/users` | account role is `USER` | seed an admin via `ADMIN_BOOTSTRAP_*` and restart |
| `/actuator/health` → `DOWN` | MySQL or Redis unreachable | `docker compose ps`, check `tripsync-mysql` / `tripsync-redis` |
| Flyway fails at startup | migration edited after being applied, or checksum mismatch | never edit applied migrations; add a new `V8__…` |
| Invite created but no e-mail | invalid key, unverified domain, or testing-mode recipient | `docker logs tripsync-app`, look for the `WARN`/`Resend accepted` lines, use `inviteLink` |
| Port 8080 already in use | another service | change `PORT` in compose and its `ports` mapping |
| Login returns `401` with correct credentials | account `DISABLED` (admin action) | re-enable it from `/admin/users` |
| Upload rejected | wrong content type or > 10 MB | `application/pdf`, `image/jpeg`, `image/png`, `image/webp` only |

---

## 15. Roadmap

Ideas that would follow naturally from the current architecture:

- `GET /api/trips/{id}/expenses` ledger + expense detail/undo
- Put Redis to work: `@Cacheable` on trip/member reads with `@CacheEvict` on writes
- Persist uploads (volume or object storage) so documents survive redeploys
- Refresh tokens / server-side revocation, and per-device session list
- Real-time notifications (WebSocket or SSE) instead of fetch-on-load
- Per-day budgets and trip budget roll-up (`trips.budget` exists but is unused)
- Invitation management UI (list, revoke, resend) for the owner
- CI: build both apps, run the Flyway-backed integration tests, publish the image
