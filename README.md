# CASE/404

A case-file manager for detectives, with a noir interface. You open cases, log suspects and evidence, and keep the whole investigation in one place.

Built for the Angular Development module: Angular frontend, Spring Boot REST API documented with Swagger UI, PostgreSQL database, everything started with Docker.

## Run it

**Prerequisite:** Docker with Docker Compose.

```bash
docker compose up --build
```

| What | URL |
|---|---|
| Application | http://localhost:4200 |
| API | http://localhost:5000/api/cases |
| Swagger UI | http://localhost:5000/swagger |

The first start builds three images and takes a few minutes. The database is filled with a sample case ("The Last Photograph") the first time it starts.

Optional: copy `.env.example` to `.env` to choose your own database password. Without it, development defaults are used. No secret is stored in the repository.

Stop with `Ctrl+C`. To also wipe the database: `docker compose down -v`.

## Swagger UI

![Swagger UI](docs/swagger.png)

> TODO: take the screenshot at http://localhost:5000/swagger and save it as `docs/swagger.png`.

## Stack

| Part | Technology |
|---|---|
| Frontend | Angular (standalone components, Signals, reactive forms, HttpClient), SCSS |
| API | Spring Boot 3, Java 21, Spring Data JPA, Bean Validation, springdoc-openapi |
| Database | PostgreSQL 16 |
| Delivery | Docker, Docker Compose, Nginx |

## Repository layout

```
.
├── docker-compose.yml
├── .env.example
├── frontend/            Angular app + Dockerfile (Node build, then Nginx)
│   └── src/app/
│       ├── core/        models, services (HttpClient + Signals state), utils
│       ├── shared/      reusable components, custom pipes, custom validators
│       ├── features/    dashboard, cases, suspects, evidence pages
│       └── layout/      header and its account menu
├── backend/             Spring Boot API + Dockerfile
│   └── src/main/java/com/case404/api/
│       ├── controller/  REST endpoints + OpenAPI annotations
│       ├── service/     business logic
│       ├── repository/  database access
│       ├── model/       JPA entities
│       ├── dto/         request / response objects with validation
│       └── exception/   error handling (JSON errors)
├── docs/
├── rapport/
└── presentation/
```

## API

Three entities with full CRUD. Suspects and evidence belong to a case; deleting a case deletes them too.

Reading is public. Every write (`POST`, `PUT`, `DELETE`) needs a token, and only the author of the case or an ADMIN may change a case or anything inside it (a case without an author is ADMIN-only). The rule lives in one class, `CaseOwnership`, which `CaseFileService`, `SuspectService` and `EvidenceService` all call.

| Entity | Endpoints |
|---|---|
| Cases | `GET/POST /api/cases`, `GET/PUT/DELETE /api/cases/{id}` |
| Suspects | `GET /api/suspects?caseId=`, `POST /api/suspects`, `GET/PUT/DELETE /api/suspects/{id}` |
| Evidence | `GET /api/evidence?caseId=`, `POST /api/evidence`, `GET/PUT/DELETE /api/evidence/{id}` |

Errors come back as JSON: `400` with a per-field `errors` map, `401` for a wrong login or a missing token, `403` when a logged-in user is not the author of the case (and not an ADMIN), `404` when an id does not exist, `409` when a case number, username or email is already used.

### Authentication

The frontend has `/login` and `/register` pages. `AuthService` keeps the token and the user in Signals and saves the token in `localStorage`. When signed in, the header shows a round avatar button (the chosen glyph, else the first letter of the display name or username) that opens a menu with Profile, Edit profile (`/profile/edit`) and Log out; when signed out it shows only a Sign in link. An HTTP interceptor (`core/interceptors/auth.interceptor.ts`) adds `Authorization: Bearer <token>` to every `/api` request when logged in; a 401 on such a request logs the user out and sends them to `/login`. Reading pages (dashboard, case list, case detail) are public. The investigation room, the manager page and the create and edit pages are protected by `authGuard`: a logged-out user is sent to `/login?returnUrl=...` and brought back after signing in. `guestGuard` sends a signed-in user away from `/login` and `/register`.

| Endpoint | What it does |
|---|---|
| `POST /api/auth/register` | Creates an account (role `USER`). Password stored as a BCrypt hash, never returned. |
| `POST /api/auth/login` | Returns a JWT. |
| `GET /api/auth/me` | Returns the logged-in user. Needs `Authorization: Bearer <token>`. |

### Investigation room

