# CASE/404

Plateforme de dossiers d'enquête à l'ambiance film noir. Chaque utilisateur peut **créer une affaire** (suspects, indices, déclarations, solution) et **résoudre** celles des autres : lire les déclarations, étudier les preuves, repérer les contradictions, puis accuser un suspect.

Projet individuel du module Développement Angular : frontend Angular, API REST Spring Boot documentée avec Swagger UI, base PostgreSQL, le tout lancé avec Docker.

## Lancer le projet

**Prérequis :** Docker avec Docker Compose (Docker Desktop doit être ouvert).

```bash
docker compose up --build
```

| Quoi | URL |
|---|---|
| Application | http://localhost:4200 |
| API | http://localhost:5000/api/cases |
| Swagger UI | http://localhost:5000/swagger |

Le premier démarrage construit trois images et prend quelques minutes. La base est remplie avec une affaire d'exemple (« The Last Photograph ») au premier démarrage.

Facultatif : copier `.env.example` vers `.env` pour choisir son mot de passe de base de données. Sans ce fichier, des valeurs de développement sont utilisées. Aucun secret n'est stocké dans le dépôt. Pour l'API, définir `JWT_SECRET` (32 caractères ou plus) et `JWT_EXPIRATION_MINUTES` dans `.env` ; les valeurs par défaut ne servent qu'au développement.

Arrêt : `Ctrl+C`. Pour effacer aussi la base : `docker compose down -v`.

## Swagger UI

![Swagger UI](docs/swagger.png)

