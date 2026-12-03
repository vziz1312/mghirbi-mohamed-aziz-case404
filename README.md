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

The frontend has `/login` and `/register` pages. `AuthService` keeps the token and the user in Signals and saves the token in `localStorage`. When signed in, the header shows a round avatar button (the chosen glyph, else the first letter of the display name or username) that opens a menu with Profile, Edit profile (`/profile/edit`) and Log out; when signed out it shows only a Sign in link. An HTTP interceptor (`core/interceptors/auth.interceptor.ts`) adds `Authorization: Bearer <token>` to every `/api` request when logged in; a 401 on such a request logs the user out and sends them to `/login`. Reading pages (dashboard, case list, case detail) are public. The investigation page, the manager page and the create and edit pages are protected by `authGuard`: a logged-out user is sent to `/login?returnUrl=...` and brought back after signing in. `guestGuard` sends a signed-in user away from `/login` and `/register`.

| Endpoint | What it does |
|---|---|
| `POST /api/auth/register` | Creates an account (role `USER`). Password stored as a BCrypt hash, never returned. |
| `POST /api/auth/login` | Returns a JWT. |
| `GET /api/auth/me` | Returns the logged-in user. Needs `Authorization: Bearer <token>`. |

### Page d'enquête

`/cases/:id/investigate` (behind `authGuard`) is where a player reads the statements and the evidence, keeps private notes and accuses a suspect. It uses `GET /api/cases/{id}`, `GET /api/suspects?caseId=`, `GET /api/evidence?caseId=`, `GET /api/cases/{id}/my-status`, `GET /api/cases/{id}/my-solution` (`InvestigationService.mySolution()`) and `POST /api/cases/{id}/accuse` (`InvestigationService.accuse()`).

- The page keeps four independent `LoadState` signals (case, suspects, evidence, my-status), so one failing request never hides the others. One computed value (`mode`) decides if the player sees the form, the locked message, the solved view or the author message.
- The solution never lives in the frontend. A wrong answer only returns `{correct: false, attemptsLeft}` and the page shows "Incorrect. N attempts left." The explanation exists only in the answer to a correct accusation and in `GET /api/cases/{id}/my-solution`, and is kept in memory, never stored or logged. `my-status` never carries it: it only says `solved` and `pointsEarned` (null unless solved).
- After a refresh of a solved case, the page sees `solved: true` with no verdict in memory, so it calls `my-solution` and fills the verdict panel (points, explanation, key evidence). That request has its own loading, error and "Try again" states in the panel. The endpoint needs a token and answers `403` to anyone without a correct attempt on the case (never played, only wrong attempts, locked, or the author), `404` for a missing case.
- Juste après une accusation correcte, une fenêtre « Case solved » s'affiche (tampon animé, sans animation si le mouvement réduit est demandé) ; elle ne réapparaît pas quand on rouvre une affaire déjà résolue.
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

#### Investigation room

Sur la page d'enquête, le bouton **Investigation room** (titre de la section Statements) ouvre une fenêtre : c'est là que le joueur signale les contradictions. Il choisit une déclaration, puis appuie sur **Present** à côté d'une pièce. La requête est la même qu'avant (`POST /api/cases/{id}/flag`) : aucun nouvel endpoint, aucun changement côté API.

- **Bonne paire** : un tampon rouge « LIAR » tombe sur la déclaration, le texte est barré et la fenêtre tremble. Une déclaration déjà tamponnée reste sélectionnable, car une autre pièce peut aussi la contredire.
- **Mauvaise paire** : un des 5 points de crédibilité disparaît (ce sont les `wrongFlagsLeft` du serveur). À 0, on ne peut plus rien présenter.
- **Paire déjà essayée** : le serveur ne la compte pas deux fois. La page compare le nombre reçu avec celui d'avant l'envoi ; s'il n'a pas baissé, elle affiche « Already tried. No credibility lost. ».
- **Qui la voit** : pas le bouton pour l'auteur ; en lecture seule une fois l'affaire résolue ; toujours utilisable quand les accusations sont épuisées. Une réponse `403` ferme la fenêtre et passe à la vue auteur.
- **Clavier et accessibilité** : le focus va sur Close à l'ouverture, Tab reste dans la fenêtre (`core/utils/focus-trap.ts`), Échap la ferme et rend le focus au bouton. Les résultats sont annoncés aux lecteurs d'écran, et les animations n'existent que si le mouvement réduit n'est pas demandé.
- **Fichiers** : `features/investigation/investigation-room-dialog` ne fait qu'afficher (`input()` / `output()`, son seul état est la déclaration choisie). La page `investigation.component.ts` envoie la requête et choisit le message.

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