`/cases/:id/investigate` (behind `authGuard`) is where a player reads the statements and the evidence, keeps private notes and accuses a suspect. It uses `GET /api/cases/{id}`, `GET /api/suspects?caseId=`, `GET /api/evidence?caseId=`, `GET /api/cases/{id}/my-status`, `GET /api/cases/{id}/my-solution` (`InvestigationService.mySolution()`) and `POST /api/cases/{id}/accuse` (`InvestigationService.accuse()`).

- The page keeps four independent `LoadState` signals (case, suspects, evidence, my-status), so one failing request never hides the others. One computed value (`mode`) decides if the player sees the form, the locked message, the solved view or the author message.
- The solution never lives in the frontend. A wrong answer only returns `{correct: false, attemptsLeft}` and the page shows "Incorrect. N attempts left." The explanation exists only in the answer to a correct accusation and in `GET /api/cases/{id}/my-solution`, and is kept in memory, never stored or logged. `my-status` never carries it: it only says `solved` and `pointsEarned` (null unless solved).
- After a refresh of a solved case, the page sees `solved: true` with no verdict in memory, so it calls `my-solution` and fills the verdict panel (points, explanation, key evidence). That request has its own loading, error and "Try again" states in the panel. The endpoint needs a token and answers `403` to anyone without a correct attempt on the case (never played, only wrong attempts, locked, or the author), `404` for a missing case.
- The case detail progress panel shows "Points earned: N" once the case is solved, instead of "Points available".
- Evidence content comes from the API. `readEvidenceContent()` (`core/models/evidence.model.ts`) checks its shape by type (`TABLE`/`RECORD` table, `DOCUMENT` text, `PHOTO` caption) and the viewer shows a message instead of breaking when it does not match.
- Private notes are saved in `localStorage` under `case404.notes.<username>.<caseId>` and never sent to the API.
- Points shown before answering (`pointsIfRight()`) follow the backend: 10 / 20 / 30 by difficulty, times 100% / 75% / 50% by attempt. The server decides the real points.
- Error handling: `403` the author cannot solve their own case, `409` already solved or no attempts left (the page asks `my-status` again), `400` ids not from this case, `401` handled by the interceptor.

### Contradiction flags

A player can flag that a statement is contradicted by an evidence item, and the server checks it against a hidden list.

| Endpoint | What it does |
|---|---|
| `POST /api/cases/{id}/flag` | Body `{statementId, evidenceId}`. Answers only `{correct, wrongFlagsLeft}`. Needs a token. |
| `GET /api/cases/{id}/my-flags` | The user's CORRECT flags (`found: [{statementId, evidenceId}]`) and `wrongFlagsLeft`. Needs a token. |

- Checks, in order: `404` no such case, `403` the author cannot flag, `409` the user already solved the case, `409` after 5 wrong flags, `400` the statement or the evidence is not from this case.
- The pairs are compared with the hidden `statement_contradictions` table through a yes/no query (`existsByStatementIdAndEvidenceId`). The explanation and the real pair are never returned, not even for a wrong flag. `FlagResponseLeakTest` checks the JSON keys.
- Every flag is stored in `contradiction_flags` (created by Hibernate like the other tables). A unique key on (user, case, statement, evidence) means a pair is stored once: flagging it again returns the same answer and does not use another of the 5 wrong flags. The count is made in the database, so a refresh or a new login resets nothing.
- Flags give no points and do not change the points formula.

### Contradiction authoring

The author of a case (or an ADMIN) says which evidence item contradicts which sentence a suspect said. This is what makes the flags above work on cases made in the app. It is optional: a case with no pair is still playable.

| Endpoint | What it does |
|---|---|
| `GET /api/cases/{id}/contradictions` | The saved pairs `{contradictions: [{statementId, evidenceId}]}`, an empty list while none is defined. Needs a token. |
| `PUT /api/cases/{id}/contradictions` | Same body. Replaces the whole list; an empty list removes every pair. Needs a token. |

- Checks, in order: `404` no such case, `403` not the author or an ADMIN (a case with no author is ADMIN-only), `400` the same pair twice, `400` a statement or evidence item that does not belong to this case. A missing id and an id from another case give the same `400` and the same message, so the answer never says whether an id exists elsewhere.
- The replace works by difference (`ContradictionService`): a pair that stays keeps its row and its stored explanation, a new pair is stored with an empty explanation. Delete-then-insert would break the unique key because Hibernate sends inserts before deletes.
- The pairs are never in a public response, and the explanation never leaves the server. `GET .../contradictions` has its own rule in `SecurityConfig` (the last rule of the file would make it public otherwise).
- Flags players already made are not recomputed when the author changes the list.
- Deleting a statement (a testimony with fewer lines), a suspect, an evidence item or the case also deletes the pairs that use it (`ON DELETE CASCADE`). Rewriting a line keeps the statement id, so the pair stays and follows the new text.
- Frontend: `ContradictionEditorComponent` (`features/cases/contradiction-editor`), under the solution editor on the manage page, with `ContradictionService` (a signal, `load` / `save`). One select lists the sentences grouped by suspect, one lists the evidence. Each add or remove sends the whole list. The editor says "Changes do not affect flags already made."