Capture de Swagger UI (http://localhost:5000/swagger). Les endpoints sont regroupés par ressource (affaires, suspects, preuves, authentification, accusations, profil, contradictions, indices…), avec description, paramètres, corps de requête, codes de réponse et le cadenas `bearerAuth` pour les routes protégées.

## Technologies

| Partie | Technologie |
|---|---|
| Frontend | Angular (composants autonomes, Signals, formulaires réactifs, HttpClient), SCSS, tests Vitest |
| API | Spring Boot 3.5, Java 21, Spring Data JPA, Bean Validation, springdoc-openapi, Spring Security (JWT) |
| Base de données | PostgreSQL 16 |
| Livraison | Docker, Docker Compose, Nginx |

## Structure du dépôt

```
.
├── README.md
├── docker-compose.yml
├── .env.example
├── frontend/            Application Angular + Dockerfile (build Node, puis Nginx)
│   └── src/app/
│       ├── core/        modèles, services (HttpClient + état en Signals), guards, intercepteur, utilitaires
│       ├── shared/      composants réutilisables, pipes personnalisés, validateurs personnalisés
│       ├── features/    tableau de bord, affaires, suspects, preuves, enquête, profil, accueil
│       └── layout/      en-tête et menu du compte
├── backend/             API Spring Boot + Dockerfile
│   └── src/main/java/com/case404/api/
│       ├── controller/  endpoints REST + annotations OpenAPI
│       ├── service/     logique métier
│       ├── repository/  accès à la base
│       ├── model/       entités JPA
│       ├── dto/         objets de requête et de réponse avec validation
│       └── exception/   gestion des erreurs (ProblemDetail)
├── docs/                design, capture Swagger, documentation de l'usage de l'IA
├── rapport/             rapport (PDF)
└── presentation/        support de présentation
```

## API

Trois entités avec CRUD complet. Les suspects et les preuves appartiennent à une affaire ; supprimer une affaire les supprime aussi.

La lecture est publique. Toute écriture (`POST`, `PUT`, `DELETE`) demande un jeton, et seul l'auteur de l'affaire ou un ADMIN peut modifier une affaire ou ce qu'elle contient (une affaire sans auteur est réservée aux ADMIN). Cette règle est écrite dans une seule classe, `CaseOwnership`, appelée par `CaseFileService`, `SuspectService` et `EvidenceService`.

| Entité | Endpoints |
|---|---|
| Affaires | `GET/POST /api/cases`, `GET/PUT/DELETE /api/cases/{id}` |
| Suspects | `GET /api/suspects?caseId=`, `POST /api/suspects`, `GET/PUT/DELETE /api/suspects/{id}` |
| Preuves | `GET /api/evidence?caseId=`, `POST /api/evidence`, `GET/PUT/DELETE /api/evidence/{id}` |

Les erreurs reviennent en JSON (`ProblemDetail`) : `400` avec une table `errors` par champ, `401` pour une mauvaise connexion ou un jeton manquant, `403` quand l'utilisateur connecté n'est pas l'auteur (et pas ADMIN), `404` quand un id n'existe pas, `409` quand un numéro d'affaire, un nom d'utilisateur ou un email est déjà pris.

### Authentification

Le frontend a des pages `/login` et `/register`. `AuthService` garde le jeton et l'utilisateur dans des Signals et enregistre le jeton dans `localStorage`. Connecté, l'en-tête affiche un bouton d'avatar rond (le symbole choisi, sinon la première lettre du nom) qui ouvre un menu : Profile, Edit profile (`/profile/edit`) et Log out ; déconnecté, il n'affiche qu'un lien Sign in.

Un **intercepteur HTTP** (`core/interceptors/auth.interceptor.ts`) ajoute `Authorization: Bearer <jeton>` à chaque requête `/api` quand on est connecté ; une réponse `401` à une telle requête déconnecte l'utilisateur et l'envoie vers `/login`. Les pages de lecture (tableau de bord, liste et détail des affaires) sont publiques. La page d'enquête, la page de gestion et les pages de création et de modification sont protégées par `authGuard` : un visiteur déconnecté est envoyé vers `/login?returnUrl=...` puis ramené après sa connexion. `guestGuard` éloigne un utilisateur connecté de `/login` et `/register`.

| Endpoint | Rôle |
|---|---|
| `POST /api/auth/register` | Crée un compte (rôle `USER`). Mot de passe stocké en hash BCrypt, jamais renvoyé. |
| `POST /api/auth/login` | Renvoie un JWT. |
| `GET /api/auth/me` | Renvoie l'utilisateur connecté. Demande `Authorization: Bearer <jeton>`. |

### Page d'enquête

`/cases/:id/investigate` (derrière `authGuard`) est l'endroit où un joueur lit les déclarations et les preuves, garde des notes privées et accuse un suspect. Elle utilise `GET /api/cases/{id}`, `GET /api/suspects?caseId=`, `GET /api/evidence?caseId=`, `GET /api/cases/{id}/my-status`, `GET /api/cases/{id}/my-solution` et `POST /api/cases/{id}/accuse`.

- La page garde des signaux `LoadState` indépendants (affaire, suspects, preuves, statut), pour qu'une requête en échec ne cache jamais les autres. Une valeur `computed` (`mode`) décide si le joueur voit le formulaire, le message de verrouillage, la vue « résolue » ou le message de l'auteur.
- **La solution ne vit jamais dans le frontend.** Une mauvaise réponse renvoie seulement `{correct: false, attemptsLeft}`. L'explication n'existe que dans la réponse à une accusation correcte et dans `GET /api/cases/{id}/my-solution`, gardée en mémoire, jamais stockée ni journalisée. `my-status` ne la contient pas : il dit seulement `solved` et `pointsEarned` (null tant que l'affaire n'est pas résolue).
- Après un rafraîchissement d'une affaire résolue, la page appelle `my-solution` et remplit le panneau du verdict (points, explication, preuves clés), avec ses propres états de chargement, d'erreur et « Try again ». Ce endpoint demande un jeton et répond `403` à quiconque n'a pas d'essai correct sur l'affaire (jamais joué, seulement des essais faux, verrouillé, ou l'auteur), `404` pour une affaire inconnue.
- Juste après une accusation correcte, une fenêtre « Case solved » s'affiche (tampon animé, sans animation si le mouvement réduit est demandé) ; elle ne réapparaît pas quand on rouvre une affaire déjà résolue.
- Le contenu des preuves vient de l'API. `readEvidenceContent()` (`core/models/evidence.model.ts`) vérifie sa forme selon le type (`TABLE`/`RECORD` tableau, `DOCUMENT` texte, `PHOTO` légende) et la visionneuse affiche un message au lieu de planter quand il ne correspond pas.
- Les notes privées sont enregistrées dans `localStorage` sous `case404.notes.<username>.<caseId>` et ne sont jamais envoyées à l'API.
- Les points affichés avant de répondre suivent le backend : 10 / 20 / 30 selon la difficulté, multipliés par 100 % / 75 % / 50 % selon l'essai. Le serveur décide des vrais points.
- Gestion des erreurs : `403` l'auteur ne peut pas résoudre sa propre affaire, `409` déjà résolue ou plus d'essais (la page interroge à nouveau `my-status`), `400` ids qui ne viennent pas de cette affaire, `401` traité par l'intercepteur.