### Indices et fausses pistes

L'auteur d'une affaire peut écrire de 0 à 3 indices, dans l'ordre, et marquer une preuve comme fausse piste (`redHerring`). Cette partie existe côté API seulement : il n'y a pas encore d'écran.

| Endpoint | Qui peut l'appeler | Ce qu'il fait |
|---|---|---|
| `GET /api/cases/{id}/hints` | L'auteur ou un ADMIN | Tous les indices : `{hints: [...]}`. |
| `PUT /api/cases/{id}/hints` | L'auteur ou un ADMIN | Corps `{hints: [...]}`. Remplace toute la liste ; `[]` la vide. |
| `POST /api/cases/{id}/hints/reveal` | Tout utilisateur connecté, sauf l'auteur | Corps `{index}` (à partir de 1). Renvoie seulement cet indice : `{index, hint, total}`. |
| `GET /api/cases/{id}/my-hints` | Tout utilisateur connecté | Les indices que cet utilisateur a déjà révélés : `{revealed: [...], total}`. |

Règles des indices :

- 3 indices au plus, 200 caractères au plus chacun, aucun indice vide (sinon `400`).
- Un joueur ne reçoit jamais un indice non révélé. Les données normales d'une affaire donnent seulement leur nombre (`hintCount`).
- Les indices se révèlent dans l'ordre. Redemander un indice déjà révélé ne coûte rien. Le nombre révélé est enregistré par utilisateur et par affaire (table `hint_progress`).
- `reveal` répond `403` à l'auteur et `409` si l'on saute un indice, s'il n'y en a plus, si l'affaire n'est pas jouable ou si le joueur l'a déjà résolue.
- Les indices ne changent ni les points ni la règle « jouable » : une affaire sans indice reste jouable.

Visibilité de `redHerring` (champ des preuves, `false` par défaut) :

- Présent dans la réponse pour l'auteur de l'affaire, pour un ADMIN, et pour un joueur qui a résolu cette affaire.
- Absent (et non `false`) pour un visiteur anonyme et pour un joueur qui ne l'a pas résolue. Cela vaut pour la liste et pour une preuve seule. La lecture reste publique : le token est facultatif.
- L'auteur l'envoie avec `POST/PUT /api/evidence`. S'il est omis lors d'une modification, la valeur actuelle est conservée.

Limites connues :

- Si deux **premières** révélations du même joueur sur la même affaire arrivent exactement en même temps, la clé unique (utilisateur, affaire) en refuse une avec une erreur. Rien n'est compté deux fois : il suffit de réessayer.
- Si l'auteur modifie les indices, chaque joueur garde le nombre déjà révélé et lit les nouveaux textes à ces positions.

Vérification des règles du professeur :

- API : les quatre endpoints sont documentés dans Swagger (description, paramètres, corps, codes de réponse, `bearerAuth`), avec des erreurs `ProblemDetail` et les couches controller → service → repository → DTO.
- Tests : `HintServiceTest`, `EvidenceRedHerringTest`, `HintEndpointsTest` et `RedHerringEndpointsTest` couvrent les règles ci-dessus.
- Docker et sources : aucune bibliothèque ajoutée et `docker-compose.yml` inchangé ; Hibernate crée les nouvelles tables et la colonne au démarrage.

### Case board (private, frontend only)