### Case board (private, frontend only)

On the investigation page a player can pin statements and evidence on a private board, connect two pinned items and write a short note on each pin. There is no backend change and no endpoint: the board never leaves the browser.

**Privacy: the board stays in this browser.** It is saved in `localStorage` under `case404.board.<username>.<caseId>`, one board per user and per case, and it is never sent to the API. Another account on the same case does not see it. It is not erased on logout (an expired token logs the user out by itself, and erasing would destroy their work), so on a shared computer the data stays in that browser profile until the browser data is cleared. The board stores only ids and the player's own notes, never the text of a statement or of evidence, and it uses only data the page already has: nothing hidden is revealed.

- **Pin buttons.** A `Pin` button sits next to `Flag` on every statement and next to `Examine` on every evidence row. They are real buttons, with `aria-pressed` for the state and the accessible names `Pin statement: <text>` and `Pin evidence: <code> <name>`. The board is not shown to the author of the case.
- **Board section** (after Evidence, before the private notes): a ruled row per pin with a plain-text note (280 characters at most, with a counter) and an `Unpin` button; two native selects (From, To) and a `Connect` button; a list of connections with a `Disconnect` button. A line of text under the heading is a live region (`role="status"`) that announces pinned, unpinned, connected, disconnected, and the short sentence of a refusal (same pin, already connected, board full...). After `Unpin` or `Disconnect` the focus moves to the next row, or to the heading.
- **Limits.** 60 pins, 100 connections, 280 characters per note. A connection has no direction, joins two different pins and exists once.
- **What is read back is not trusted** (`parseBoard`): bad JSON, a wrong version, a malformed pin, a duplicate, or a pin whose statement or evidence no longer exists is dropped, with the connections that used it. This check runs only when the suspects and the evidence have both loaded, so a failed load can never wipe a saved board.
- **If the browser refuses to read or write** (private window, blocked or full storage), nothing breaks: the board keeps working in memory and a neutral notice says that it will not be saved and lasts until the page is left. Every storage access is in `try/catch`.
- **Notes and texts are printed as plain text** (interpolation only, never `innerHTML`).
- **Files.** State: `core/services/board.service.ts` (signals), `core/models/board.model.ts`, `core/utils/board-storage.ts` (key, validation, safe read/write), `board-views.ts` (labels), `board-messages.ts` (the sentences). UI: `features/investigation/case-board` (a reusable component with `input()` / `output()` and no request of its own), the Pin buttons in `statements-panel` and in the evidence rows, and about 40 lines of wiring in `investigation.component.ts`.

### Profile

The account page of the logged-in user. There are no public profiles: the path has no id, and the user always comes from the token.

| Endpoint | What it does |
|---|---|
| `GET /api/users/me/profile` | `{username, displayName?, avatar?, totalPoints, solvedCount, createdCount, solved: [{caseId, title, difficulty, pointsEarned, solvedAt}], activity: [{date, count}]}`. `displayName` and `avatar` are left out when not set. Needs a token (`401` without one). |
| `PUT /api/users/me/profile` | Body `{displayName, avatar}`, returns the updated user (`{id, username, displayName, avatar, email, role, createdAt}`). Needs a token (`401` without one); `400` for an invalid value. |

- The data comes from the `attempts` table (correct attempts only). `solved` is most recent first. `createdCount` is the number of cases the user wrote.
- **Days are UTC days.** `solvedAt` is a UTC instant and each solve is counted on the UTC day it happened. A player far from UTC (for example late in the evening in America, or early in the morning in Asia) can see a solve on the day before or after their local date. The frontend shows the UTC date as is and does not convert it.
- `activity` is the heatmap data: cases solved per UTC day over the last 365 days (today minus 364 days up to today). Days with 0 are left out. `totalPoints`, `solvedCount` and `solved` cover all time, so an old solve leaves the heatmap but not the totals.
- A case can only be solved once per user (the accusation endpoint refuses a second correct attempt). The database has no unique constraint for it, so if several correct attempts ever existed for one case, only the earliest counts: one solve, its points, its day.
- The response holds no email, no explanation, no key evidence and nothing about other users. `ProfileResponseLeakTest` checks the JSON keys.

**Editing the profile** (`PUT /api/users/me/profile`, page `/profile/edit`):