### Signalement de contradictions

Un joueur peut signaler qu'une déclaration est contredite par une preuve, et le serveur vérifie cela contre une liste cachée.

| Endpoint | Rôle |
|---|---|
| `POST /api/cases/{id}/flag` | Corps `{statementId, evidenceId}`. Répond seulement `{correct, wrongFlagsLeft}`. Demande un jeton. |
| `GET /api/cases/{id}/my-flags` | Les signalements CORRECTS de l'utilisateur (`found`) et `wrongFlagsLeft`. Demande un jeton. |

- Vérifications dans l'ordre : `404` affaire inconnue, `403` l'auteur ne peut pas signaler, `409` l'utilisateur a déjà résolu l'affaire, `409` après 5 mauvais signalements, `400` la déclaration ou la preuve n'est pas de cette affaire.
- Les paires sont comparées à la table cachée `statement_contradictions` par une requête oui/non. L'explication et la vraie paire ne sont jamais renvoyées, même pour un mauvais signalement. `FlagResponseLeakTest` vérifie les clés du JSON.
- Chaque signalement est enregistré dans `contradiction_flags`. Une clé unique (utilisateur, affaire, déclaration, preuve) fait qu'une paire n'est stockée qu'une fois : la signaler de nouveau renvoie la même réponse et n'utilise pas un autre des 5 mauvais signalements. Le décompte est fait en base, donc un rafraîchissement ou une nouvelle connexion ne remet rien à zéro.
- Les signalements ne donnent aucun point.

#### Salle d'enquête (Investigation room)

Sur la page d'enquête, le bouton **Investigation room** ouvre une fenêtre : c'est là que le joueur signale les contradictions. Il choisit une déclaration, puis appuie sur **Present** à côté d'une pièce. La requête est `POST /api/cases/{id}/flag` : aucun nouvel endpoint.

- **Bonne paire :** un tampon rouge « LIAR » tombe sur la déclaration, le texte est barré et la fenêtre tremble. Une déclaration déjà tamponnée reste sélectionnable, car une autre pièce peut aussi la contredire.
- **Mauvaise paire :** un des 5 points de crédibilité disparaît (les `wrongFlagsLeft` du serveur). À 0, on ne peut plus rien présenter.
- **Paire déjà essayée :** le serveur ne la compte pas deux fois. La page affiche « Already tried. No credibility lost. ».
- **Qui la voit :** pas le bouton pour l'auteur ; en lecture seule une fois l'affaire résolue. Une réponse `403` ferme la fenêtre et passe à la vue auteur.
- **Clavier et accessibilité :** le focus va sur Close à l'ouverture, Tab reste dans la fenêtre (`core/utils/focus-trap.ts`), Échap la ferme et rend le focus au bouton. Les résultats sont annoncés aux lecteurs d'écran, et les animations n'existent que si le mouvement réduit n'est pas demandé.
- **Fichiers :** `features/investigation/investigation-room-dialog` ne fait qu'afficher (`input()` / `output()`). La page `investigation.component.ts` envoie la requête et choisit le message.

#### Tableau d'enquête (Investigation board)

Le bouton **Investigation board**, à côté de **Investigation room** et visible dans les mêmes cas (jamais pour l'auteur), ouvre une surface de réflexion **privée** pour construire une théorie. Il remplace l'ancien « Case board » à punaises, dont les tableaux enregistrés ne sont pas repris.

**Ce qu'il n'est pas.** La salle *teste* une théorie auprès du serveur ; le tableau sert seulement à la *former*. Aucun appel HTTP, aucune vérification, aucun verdict, aucun point de crédibilité, aucune accusation. Il ne montre que le nom des suspects, le code et le titre des preuves.

**Utilisation.**

- Glisser un suspect, une preuve ou une note jaune depuis le tiroir de gauche, puis écrire sur la note.
- Tirer un fil depuis la pastille au bord d'une carte jusqu'à une autre carte. Cliquer sur le fil permet de choisir Conflict, Supports ou Question (par défaut), d'écrire un libellé de 40 caractères ou de le supprimer.
- « My trail » relit chaque fil comme une phrase (`Claire Dubois – conflict – E01`). « Clear board » vide tout après confirmation.
- La croix de la carte sélectionnée, ou la touche Suppr, retire la carte et ses fils.

**Au clavier.** Entrée sur un élément du tiroir le pose sur le tableau ; les flèches déplacent la carte ; `C` commence un fil, `Tab` jusqu'à l'autre carte puis Entrée l'attache ; Échap annule une étape à la fois (dans une note, il revient d'abord à la carte), puis ferme.

