---
name: case404-prof-rules-check
description: The professor's rules for the CASE/404 project. Read it before starting any feature, and run it as an audit to check the existing work against the rules. Use when planning a feature, before a pull request, or when asked to check compliance.
---

# Professor's rules (never break)

## How to use this skill
1. Before any new feature: read this file and mention which rules apply to the feature.
2. When asked to audit: check the repo against every section below, WITHOUT changing any file. Report a table: rule, status (OK / PARTIAL / MISSING), evidence (file or command), and the smallest fix. Wait for approval before fixing anything.
3. Never claim a rule is respected without checking the file or running the command.

## Original text from the professor (paste it here, unchanged)
📢 Annonce – Projet Angular (travail individuel)

Bonjour à toutes et à tous,

Dans le cadre du module Développement Angular, chaque étudiant devra concevoir et réaliser, individuellement, une application web Angular connectée à une API REST documentée avec Swagger UI, et déployée dans des conteneurs Docker.

🎯 Objectifs du projet

Concevoir une application web complète, de l’analyse des besoins au déploiement
Maîtriser les principes fondamentaux d’Angular
Consommer et documenter une API REST
Conteneuriser une application avec Docker
Utiliser Git et GitHub avec une organisation rigoureuse

✅ 1. Organisation

Le projet est strictement individuel
Deux étudiants ne peuvent pas avoir le même sujet

💡 Exemples de sujets : gestion de bibliothèque, réservation de salles, e-commerce simplifié, suivi de stock, gestion d’événements ou de formations.

Un sujet qui ne permet pas de couvrir les principes obligatoires ci-dessous sera refusé.

✅ 2. Principes Angular à mettre en œuvre

Obligatoires

Composants : architecture en composants réutilisables (communication @Input / @Output)
Directives et pipes : directives structurelles (*ngIf, *ngFor ou @if, @for), au moins un pipe personnalisé
Services et injection de dépendances : logique métier et accès aux données dans des services
Routage : navigation, paramètres de route
Formulaires réactifs : validation (y compris un validateur personnalisé)
HttpClient : consommation de votre API REST (CRUD complet)
Gestion d’état : au minimum via des services et Signals
Tests : tests unitaires d’au moins un service et un composant

Bonus (non obligatoires, valorisés dans la note)

Guards : protection des routes (authentification / rôles)
Interceptors : ajout du token et gestion centralisée des erreurs

✅ 3. API REST et Swagger UI

Votre application consomme une API REST (ASP.NET Core, Node/Express, Spring Boot… au choix)
L’API doit être documentée avec OpenAPI / Swagger UI, accessible via /swagger (ou /api-docs)
Chaque endpoint doit être documenté : description, paramètres, corps de requête, codes de réponse
Minimum : 2 entités avec CRUD complet
Une capture de Swagger UI doit figurer dans le README.md

✅ 4. Déploiement avec Docker

Le projet entier doit se lancer avec une seule commande :

docker compose up --build

Votre dépôt doit contenir :

Un Dockerfile pour le frontend Angular (build multi-étapes : Node, puis Nginx)
Un Dockerfile pour l’API
Un fichier docker-compose.yml orchestrant le frontend, l’API et la base de données (si utilisée)
Un fichier .dockerignore
Un fichier .env.example (aucun secret dans le dépôt)