On the investigation page a player can pin statements and evidence on a private **detective wall**: each pin is a note that can be dragged around a board, and two connected notes are tied together by a red string. The same board also has a plain **List** view, where the notes are written and the connections are listed. There is no backend change and no endpoint: the board never leaves the browser.

**Privacy: the board stays in this browser.** It is saved in `localStorage` under `case404.board.<username>.<caseId>`, one board per user and per case, and it is never sent to the API. Another account on the same case does not see it. It is not erased on logout (an expired token logs the user out by itself, and erasing would destroy their work), so on a shared computer the data stays in that browser profile until the browser data is cleared. The board stores only ids, the place of each note and the player's own notes, never the text of a statement or of evidence, and it uses only data the page already has: nothing hidden is revealed.

- **Pin buttons.** A `Pin` button sits on every statement and next to `Examine` on every evidence row. They are real buttons, with `aria-pressed` for the state and the accessible names `Pin statement: <text>` and `Pin evidence: <code> <name>`. The board is not shown to the author of the case.
- **Board section** (after Evidence, before the private notes), with a **Board / List** toggle (two buttons with `aria-pressed`; **Board is the default**). A line of text under the heading is a live region (`role="status"`) that announces pinned, unpinned, moved, connected, disconnected, and the short sentence of a refusal (same pin, already connected, board full...).
- **Board view (the wall).**
  - Every pin is a note on a flat dark board with a frame. A note shows a tag (`Statement` or `Evidence`, so the two kinds differ by a word and a border style, not by colour alone), the text of the pin and the player's own note. Everything is printed as text.
  - **Drag** a note with the mouse, a finger or a pen (pointer events, no library). The note follows the pointer, and the position is saved **once, when it is dropped**. A press that moves less than 4 px is a click and selects the note. `pointercancel` or `Escape` puts the note back where it was.
  - The board is at least 44rem wide with a 3:2 shape, inside a scrolling region (labelled, focusable): on a phone it scrolls sideways instead of shrinking the text. Only the notes stop touch scrolling (`touch-action: none`), so a finger on the empty board still scrolls.
  - A **red string** is tied between the pin heads of two connected notes (a curve that hangs a little, like a real string) and follows the notes while they are dragged. Strings are drawn for **every** connection, including those made in the List view. They are decoration (`aria-hidden`): the same connections are always readable in the List view and as buttons in the panel below the wall. While a note is dragged, only the strings that touch it are drawn again.
  - Hovering or focusing a note, or hovering a string, **highlights** the string (thicker line) and both its notes (brass outline and the word "Linked").
  - **Panel** under the wall: select a note and it shows `Selected: …` with `Connect to…`, `Unpin`, and one `Cut string to …` button for each string of that note. A click on a string selects it, and the panel then offers `Cut string`.
- **Keyboard route** (nothing needs a pointer):
  1. `Tab` to a note (a `Skip the board` link jumps over all the notes; the List view is the quick route when there are many).
  2. `Arrow` keys move the note by 2%, `Shift` + arrow by 10%. Each move is announced ("Moved … to 34% across, 50% down", or "At the left edge of the board"). `Alt`, `Ctrl` and `Meta` combinations are left to the browser.
  3. `Enter` or `Space` selects the note and moves the focus to its actions below the wall. `Connect to…` announces "Choose the second note, Escape to cancel"; then `Enter` (or a click) on another note ties the string.
  4. `Escape` gives up: it lets go of a dragged note, cancels a connection in progress, or unselects, one step at a time.
