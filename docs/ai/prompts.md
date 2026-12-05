# Prompts principaux

Ce fichier garde les prompts les plus importants donnés à l'agent (Claude Code), avec ce qu'ils devaient produire. Les prompts sont en anglais, tels qu'ils ont été envoyés. Voir aussi [plugins.md](plugins.md).

## 1. Méthode commune à toutes les fonctionnalités

Chaque fonctionnalité suit la même consigne :

- **Plan d'abord**, aucun code avant mon « OK ».
- Travail par **groupes A, B, C, D**, avec un arrêt et un rapport après chacun : totaux de tests, `git status`.
- **Fichiers interdits** à modifier (guards, `app.routes.ts`, salle d'enquête, écran de victoire), vérifiés par hash avant et après.
- Règles du professeur relues avant de commencer (skill `case404-prof-rules-check`).
- Règles de design respectées (skill `case404-design-rules`).

## 2. Audit des règles du professeur

```
/case404-prof-rules-check audit
```

Résultat attendu : un tableau règle / statut / preuve / correction minimale, sans aucune modification de fichier. J'approuve ensuite les corrections une par une.

## 3. Tableau d'enquête : prompt de départ

Fonctionnalité : une fenêtre privée pour **formuler** une hypothèse, sans verdict, sans appel au serveur (la salle d'enquête sert à **tester** une hypothèse).

```
PLAN FIRST. Do not write code until I answer "OK" after each group (A, B, C, D).
After each group: run all tests, show totals, show `git status`, then stop.

BRANCH: feature/investigation-board (already created from main, room is merged).

READ-ONLY REFERENCE (outside the repo): <PATH>\Board.dc.html
Use it for design values and layout ideas only. Do not copy its code, do not
copy the folder into the repo, do not use IBM Plex Mono.

FEATURE: "Investigation board" – a large dialog opened by a second button next
to "Investigation room" on the case page.

PURPOSE: a private thinking surface to FORM a theory. The Investigation room
TESTS a theory with the server. The board must never do the room's job.

HARD RULES
1. ZERO HTTP calls from the board. No verdict, no LIAR, no credibility cost,
   no accusing, no "Ready?" panel, no prime-suspect selector.
2. Suspects and evidence get onto the board ONLY by drag and drop from a left
   tray. No "pin" button.
3. The tray also holds a blank yellow paper note. The player drags it onto the
   board and types their own text on it in place. No "+ note" button.
4. Strings: drag from a card's edge handle to another card. Clicking a string
   lets the player set its kind (Conflict / Supports / Question), edit a short
   label, or delete it. The board never says whether a string is right.
5. Right panel "My trail": a computed list that reads each string as a sentence
   (e.g. "Felix – conflict – E07"). Nothing else. A "Clear board" button with
   a confirm step.
6. Keyboard alternative (pointer users never see it):
   - Enter on a tray item places it on the board
   - arrow keys move the selected card
   - C on a card starts a string, then choose the target card, Enter to confirm
   - Escape closes / cancels
   Below 900px wide, show a "use a larger screen" message instead of the board.
7. SAFETY: use ONLY data the player already sees in the room (names, evidence
   code and title). Never show suspect age/description, red-herring flags, or
   hints. Receive the same data the room receives via input().
8. PERSISTENCE: localStorage only, key per user + case, with a `version` field.
   try/catch on every access, clamp card positions to the board, drop unknown
   ids after a case edit, ignore corrupt JSON.
9. DESIGN: tokens only (no hex, no font-family, no font-weight 500, no mono
   font in components). I approve ONE new token `--note` (paper yellow) added in
   the design-system file only. Fonts: Inter + Anton only. Animations only under
   prefers-reduced-motion: no-preference.
10. ANGULAR: standalone, OnPush, signals, input()/output(), @if/@for, no
    ngModel. The dialog is display-only: no services injected into the
    component. Pure functions in board-state.ts (add, move, remove, connect,
    setKind, setLabel, clamp, trail). A small BoardStorageService does the
    localStorage. Reuse core/utils/focus-trap.ts and the room's dialog shell
    pattern (backdrop, Escape, aria-modal, focus return).

DO NOT TOUCH: the Investigation room, the solved overlay, app.routes.ts, or the
7 guard files (auth.guard, guest.guard, case-owner.guard, playable.guard and
their specs). Hash-check them before and after and show me the result.
Read-only for the backend: no backend change at all.

GROUPS
A. board-state.ts + BoardStorageService + their tests (add/move/clamp/connect/
   trail, storage corrupt/unknown ids/version). Stop.
B. Dialog shell + left tray + draggable cards + yellow notes + drop zones,
   with component tests. Stop.
C. Strings (drag from handle, kind/label/delete) + My trail + clear board +
   keyboard alternative + small-screen message. Tests. Stop.
D. Wire the button on the case page, French README section, fonts.spec +
   token greps, full test run, hash check, final report. Stop.

DEFINITION OF DONE: all tests green with totals, greps clean, hash check
unchanged, no network call from the board (prove it with a test), files list.
```

## 4. Décisions que j'ai données à l'agent après son plan

```
Decisions:
1. Old "Case board": do not touch it in groups A to C. In group D, remove it from
   the investigation page template and replace it with the new button, because the
   new board replaces it. Then, in a SEPARATE final commit, delete the old board
   component and its spec, only if nothing else imports them (grep first and show
   me the result). Report test totals before and after.
2. Button "Investigation board": same visibility as the room button.
3. Remove a card: small x on the selected card or the Delete key. Delete must do
   nothing while focus is inside a note's text field. Add a test for that.
4. Strings: no direction, one per pair, kind "Question" at creation.
5. Trail format "Felix – conflict – E07", notes as first 30 characters.
6. --note: #e6d27a in styles.scss only: approved.
```

Escape dans une note : le premier appui rend le focus à la carte, le second ferme la fenêtre. Sauvegarde différée de 400 ms, puis sauvegarde immédiate à la fermeture.

## 5. Suppression de l'ancien tableau

```
OK delete, with these conditions:
1. Separate commit: "refactor(frontend): remove the old case board".
2. In statements-panel remove ONLY the Pin inputs, button, style and tests.
   Nothing else in that component may change.
3. After the delete run a grep for every leftover reference to the old board in
   src/, README.md, docs/ and rapport/. Show me the result and fix real leftovers.
4. Run the full build and the full test suite, and report test files and
   total tests before and after.
5. Hash check again (guards, app.routes.ts, room, solved overlay).
```

Résultat : 27 fichiers supprimés, 890 tests restants dans 79 fichiers (le total baisse car les tests de l'ancien tableau disparaissent avec lui).

## 6. Ce que je vérifie moi-même

- Je relis chaque plan avant de répondre « OK ».
- Je relance `ng test` et `ng build` moi-même et je compare les totaux annoncés.
- Je teste le tableau dans le navigateur (souris, clavier, fenêtre étroite, rechargement, onglet Network sans requête).
- Je fais les commits, les push, les Pull Requests et les merges.
- J'étudie le code pour pouvoir l'expliquer : `AuthService`, le pipe `caseRef`, l'intercepteur, `case-list`, `catalog-filters`, `board-state.ts` et les fichiers de tests.