- Two optional fields on the `users` table, added by `ddl-auto=update` as nullable columns (no data lost): `display_name` (max 40) and `avatar` (a preset key, null = show the initial).
- `displayName`: at most 40 characters (counted as sent, before trimming), no control or invisible characters (zero-width, right-to-left override, line separators). It is trimmed; empty or only spaces removes it. `avatar`: one of `magnifier`, `fedora`, `key`, `lantern`, `keyhole`, `pocket-watch`, `quill`, `stamp`, or null. There is no file upload and no URL, so nothing else can be stored. The list is checked on the server (`AvatarPresets`) and the same 8 keys are drawn by the frontend (`core/models/avatar.ts`); a test on each side pins them. An unknown key answers `400` with `errors.avatar`.
- There is no id in the path or the body: the user always comes from the token, so nobody can edit another account. The request has exactly two fields; `username`, `email`, `role` and the password hash can not be changed here (extra JSON fields are ignored, and tests check it). The display name and avatar are only returned to their owner (`/api/auth/me`, login, this profile); the public case, suspect and evidence responses are unchanged and still show only the author's username.
- The glyphs are small original SVG drawings (outlines, one color), drawn for this project: no icon library and no image files.

The cases, suspects and evidence endpoints are still open. Set `JWT_SECRET` (32+ characters) and `JWT_EXPIRATION_MINUTES` in `.env`; the defaults are for development only.

## Angular principles used

| Principle | Where |
|---|---|
| Reusable components, `@Input` / `@Output` | `shared/components`: status badge, confirm-delete button, form field. `features/investigation`: statements panel, evidence viewer, case notes, accusation form, verdict panel. `layout/account-menu`: the header avatar menu (`input()` username, displayName, avatar, `output()` loggedOut). `shared/components`: avatar (glyph or initial) and avatar picker (`input()` selected, `output()` selectedChange) |
| Control flow `@if` / `@for` | all page templates |
| Custom pipes | `caseRef` (001 → CASE/001), `statusLabel` |
| Services and dependency injection | `core/services` |
| Routing and route parameters | `app.routes.ts`, `/cases/:id`, lazy-loaded pages |
| Route guards and HTTP interceptor | `core/guards` (`authGuard`, `guestGuard`), `core/interceptors/auth.interceptor.ts` |
| Reactive forms and custom validators | `features/*/*-form`, `features/auth`, `shared/validators` (`notFutureDate`, `evidenceCode`, `caseCode`, `notBlank`, `usernameChars`, `displayNameChars` for the profile form, `atLeastOne` for the accusation form) |
| HttpClient, full CRUD | `core/services` |
| State with services and Signals | `CaseService` (signals + `computed` for dashboard figures), `AuthService` (token, user, `isLoggedIn`; `updateProfile` refreshes the user signal so the header changes at once, and ignores a late answer after a logout), the investigation page (`LoadState` signals + `computed` `mode`) |
| Private case board | `BoardService` (signals, saved in `localStorage` per user and case), `features/investigation/case-board`, pure helpers `core/utils/board-*.ts` |
| Unit tests | `*.spec.ts` (services, components, pipes, validators, interceptor, guard) |

## Development without Docker

```bash
# 1. database
docker compose up db            # or any local PostgreSQL

# 2. API (port 5000 to match the frontend proxy)
cd backend
DB_PASSWORD=case404_dev_password SERVER_PORT=5000 mvn spring-boot:run

# 3. frontend
cd frontend
npm install
npm start                       # http://localhost:4200, /api is proxied to :5000
```

> If you run the API outside Docker against the compose database, publish the database port first (add `ports: ["5432:5432"]` to the `db` service).

## Tests

```bash
cd frontend && npm test          # Angular (Vitest)
cd backend  && mvn test          # Spring Boot (JUnit + Mockito)
```

## Git workflow

One branch per feature (`feature/...`), small commits, merged through Pull Requests. Tasks are tracked as Issues on the GitHub Projects board.

## Credits and sources

- Fonts: [Newsreader](https://fonts.google.com/specimen/Newsreader) and [IBM Plex Mono](https://github.com/IBM/plex), both under the SIL Open Font License, installed through `@fontsource`.
- API documentation: [springdoc-openapi](https://springdoc.org/).
- Interface design: the [Impeccable](https://impeccable.style) design skill for Claude Code guided the investigation room layout. The noir style itself comes from `DESIGN.md`.
- Authentication: [Spring Security](https://spring.io/projects/spring-security) (BCrypt, filter chain) and [jjwt](https://github.com/jwtk/jjwt) (JWT creation and validation, Apache 2.0).