**Limites.**

- Enregistré **dans ce navigateur seulement** (`localStorage`, clé `case404.investigation-board.<username>.<caseId>`) : rien ne suit sur un autre appareil, et la déconnexion ne l'efface pas. Si le navigateur refuse d'écrire, la fenêtre affiche « Not saved on this device ».
- Les fils passent sous les cartes : un fil entièrement couvert ne peut pas être cliqué tant qu'une carte n'est pas déplacée.
- Sous 900 px de large, un message demande un écran plus grand.
- 60 cartes, 100 fils, 280 caractères par note. Les déclarations ne peuvent plus être posées sur le tableau.

**Fichiers** (`features/investigation/investigation-board`) : `board-state.ts` (fonctions pures qui renvoient un nouveau tableau à chaque action), `BoardStorageService` (lecture et écriture), puis des composants qui ne font qu'afficher (`input()` / `output()`) : `board-dialog`, `board-tray`, `board-card`, `board-strings`, `board-string-editor`, `board-trail`. La page `investigation.component.ts` charge le tableau et l'enregistre 400 ms après le dernier changement, ou tout de suite à la fermeture. Ce qui est relu n'est pas cru : un JSON abîmé ou une autre version donne un tableau vide, et une carte dont le suspect ou la preuve n'existe plus est retirée.

### Création des contradictions (auteur)

L'auteur d'une affaire (ou un ADMIN) indique quelle preuve contredit quelle phrase d'un suspect. C'est ce qui fait fonctionner les signalements ci-dessus sur les affaires créées dans l'application. C'est facultatif : une affaire sans paire reste jouable.

| Endpoint | Rôle |
|---|---|
| `GET /api/cases/{id}/contradictions` | Les paires enregistrées `{contradictions: [{statementId, evidenceId}]}`, liste vide tant qu'il n'y en a pas. Demande un jeton. |
| `PUT /api/cases/{id}/contradictions` | Même corps. Remplace toute la liste ; une liste vide supprime toutes les paires. |

- Vérifications dans l'ordre : `404` affaire inconnue, `403` pas l'auteur ni ADMIN, `400` la même paire deux fois, `400` une déclaration ou une preuve qui n'appartient pas à cette affaire. Un id absent et un id d'une autre affaire donnent le même `400` et le même message.
- Le remplacement fonctionne par différence (`ContradictionService`) : une paire qui reste garde sa ligne et son explication, une nouvelle paire est enregistrée avec une explication vide.
- Les paires ne sont jamais dans une réponse publique, et l'explication ne quitte jamais le serveur. Supprimer une déclaration, un suspect, une preuve ou l'affaire supprime aussi les paires qui les utilisent (`ON DELETE CASCADE`).
- Frontend : `ContradictionEditorComponent` (`features/cases/contradiction-editor`), sous l'éditeur de solution sur la page de gestion, avec `ContradictionService`.

### Indices et fausses pistes

L'auteur d'une affaire peut écrire de 0 à 3 indices, dans l'ordre, et marquer une preuve comme fausse piste (`redHerring`). Cette partie existe **côté API seulement** : il n'y a pas encore d'écran.

| Endpoint | Qui peut l'appeler | Ce qu'il fait |
|---|---|---|
| `GET /api/cases/{id}/hints` | L'auteur ou un ADMIN | Tous les indices : `{hints: [...]}`. |
| `PUT /api/cases/{id}/hints` | L'auteur ou un ADMIN | Corps `{hints: [...]}`. Remplace toute la liste ; `[]` la vide. |
| `POST /api/cases/{id}/hints/reveal` | Tout utilisateur connecté, sauf l'auteur | Corps `{index}` (à partir de 1). Renvoie seulement cet indice. |
| `GET /api/cases/{id}/my-hints` | Tout utilisateur connecté | Les indices déjà révélés par cet utilisateur. |

- 3 indices au plus, 200 caractères au plus chacun, aucun indice vide (sinon `400`). Un joueur ne reçoit jamais un indice non révélé.
- Les indices se révèlent dans l'ordre. Redemander un indice déjà révélé ne coûte rien. Ils ne changent ni les points ni la règle « jouable ».
- `redHerring` est visible pour l'auteur, un ADMIN et un joueur qui a résolu l'affaire ; absent (et non `false`) pour les autres.
- Limite connue : si deux **premières** révélations du même joueur sur la même affaire arrivent exactement en même temps, la clé unique en refuse une avec une erreur. Rien n'est compté deux fois : il suffit de réessayer.