- **List view.** A ruled row per pin with a plain-text note (280 characters at most, with a counter) and an `Unpin` button; two native selects (From, To) and a `Connect` button; a list of connections with a `Disconnect` button. After `Unpin` or `Disconnect` the focus moves to the next row, or to the heading. Notes are only written here.
- **Limits.** 60 pins, 100 connections, 280 characters per note. A connection has no direction, joins two different pins and exists once.
- **Where a note sits.** Two numbers per pin, `x` and `y`, from 0 to 100: the **share of the free travel** of the board (0 is the left or top edge, 100 is the right or bottom edge with the whole note still inside). A note can therefore never leave the board at any width, and keeping it inside is only a clamp to 0..100 (rounded to one decimal). A new pin goes on the first free place of a tidy grid (5 columns by 4 rows, then shifted layers, so 60 pins never share a place).
- **Format and migration.** The saved board is `version: 2` (`pins` with `x` and `y`, `links`). A board saved before the wall (**version 1**, no positions) is still read: its pins are put on the grid in the order they were made, and nothing is written until the next change, which saves it as version 2. A version 2 pin whose position is missing or invalid is **kept** and gets the next free place (losing a note is worse than moving it), and a position outside 0..100 is clamped. Any other version gives an empty board. An older build of the app, reading version 2, would show an empty board.
- **What is read back is not trusted** (`parseBoard`): bad JSON, a wrong version, a malformed pin, a duplicate, or a pin whose statement or evidence no longer exists is dropped, with the connections that used it. This check runs only when the suspects and the evidence have both loaded, so a failed load can never wipe a saved board.
- **If the browser refuses to read or write** (private window, blocked or full storage), nothing breaks: the board keeps working in memory and a neutral notice says that it will not be saved and lasts until the page is left. Every storage access is in `try/catch`.
- **Notes and texts are printed as plain text** (interpolation only, never `innerHTML`).
- **Files.** State: `core/services/board.service.ts` (signals; `pin`, `move`, `connect`...), `core/models/board.model.ts`, `core/utils/board-storage.ts` (key, validation, migration, safe read/write), `board-layout.ts` (clamp, default grid, key steps), `board-strings.ts` (pin head and string geometry, pure), `board-views.ts` (labels), `board-messages.ts` (the sentences). UI, all reusable components with `input()` / `output()` and no request of their own: `features/investigation/case-board` (toggle, List view), `board-surface` (the wall: drag, keyboard, strings, panel), `board-note` (one note). The Pin buttons are in `statements-panel` and in the evidence rows, and a few handlers in `investigation.component.ts` save what the board reports.

### Design

