# Outils d'IA, skills et plugins

Le projet CASE/404 a été réalisé avec l'aide d'un agent IA. Ce fichier indique **quels outils** ont été utilisés et **comment ils sont encadrés**. Les prompts principaux sont dans [prompts.md](prompts.md).

## Principe de travail

L'agent propose, je décide. Pour chaque fonctionnalité :

1. l'agent lit les règles du projet et présente un **plan** par groupes (A, B, C, D) ;
2. il s'arrête après chaque groupe et attend mon « OK » ;
3. il donne les résultats de tests comme preuve (nombre de fichiers et de tests) ;
4. je relis le code, je relance les tests et je teste dans le navigateur ;
5. **c'est moi qui fais les commits, les push, les Pull Requests et les merges.**

Cette dernière règle est imposée dans la configuration : `git push` est interdit à l'agent (voir ci-dessous).

## Outils utilisés

| Outil | Type | Où | Rôle |
|---|---|---|---|
| Claude Code (Anthropic) | Agent de code | VS Code / terminal | Écrit et modifie le code par petits groupes, après un plan validé |
| `case404-design-rules` | Skill du projet | `.claude/skills/case404-design-rules/SKILL.md` | Règles de design : couleurs et polices uniquement par variables CSS (tokens), Anton pour les titres, Inter pour le reste, liste de choses interdites (dégradés, ombres partout, etc.) |
| `case404-prof-rules-check` | Skill du projet | `.claude/skills/case404-prof-rules-check/SKILL.md` | Contient la consigne du professeur et un mode **audit** : tableau règle / statut (OK, PARTIAL, MISSING) / preuve / correction minimale, sans modifier de fichier |
| Impeccable | Plugin Claude Code | activé dans `.claude/settings.json` (`impeccable@impeccable`) | Aide à la qualité du design de l'interface |
| Claude (claude.ai) | Assistant de chat | hors dépôt | Planification, explication du code, préparation du rapport (PDF) et de la présentation, que j'ai relus et complétés (captures Swagger et Kanban) |

## Configuration de sécurité de l'agent

Fichier `.claude/settings.json` :

- **Autorisé sans demander :** `npm test`, `git status`, `git diff`.
- **Demande ma confirmation :** toute autre commande `git`, `docker` et `mvn`.
- **Interdit :** `git push` et la lecture du fichier `.env` (aucun secret n'est lu par l'agent ni commité).

## Garde-fous contre les erreurs de l'agent

- **Empreintes (hash) des fichiers sensibles** relevées avant et après chaque groupe : guards, `app.routes.ts`, salle d'enquête, écran de victoire. Elles doivent rester identiques.
- **Recherches automatiques (grep)** : aucune couleur écrite en dur, aucune police hors du design, aucun appel HTTP dans les composants d'affichage.
- **Test `fonts.spec.ts`** : vérifie que les composants n'imposent pas leur propre police.
- **Tests Vitest** : 890 tests dans 79 fichiers côté frontend et 360 tests côté backend à la dernière exécution.
- **Test dans le navigateur** par moi avant chaque fusion.

## Transparence

Les commits réalisés avec l'agent portent la mention `Co-Authored-By: Claude`, ce qui fait apparaître Claude dans la liste des contributeurs GitHub. C'est voulu : l'usage de l'IA est déclaré ici et dans le README. Je suis capable d'expliquer chaque fichier du frontend et de justifier mes choix techniques.
