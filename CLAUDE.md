# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

CASE/404 is a noir-themed case-file manager (cases, suspects, evidence) built for an Angular Development course module. It has three parts: an Angular 22 frontend (`frontend/`), a Spring Boot 3 / Java 21 REST API (`backend/`) and PostgreSQL 16, all wired together by `docker-compose.yml`. `docs/`, `rapport/` and `presentation/` hold course deliverables, not code.

## Commands

Full stack (app on :4200, API on :5000, Swagger UI at http://localhost:5000/swagger):
```bash
docker compose up --build
docker compose down -v          # also wipes the database volume
```

Backend (`cd backend`):
```bash
DB_PASSWORD=case404_dev_password SERVER_PORT=5000 mvn spring-boot:run   # needs Postgres on localhost:5432
mvn test
mvn test -Dtest=CaseFileServiceTest                 # single test class
mvn test -Dtest=CaseFileServiceTest#methodName      # single test method
```
The compose `db` service does not publish 5432. To run the API outside Docker against it, add `ports: ["5432:5432"]` to `db`.

Frontend (`cd frontend`):
```bash
npm start                       # ng serve; proxy.conf.json forwards /api to localhost:5000
npm run build
npm test                        # ng test (Vitest + jsdom, not Karma)
npx ng test --include src/app/shared/pipes/pipes.spec.ts   # single spec file
```
Prettier is configured (`.prettierrc`). There is no separate lint script.

## Architecture

**Request path.** The browser only talks to one origin. In Docker, Nginx (`frontend/nginx.conf`) serves the built Angular app and proxies `/api/` to the `api` container on 8080. In dev, the Angular dev server does the same through `proxy.conf.json` to :5000. Frontend services always use relative URLs (`/api/cases`) and the API port is never hard-coded in app code. The API listens on 8080 inside the container, and compose maps it to host 5000.

**Backend layering** (`com.case404.api`): controller → service → repository, with entities in `model/` and records in `dto/`. Controllers never expose entities. Services map entities to `*Response.from(...)` DTOs and take validated `*Request` records. `CaseFile` owns `Suspect` and `Evidence` through `@OneToMany(cascade = ALL, orphanRemoval = true)`, so deleting a case removes its children. Suspects and evidence are listed per case with `?caseId=`. `CaseResponse` carries `suspectCount` and `evidenceCount`, and the dashboard totals are computed from those.

**Schema and seed data.** No migrations. `spring.jpa.hibernate.ddl-auto=update` builds the tables from the entities, so changing an entity changes the schema. `seed/DataSeeder` inserts sample case "001 – The Last Photograph" only when the case table is empty. Its culprit is deliberately left out of the data.

**Error contract.** `exception/GlobalExceptionHandler` returns RFC 7807 `ProblemDetail` JSON: 400 with an `errors` map of field → message (from Bean Validation on request DTOs), 404 from `ResourceNotFoundException`, and 409 from `DuplicateCaseCodeException` (case `code` is unique). On the frontend, `core/utils/api-error.ts#apiErrorMessage` turns these into display strings: it flattens `errors`, falls back to `detail`, and treats status 0 as "API unreachable". If the error shape changes, keep both sides in sync.

**Frontend state.** Standalone components only. `core/services/*` are root-provided services that wrap `HttpClient` and keep state in private writable signals, exposed through `asReadonly()`. `CaseService` holds the full case list, along with `loading`/`error` signals and `computed` dashboard figures. Its create/update/delete calls update the signal in a `tap`, so lists stay current without a reload. `SuspectService` and `EvidenceService` hold only the children of the case being viewed (`loadByCase`).

**Routing.** Every page in `app.routes.ts` is lazy-loaded with `loadComponent`. Each form component handles both create and edit: `cases/new` vs `cases/:id/edit`, and for children `cases/:caseId/suspects/new` vs `suspects/:id/edit`. The component decides the mode from the route params. `cases/new` must stay above `cases/:id`.

**Validation in two places.** Frontend reactive-form validators in `shared/validators/custom-validators.ts` (`notFutureDate`, `evidenceCode`, `caseCode`) mirror the Bean Validation constraints on the backend request DTOs. Update both when a rule changes.

## Conventions

- The README's "Angular principles used" table maps course requirements to files. Keep it accurate when moving or renaming those pieces.
- Git workflow: one `feature/...` branch per feature, merged through pull requests, with tasks tracked as GitHub Issues.
- No secrets in the repo. DB credentials come from env vars (`.env.example`), and the defaults are dev-only.

## Professor's rules (never break)

- Repo layout: `README.md`, `docker-compose.yml`, `.env.example`, `/frontend`, `/backend`, `/docs`, `/rapport`, `/presentation`
- At least 2 entities with full CRUD, every endpoint documented in Swagger
- Angular: `@Input`/`@Output` reusable components, `@if`/`@for`, at least 1 custom pipe, services with DI, routing with params, reactive forms with a custom validator, HttpClient CRUD, state with services and Signals, unit tests of at least 1 service and 1 component
- Docker: multi-stage frontend Dockerfile (Node → Nginx), API Dockerfile, `.dockerignore`, `docker compose up --build` documented in the README
- Code copied or generated without understanding is sanctioned: external sources are cited in the README, and the student must be able to explain every line

## Working rules for the agent

- Plan first, then code, one small feature at a time
- Explain every change in simple words; the student must be able to defend it
- Never run git commit, push or merge; the student does the git steps
- Never read or write `.env`; never add a library without asking
- Never close, reuse or navigate a browser tab you did not open, and never launch a browser yourself
- Never use `taskkill /IM`; stop only a process whose PID you started
- UI: noir case-file style. Palette and fonts: the single source of truth is the :root block in frontend/src/styles.scss (Anton for page titles and the wordmark, Inter for everything else, no mono font). Do not copy hex values into docs. Red text and invalid borders use --stamp-text; --stamp is only for decorative uses (wordmark slash, board strings, heatmap fills). No generic "AI look": no gradients, glassmorphism, emoji icons or lorem ipsum
- After each feature, say which branch name to use and what the pull request contains

- Before planning any feature, read `.claude/skills/case404-prof-rules-check/SKILL.md` and say which rules apply. When I ask for an "audit", run that skill and only report, without editing.

## Product vision (keep in mind for every feature)

CASE/404 is a platform like LeetCode and Mario Maker. Anyone can create cases from their own creativity and solve cases made by other users. Each user's account page shows the cases they created and the cases they solved, plus a GitHub-style contribution heatmap: one square per day, redder the more cases that user solved that day. Design every feature (authors, ownership, solving, scoring, attempts with dates) so it supports this.