Dans le README.md, précisez les prérequis, la commande de lancement et les URL d’accès (ex. : application sur http://localhost:4200, Swagger UI sur http://localhost:5000/swagger).

✅ 5. Organisation GitHub

Chaque étudiant doit disposer d’un compte GitHub.
Rejoignez l’organisation GitHub du cours : 🔗https://github.com/Angluar-ICE4
Créez votre dépôt en respectant la nomenclature : nom-prenom-projet-angular

Exemples : benali-sarra-gestion-biblio, trabelsi-ahmed-reservation-salles

Structure attendue du dépôt

nom-prenom-projet-angular/
├── README.md
├── docker-compose.yml
├── .env.example
├── /frontend      (Angular + Dockerfile)
├── /backend       (API + Dockerfile)
├── /docs
├── /rapport
└── /presentation

Bonnes pratiques Git

Une branche par fonctionnalité (feature/login, feature/liste-produits…)
Des commits réguliers avec des messages clairs
Des Pull Requests pour intégrer vos modifications
Pas de commit massif la veille de la remise

📌 Merci de me communiquer votre identifiant GitHub (nom d’utilisateur) via Classroom dès que possible.

Une invitation à rejoindre l’organisation vous sera ensuite envoyée. Après réception :

Acceptez l’invitation GitHub.
Rejoignez l’organisation.
Créez votre dépôt en respectant la convention de nommage.
Ajoutez-moi comme collaborateur sur votre dépôt.

⚠️ Aucun dépôt ne pourra être créé dans l’organisation tant que vous n’aurez pas communiqué votre identifiant GitHub et accepté l’invitation.

✅ 6. Suivi du projet (Kanban GitHub)

Créez dans votre dépôt un projet GitHub Projects nommé Suivi du projet - [Nom du projet]
Colonnes minimales : 📌 Backlog, 📝 À faire, 🔄 En cours, 👀 En revue, ✅ Terminé
Chaque tâche est créée sous forme d’Issue (responsable, description, date limite, état)
Tâches types : cahier des charges, maquettes, conception, développement, tests, conteneurisation, rapport, soutenance



📝 7. Livrables

Dépôt GitHub complet et à jour
Application fonctionnelle lancée avec docker compose up --build
Rapport (PDF) et support de présentation
Soutenance individuelle avec démonstration

⚠️ 8. Critères d’évaluation

Couverture des principes Angular obligatoires
Bonus : Guards et Interceptors
Qualité du code et de l’architecture
Qualité et complétude de la documentation Swagger UI
Conteneurisation fonctionnelle (le projet doit démarrer avec docker compose up sur ma machine)
Gestion de projet : Kanban, Issues, Pull Requests
Régularité des commits tout au long du semestre
Qualité du README.md, du rapport et de la soutenance
Maîtrise personnelle du code : vous devrez expliquer et justifier vos choix techniques

🚫 Plagiat : tout code copié d’un autre étudiant ou généré sans compréhension entraînera une sanction. Les sources externes doivent être citées dans le README.md. Un projet qui ne démarre pas avec Docker sera pénalisé lors de la soutenance.


## Summary of the rules

### Angular
- Follow the Angular principles from the course: standalone components, services for data access, typed models, reactive forms with validators, routing with guards, an HTTP interceptor, pipes, signals and OnPush where it makes sense.
- Every component has its own .ts, .html and .scss files.
- Tests exist for services and components (Vitest).

### Backend
- Spring Boot with layered code (controller, service, repository, DTOs). Errors use ProblemDetail.
- Swagger/OpenAPI is available and documents every endpoint, with status codes and the bearerAuth lock.

### Docker
- Multi-stage Dockerfiles for frontend and backend.
- docker-compose.yml starts the whole project with one command.
- .env.example exists. The real .env is never committed.

### Repository layout
README.md, docker-compose.yml, .env.example, /frontend, /backend, /docs, /rapport, /presentation.

### Git
- One branch per feature, merged by pull request, never straight on main.
- Small commits with clear messages.

### Kanban
- A GitHub project named "Suivi du projet - CASE/404" with the columns Backlog, À faire, En cours, En revue, Terminé.
- Issues have an assignee, a description, a deadline (Date limite) and a state, and they are linked to the board.

### README and sources
- The README is written in French and explains how to run the project, the architecture and the endpoints.
- Every external source, library, plugin or tool is cited in the README (for example Spring Security, jjwt, Impeccable).
- Plagiarism clause: the student must be able to explain every line of code. Do not add code that is not explained in a short comment or in the README.

### AI usage
- The work is done with an AI agent. Keep the proof in the repo: CLAUDE.md, the skills in .claude/skills, the plugins used (docs/ai/plugins.md) and the main prompts (docs/ai/prompts.md).

## Audit report format
| Area | Rule | Status | Evidence | Smallest fix |
End with the 3 most urgent gaps. Do not edit files during an audit.