- **Direction.** Paper case files on a dark desk, no gradients, no shadows, no emoji icons.
- **One palette for the whole app.** It comes from the landing design (`docs/design/landing-reference.html`) and is defined once, as CSS variables on `:root` in `frontend/src/styles.scss`: `--ink` `#14120f`, `--paper` `#e8e0cc`, `--brass` `#b08d4a`, `--stamp` `#b3261e`, `--stamp-text` `#e1524a`, `--moss` `#7f9a6c` (solved and closed), and the neutral scale `--ink-2`, `--ink-3`, `--line`, `--line-strong`, `--paper-faint`, `--paper-dim`. Components use only these tokens: no stylesheet outside `:root` contains a colour value (the only exceptions are the grey of the small text on the landing wall and the `theme-color` of `index.html`).
- **Fonts.** Two families, both self-hosted with `@fontsource` (the built app makes no request to Google Fonts): **Anton** for the page and section titles (`h1`, `h2`, shown in capitals by CSS) and for the wordmark, and **Inter** (400, 600 and 400 italic) for everything else: text, labels, buttons, tables, forms. Codes, dates and numbers use Inter with tabular figures (`font-variant-numeric: tabular-nums`) so the digits line up. Newsreader and IBM Plex Mono are not used any more and are no longer installed. Only Inter 400 and 600 are loaded, so no stylesheet asks for weight 500, and none uses the old fonts: `fonts.spec.ts` checks both on every component.
- **Titles typed by users.** A case title or a profile name has the class `user-title` (`overflow-wrap: anywhere; text-wrap: balance`), and every `h3` (suspect and evidence names) can wrap anywhere, so a very long word never widens the page.
- **Header.** One header on every page, the landing page included (`layout/header.component`): the logo, the wordmark in Anton, the links Overview, Cases and Create, and "Sign in" or the account menu on the right (Profile is in that menu, not in the links). It is not sticky. The page you are on is underlined in brass and has `aria-current="page"`, and a "Skip to content" link is the first thing the Tab key reaches.
- **Red is a rule.** `--stamp` is only 2.9:1 on `--ink`, so it is **never a text colour**: it is for lines, fills, the logo slash, the heatmap and the red strings of the case board (decorative lines, repeated in text in the List view). Red text and the border of an invalid field use the lighter `--stamp-text` (4.9:1 on `--ink`, 4.5:1 on `--ink-2`), and text selected with the mouse is paper on red.
- **Heatmap scale (profile).** Five levels. Levels 1 to 3 are 42 %, 72 % and 100 % of `--stamp` over the empty square (`--ink-3`), and level 4 is `--stamp-text`. Each step is at least 1.34 times lighter than the one before it (`heat-scale.spec.ts`). `--stamp` alone cannot do it: it is only 2.42 times lighter than the empty square, which allows 1.25 per step at most. Every square also has a text label, so the scale never depends on colour alone. The sample heatmap of the landing page keeps its own, fainter tints.
- **The board is drawn with CSS only.** The surface is a flat `--ink-3` with a `--line-strong` frame (a speck texture for a cork look was left out on purpose); the notes are plain `--paper` rectangles with hairline borders; the pin heads are small brass dots; the strings are one SVG layer under the notes. There is no image, no stock photo and no copied artwork, and depth comes from borders, stacking order and the outline of the selected note, not from shadows.
- **A note has a fixed size, so its text is clamped.** A note is `8.2rem × 5.8rem`. Measured with the real fonts, three lines of text only fit when the tag is on one line and there is no personal note: with a personal note, or a state word that wraps the tag to two lines ("Selected", "Linked"), the last line was clipped. So the note shows 3 lines, 2 with a personal note or a state word, and 1 with both (`board-note-fit.spec.ts` checks that every case fits). The whole text is always in the List view and in the accessible name of the note.
- **Not colour alone.** Statement and evidence differ by a word and a border style; a selected note says "Selected" and an end of a highlighted string says "Linked"; a highlighted string is thicker.
- **Motion.** Nothing on the board is animated. The global rule for `prefers-reduced-motion` already switches transitions off.
- **Connexion, inscription et 404.** `/login` et `/register` partagent une mise en page en deux colonnes (`features/auth/_auth-layout.scss`), sur une seule colonne sous 900 px sans changer l'ordre du HTML ; la page 404 est centrée, et son bouton « Back to the desk » mène à `/dashboard` si l'on est connecté, sinon à `/`.
- **Catalogue (`/cases`).** Une grille de cartes avec une recherche et des filtres par difficulté ; connecté, deux filtres de plus (résolues ou non) et une étiquette par carte, tirés de `GET /api/users/me/profile` ; déconnecté, la carte dit « Sign in to track ».
- **Écrans de création et de gestion.** Les formulaires et la page de gestion sont organisés en cartes, avec sur la page de gestion une liste « Playable checklist » (2 suspects, 2 preuves, solution enregistrée, comme `PlayableRule`) ; les titres des cartes sont des `h2` au style de surtitre (Inter), une exception voulue à la règle « Anton pour les `h2` ».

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

## Page d'accueil (landing)

La page d'ouverture de l'application, fidèle à la maquette `docs/design/landing-reference.html`.