### Profil

La page de compte de l'utilisateur connecté. Il n'y a pas de profils publics : le chemin n'a pas d'id, l'utilisateur vient toujours du jeton.

| Endpoint | Rôle |
|---|---|
| `GET /api/users/me/profile` | `{username, displayName?, avatar?, totalPoints, solvedCount, createdCount, solved: [...], activity: [{date, count}]}`. Demande un jeton. |
| `PUT /api/users/me/profile` | Corps `{displayName, avatar}`, renvoie l'utilisateur mis à jour. Demande un jeton ; `400` pour une valeur invalide. |

- Les données viennent de la table `attempts` (essais corrects seulement). `activity` alimente la carte de chaleur : affaires résolues par jour UTC sur les 365 derniers jours.
- **Les jours sont des jours UTC.** Un joueur loin de l'UTC peut voir une résolution la veille ou le lendemain de sa date locale.
- Une affaire ne peut être résolue qu'une fois par utilisateur.
- `displayName` : 40 caractères au plus, sans caractères de contrôle ni invisibles. `avatar` : une clé parmi `magnifier`, `fedora`, `key`, `lantern`, `keyhole`, `pocket-watch`, `quill`, `stamp`, ou null. Aucun envoi de fichier ni d'URL. `username`, `email`, `role` et le hash du mot de passe ne peuvent pas être modifiés ici.
- Les symboles sont de petits dessins SVG originaux faits pour ce projet.

## Design

- **Direction :** des dossiers d'enquête en papier sur un bureau sombre, sans dégradé, sans ombre, sans icône emoji.
- **Une seule palette pour toute l'application,** définie une fois comme variables CSS dans `frontend/src/styles.scss` : `--ink`, `--paper`, `--brass`, `--stamp`, `--stamp-text`, `--moss`, `--note` (le jaune des notes du tableau) et l'échelle de neutres. Les composants n'utilisent que ces variables : aucune valeur de couleur écrite en dur.
- **Polices :** deux familles, installées avec `@fontsource` (aucune requête vers Google Fonts) : **Anton** pour les titres (`h1`, `h2`) et le nom du site, **Inter** pour tout le reste, avec des chiffres tabulaires pour les codes, dates et nombres. `fonts.spec.ts` vérifie sur chaque composant qu'aucune autre police ni graisse n'est utilisée.
- **Le rouge est une règle :** `--stamp` (2,9:1 sur `--ink`) n'est jamais une couleur de texte. Le texte rouge et la bordure d'un champ invalide utilisent `--stamp-text` (4,9:1).
- **Accessibilité :** focus visible partout, contrastes calculés, lien « Skip to content », navigation au clavier, annonces pour les lecteurs d'écran.
- **Page d'accueil :** `/` charge la page d'accueil publique (`features/landing`), fidèle à la maquette `docs/design/landing-reference.html`. L'en-tête partagé s'affiche sur toutes les pages.
- **Catalogue (`/cases`) :** grille de cartes avec recherche et filtres par difficulté ; connecté, deux filtres de plus (résolues ou non).

## Principes Angular utilisés

| Principe | Où |
|---|---|
| Composants réutilisables, `input()` / `output()` | `shared/components` (badge de statut, bouton de suppression, champ de formulaire, avatar), `features/investigation` (salle d'enquête, tableau d'enquête, panneau de verdict, écran « résolue »), `features/cases` (`catalog-filters`, `case-card`, `playable-checklist`), `features/dashboard`, `layout/account-menu` |
| Directives de contrôle `@if` / `@for` | tous les gabarits de pages |
| Pipes personnalisés | `caseRef` (`001` → `CASE/001`), `statusLabel` (`IN_PROGRESS` → « In progress ») |
| Services et injection de dépendances | `core/services` (affaires, suspects, preuves, authentification, enquête, profil, solution, contradictions, stockage du tableau) |
| Routage et paramètres de route | `app.routes.ts`, `/cases/:id`, pages chargées à la demande |
| Guards et intercepteur (bonus) | `core/guards` (`authGuard`, `guestGuard`, `caseOwnerGuard`, `playableGuard`), `core/interceptors/auth.interceptor.ts` |
| Formulaires réactifs et validateurs personnalisés | `features/*/*-form`, `features/auth`, `shared/validators` (`notFutureDate`, `evidenceCode`, `caseCode`, `notBlank`, `usernameChars`, `displayNameChars`, `atLeastOne`) |
| HttpClient, CRUD complet | `core/services` |
| Gestion d'état avec services et Signals | `CaseService` (signaux + `computed` pour les chiffres du tableau de bord), `AuthService` (jeton, utilisateur, `isLoggedIn`, `restoring`), page d'enquête (signaux `LoadState` + `computed` `mode`) |
| Tests unitaires | fichiers `*.spec.ts` (services, composants, pipes, validateurs, intercepteur, guards) |