- **Route.** `/` charge la page d'accueil (chargement à la demande, publique). L'ancienne redirection vers `/dashboard` est supprimée ; le tableau de bord reste sur `/dashboard`. La page n'a plus d'en-tête à elle : l'en-tête partagé (`layout/header.component`, avec le logo) s'affiche sur toutes les pages, `/` comprise, dans `AppComponent`, au-dessus de l'unique `<main>` qui contient la page routée (la page d'accueil n'a donc pas de second `<main>`).
- **Composants** (`features/landing/`, standalone, `OnPush`, chacun avec ses fichiers `.ts`, `.html`, `.scss` et `.spec.ts`) : `landing` (assemble la page), `landing-hero`, `landing-wall`, `landing-how-it-works`, `landing-write-your-own`, `landing-record` (avec `record-pattern.ts`, fonction pure `recordLevels()`) et `landing-footer`. Le logo est un composant partagé, `shared/components/logo` (SVG en `currentColor`, `input()` `size` et `label`).
- **En-tête (partagé par toutes les pages).** Logo et nom à gauche ; liens Overview (`/dashboard`), Cases (`/cases`) et Create (`/cases/new`) ; le profil n'est pas un lien, il est dans le menu du compte (`app-account-menu`). Pas de date, et l'en-tête n'est pas collant (`sticky`). À droite, trois états : « Sign in » si l'on n'est pas connecté, l'avatar si l'utilisateur est connecté, rien pendant que l'appel `/me` charge (pas de clignotement). Le lien de la page courante porte `aria-current="page"` (exactement sa page) et un soulignement laiton ; la navigation est nommée `aria-label="Main"`. Le rouge n'est utilisé que pour la barre oblique du logo.
- **Liens.** « Start investigating » mène à `/cases`. « Create a case » mène à `/cases/new`, protégé par `authGuard` : un visiteur non connecté est envoyé vers `/login?returnUrl=/cases/new` puis revient après la connexion, donc aucune garde supplémentaire n'est nécessaire. « Sign in » mène à `/login`.
- **Couleurs.** Les couleurs de la maquette sont les variables de `:root` (`styles.scss`), partagées par toute l'application : les sections de la page d'accueil les utilisent directement. Seuls restent sur la page d'accueil `--l-note-sub` (le gris du petit texte des notes du mur, sans équivalent dans `:root`) et les trois teintes `--l-red-30/55/80` de la grille d'exemple.
- **Polices.** Toute l'application utilise Anton (titres et nom) et Inter (texte, étiquettes, boutons, tableaux, formulaires). Les deux polices sont installées avec `@fontsource` et copiées dans l'application au moment du build (`angular.json`) : aucune requête vers Google Fonts, donc l'application en cours d'exécution n'a besoin d'aucune connexion pour ses polices. Newsreader et IBM Plex Mono ne sont plus utilisées ni installées.
- **Éléments décoratifs.** Le dessin du mur et la grille d'activité sont `aria-hidden` et ne contiennent que du texte d'exemple, sans chiffre ni statistique. La grille est un motif fixe de 140 cases (7 lignes × 20 colonnes) produit par une fonction pure, qui donne toujours le même résultat. La vraie grille d'activité est sur `/profile`.
- **Accessibilité.** Un seul `h1`, puis des `h2` et des `h3` sans saut de niveau ; repères `header`, `nav` (nommée), `main` et `footer` ; chaque lien a un nom accessible ; contrastes calculés : texte 14,2:1, texte atténué 6,7:1, or 6,0:1. Seule la barre oblique rouge du logo (2,9:1) est sous 3:1 : elle fait partie du logo, et le lien qui la contient porte déjà un nom (`aria-label`). Sur téléphone, la grille d'activité rétrécit (cases de 12 px) pour ne jamais défiler. Ces règles sont vérifiées dans les tests de `features/landing`.
- **Sources citées.**
  - **Anton** : © 2020 The Anton Project Authors ([googlefonts/AntonFont](https://github.com/googlefonts/AntonFont)), licence SIL Open Font License 1.1 (OFL-1.1), installée avec le paquet npm [`@fontsource/anton`](https://fontsource.org/fonts/anton) 5.3.0 (auteur du paquet : Google Inc.).
  - **Inter** : © 2016 The Inter Project Authors ([rsms/inter](https://github.com/rsms/inter)), licence SIL Open Font License 1.1 (OFL-1.1), installée avec le paquet npm [`@fontsource/inter`](https://fontsource.org/fonts/inter) 5.3.0 (auteur du paquet : Google Inc.).
  - **Logo** (`docs/design/case404-logo-mark.svg`) et **maquette** de la page (`docs/design/landing-reference.html`) : conception propre au projet, pas d'élément copié d'une autre source.

## Angular principles used

| Principle | Where |
|---|---|
| Reusable components, `@Input` / `@Output` | `shared/components`: status badge, confirm-delete button, form field. `features/investigation`: statements panel, `investigation-room-dialog` (the contradiction dialog, `output()` present, closed, retry), evidence viewer, case notes, accusation form, verdict panel, `case-solved-overlay` (the "case solved" dialog, `input()` caseCode, caseTitle, suspectCount, evidenceCount, attemptsUsed, maxAttempts, `output()` closed). `layout/account-menu`: the header avatar menu (`input()` username, displayName, avatar, `output()` loggedOut). `shared/components`: avatar (glyph or initial) and avatar picker (`input()` selected, `output()` selectedChange). `features/cases`: `catalog-filters` (the filter chips, `input()` active, showSolved, `output()` chosen) and `case-card` (one case of the catalog, `input()` caseFile, status), `playable-checklist` (what a case still needs to be playable, `input()` suspectCount, evidenceCount, solutionSaved, playable). `features/dashboard`: `dashboard-hero` (`input()` weekday, signedIn, returning), `dashboard-stats` (`input()` stats) and `unsolved-cases` (`input()` cases, signedIn, anyOpen); the dashboard also reuses the profile's heatmap, solved list and created list |
| Control flow `@if` / `@for` | all page templates |
| Custom pipes | `caseRef` (001 → CASE/001), `statusLabel` |
| Services and dependency injection | `core/services` |
| Routing and route parameters | `app.routes.ts`, `/cases/:id`, lazy-loaded pages |
| Route guards and HTTP interceptor | `core/guards` (`authGuard`, `guestGuard`), `core/interceptors/auth.interceptor.ts` |
| Reactive forms and custom validators | `features/*/*-form`, `features/auth`, `shared/validators` (`notFutureDate`, `evidenceCode`, `caseCode`, `notBlank`, `usernameChars`, `displayNameChars` for the profile form, `atLeastOne` for the accusation form) |
| HttpClient, full CRUD | `core/services` |
| State with services and Signals | `CaseService` (signals + `computed` for dashboard figures), `AuthService` (token, user, `isLoggedIn`; `updateProfile` refreshes the user signal so the header changes at once, and ignores a late answer after a logout), the investigation page (`LoadState` signals + `computed` `mode`) |
| Private case board | `BoardService` (signals, saved in `localStorage` per user and case, version 2 with migration from version 1), `features/investigation/case-board` (Board / List toggle), `board-surface` and `board-note` (draggable notes, red strings, keyboard route; `input()` / `output()`, signals, `computed`, `viewChild`), pure helpers `core/utils/board-*.ts` (positions, string geometry) |
| Unit tests | `*.spec.ts` (services, components, pipes, validators, interceptor, guard) |

**Tableau de bord (`/dashboard`).** Connecté : chiffres personnels, activité, cases non résolues, dernières résolutions et cases écrites ; déconnecté : chiffres de l'archive, cases à essayer et lien de connexion.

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

- Fonts: **Anton** ([googlefonts/AntonFont](https://github.com/googlefonts/AntonFont), © 2020 The Anton Project Authors) and **Inter** ([rsms/inter](https://github.com/rsms/inter), © 2016 The Inter Project Authors), both under the SIL Open Font License 1.1, installed through [`@fontsource/anton`](https://fontsource.org/fonts/anton) and [`@fontsource/inter`](https://fontsource.org/fonts/inter) 5.3.0 (the licence and authors are read from the installed packages). They are the only fonts used: Newsreader and IBM Plex Mono are not used any more. The logo and the landing design are the project's own work: see "Page d'accueil (landing)".
- API documentation: [springdoc-openapi](https://springdoc.org/).
- Interface design: the [Impeccable](https://impeccable.style) design skill for Claude Code guided the investigation page layout. The noir style itself comes from `DESIGN.md`.
- Authentication: [Spring Security](https://spring.io/projects/spring-security) (BCrypt, filter chain) and [jjwt](https://github.com/jwtk/jjwt) (JWT creation and validation, Apache 2.0).