## Développement sans Docker

```bash
# 1. base de données
docker compose up db            # ou n'importe quel PostgreSQL local

# 2. API (port 5000 pour correspondre au proxy du frontend)
cd backend
DB_PASSWORD=case404_dev_password SERVER_PORT=5000 mvn spring-boot:run

# 3. frontend
cd frontend
npm install
npm start                       # http://localhost:4200, /api est redirigé vers :5000
```

> Si l'API tourne hors Docker contre la base du compose, publier d'abord le port de la base (ajouter `ports: ["5432:5432"]` au service `db`).

## Tests

```bash
cd frontend && npm test          # Angular (Vitest)
cd backend  && mvn test          # Spring Boot (JUnit + Mockito)
```

À la dernière exécution : **890 tests dans 79 fichiers** côté frontend et **360 tests** côté backend, tous réussis.

## Git et suivi du projet

- Une branche par fonctionnalité (`feature/...`), des commits réguliers, intégration par Pull Requests (jamais directement sur `main`).
- Le suivi est fait dans un projet GitHub Projects nommé **« Suivi du projet - CASE/404 »**, avec les colonnes Backlog, À faire, En cours, En revue et Terminé. Chaque tâche est une Issue avec responsable, description et date limite.

## Utilisation de l'IA

Le projet a été réalisé avec l'aide de l'agent **Claude Code** (Anthropic), sous ma supervision : le plan de chaque fonctionnalité est validé avant le code, et c'est moi qui relance les tests, teste dans le navigateur, fais les commits, les push et les fusions. Les skills du projet, le plugin utilisé, la configuration de sécurité de l'agent et les prompts principaux sont documentés dans [docs/ai/plugins.md](docs/ai/plugins.md) et [docs/ai/prompts.md](docs/ai/prompts.md). Je peux expliquer et justifier chaque fichier du frontend.

## Limites connues

- Supprimer une affaire supprime aussi les essais des autres joueurs sur cette affaire : leur nombre de résolutions, leurs points et leur carte de chaleur baissent.
- Le tableau d'enquête est enregistré dans le navigateur seulement ; un fil entièrement couvert par des cartes ne peut être cliqué qu'après avoir déplacé une carte.
- Les indices existent côté API mais n'ont pas encore d'écran.
- Les jours de l'activité du profil sont des jours UTC.
- Trois composants partagés (`form-field`, `confirm-delete`, `status-badge`) utilisent encore les décorateurs `@Input` / `@Output` au lieu de `input()` / `output()`.

## Sources et crédits

- **Polices :** **Anton** ([googlefonts/AntonFont](https://github.com/googlefonts/AntonFont), © 2020 The Anton Project Authors) et **Inter** ([rsms/inter](https://github.com/rsms/inter), © 2016 The Inter Project Authors), toutes deux sous licence SIL Open Font License 1.1, installées avec [`@fontsource/anton`](https://fontsource.org/fonts/anton) et [`@fontsource/inter`](https://fontsource.org/fonts/inter) 5.3.0. Ce sont les seules polices utilisées.
- **Logo** (`docs/design/case404-logo-mark.svg`) et **maquette** de la page d'accueil (`docs/design/landing-reference.html`) : conception propre au projet.
- **Documentation de l'API :** [springdoc-openapi](https://springdoc.org/).
- **Design de l'interface :** le skill de design [Impeccable](https://impeccable.style) pour Claude Code a guidé la mise en page de la page d'enquête. Le style noir vient du fichier `DESIGN.md`.
- **Authentification :** [Spring Security](https://spring.io/projects/spring-security) (BCrypt, chaîne de filtres) et [jjwt](https://github.com/jwtk/jjwt) (création et validation des JWT, Apache 2.0).
- **Agent IA :** [Claude Code](https://claude.com/claude-code) (Anthropic), voir « Utilisation de l'IA ».