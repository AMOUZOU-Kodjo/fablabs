# CAHIER DES CHARGES TECHNIQUE — FRONTEND

## Projet : Archives des FabLabs au Togo

| Métadonnée | Valeur |
|---|---|
| Référence document | `CDC-FRONTEND-V1.0` |
| Version | 1.0 (projet) |
| Date de rédaction | 20 octobre 2026 |
| Statut du document | Proposé, en attente de validation |
| Rédigé pour | Équipe de développement Frontend |
| Langue | Français |
| Stack | React, JavaScript (ESM), sans TypeScript |
| Environnement d'hébergement | Cloudflare Pages |
| Document jumeau | [CDC-BACKEND-V1.0](./CAHIER_DES_CHARGES_BACKEND.md) |

---

## Table des matières

1. [Historique des versions](#1-historique-des-versions)
2. [Résumé exécutif](#2-résumé-exécutif)
3. [Objectifs et périmètre](#3-objectifs-et-périmètre)
4. [Hors périmètre de la V1](#4-hors-périmètre-de-la-v1)
5. [Décisions confirmées](#5-décisions-confirmées)
6. [Propositions en attente de validation](#6-propositions-en-attente-de-validation)
7. [Architecture globale](#7-architecture-globale)
8. [Diagrammes Mermaid](#8-diagrammes-mermaid)
9. [Modules et pages](#9-modules-et-pages)
10. [Gestion d'état et données](#10-gestion-état-et-données)
11. [Routage](#11-routage)
12. [Consommation de l'API REST](#12-consommation-de-lapi-rest)
13. [Authentification côté client](#13-authentification-côté-client)
14. [Permissions et interfaces conditionnelles](#14-permissions-et-interfaces-conditionnelles)
15. [Cycle de vie des fichiers (côté client)](#15-cycle-de-vie-des-fichiers-côté-client)
16. [Expérience de modération](#16-expérience-de-modération)
17. [Recherche, catalogue et carte](#17-recherche-catalogue-et-carte)
18. [Bilinguisme et traductions manquantes](#18-bilinguisme-et-traductions-manquantes)
19. [Statuts, chargement, erreurs réseau, sessions](#19-statuts-chargement-erreurs-réseau-sessions)
20. [Accessibilité, performance, qualité](#20-accessibilité-performance-qualité)
21. [Tests et critères d'acceptation](#21-tests-et-critères-dacceptation)
22. [Déploiement et environnements](#22-déploiement-et-environnements)
23. [Risques et décisions ouvertes](#23-risques-et-décisions-ouvertes)
24. [Checklist avant mise en production](#24-checklist-avant-mise-en-production)
25. [Glossaire](#25-glossaire)

---

## 1. Historique des versions

| Version | Date | Auteur | Nature | Statut |
|---|---|---|---|---|
| 0.1 | 20/10/2026 | Équipe projet | Rédaction initiale | À valider |

---

## 2. Résumé exécutif

Le Frontend de la plateforme **Archives des FabLabs au Togo** est une application **React** en **JavaScript moderne uniquement (sans TypeScript)**, hébergée sur **Cloudflare Pages**, consommant l'API REST décrite dans `CAHIER_DES_CHARGES_BACKEND.md` (base `/api/v1`, cookie de session `httpOnly`).

Il couvre :

- La consultation publique du catalogue, de l'annuaire, de la bibliothèque, des équipements, des événements et de la carte.
- L'espace membre : compte, profil, contributions, soumissions.
- Les espaces de modération, d'affectation, de vérification de structures et d'administration, restreints aux permissions serveur.
- Le bilinguisme français/anglais avec repli sur le français lorsqu'une traduction manque.
- L'upload direct vers R2 (documents) et Cloudinary (images) via URL présignée.
- Les états de chargement, d'erreur réseau, d'expiration de session et les notifications.

Le Frontend **ne réimplémente jamais les règles métier** : il affiche et guide ; le serveur décide. Les contrôles d'affichage (masquer des boutons) sont de la confortabilité, pas de la sécurité.

---

## 3. Objectifs et périmètre

### 3.1 Objectifs V1

1. Sites publics : catalogue d'archives, annuaire, bibliothèque documentaire, équipements, événements, carte.
2. Authentification : inscription, vérification e-mail, connexion, déconnexion, mot de passe oublié/réinitialisation.
3. Espace membre : profil, sessions actives, organisations, contributions.
4. Parcours de contribution : brouillon → soumission → corrections → suivi du statut.
5. Espace modérateur : file, détail d'un dossier, décisions, affectations, disponibilités.
6. Espace vérification de structures : dossier, justificatifs, décisions.
7. Espaces admin : utilisateurs, rôles, audit, statistiques, santé outbox/search.
8. Recherche filtrée et carte des structures publiques.
9. Notifications in-app et liens e-mail (rappels).
10. Bilinguisme FR/EN.

### 3.2 Publics

| Public | Expérience |
|---|---|
| Visiteur | Lecture publique, recherche publique, carte, inscription |
| Membre | Contribution, suivi des soumissions, notifications |
| Représentant | Gestion du contenu de sa structure |
| Modérateur / national / remplaçant | File de modération selon périmètre |
| Admin / superadmin | Administration, audit, opérations critiques auditées |

### 3.3 Qualités non fonctionnelles

| Qualité | Exigence |
|---|---|
| Accessibilité | Cible WCAG 2.1 AA (auditeurs clavier, lecteurs d'écran, contrastes) — à valider |
| Performance | LCP < 2,5 s en 4G simulée sur les pages publiques (objectif) |
| SEO basique | Métadonnées, contenu public rendu ou rendu côté serveur léger (décision §23) |
| Résilience | Application utilisable en mode lecture si le moteur de recherche est en repli ; messages d'erreur actionnables |
| Sécurité client | Aucun secret stocké ; aucune logique d'autorisation faisant autorité ; cookies non lus en JS |

---

## 4. Hors périmètre de la V1

- Application mobile native / PWA complète (le site doit rester responsive ; installabilité PWA hors V1).
- Éditeur WYSIWYG avancé type Word (éditeur de texte riche simple suffit).
- Mode hors-ligne.
- Traduction automatique.
- Chat, commentaires temps réel.
- Multilingue au-delà du FR/EN.

---

## 5. Décisions confirmées

| ID | Décision | Source |
|---|---|---|
| FD-01 | React + JavaScript ESM, **aucun TypeScript** (JSDoc possible) | D-01 backend |
| FD-02 | Hébergement Cloudflare Pages | Prompt backend §20 |
| FD-03 | API `/api/v1`, format de réponse `{ data, meta }` / `{ error }` conforme au backend | §14 backend |
| FD-04 | Authentification par cookie `httpOnly` (pas de token en localStorage) ; `credentials: 'include'` | P-03 backend |
| FD-05 | Upload direct vers R2/Cloudinary par URL présignée ; le navigateur n'envoie jamais le binaire à l'API Node | §16 backend |
| FD-06 | Bilinguisme FR/EN ; langue par défaut FR ; repli FR si traduction manquante | §10.1 backend |
| FD-07 | Le Frontend n'affiche que les actions que le serveur a rendues possibles ; toute action sensible est confirmée par le serveur | §12.4 backend |
| FD-08 | Statuts d'archives, transitions et libellés alignés sur les machines à états backend (§13) | D-13 |
| FD-09 | Double approbation : l'UI empêche les doubles clics et affiche la progression (1/2, 2/2) ; seule la serveur valide | D-10 |
| FD-10 | Fuseau d'affichage des dates métier : `Africa/Lome` ; stockage et comparaisons en UTC | D-16 |

---

## 6. Propositions en attente de validation

| ID | Proposition | Statut |
|---|---|---|
| FP-01 | Vite ou Create React App désuète → **Vite** comme bundler | Recommandé |
| FP-02 | Routage : `react-router` v6+ | Recommandé |
| FP-03 | État serveur : TanStack Query (React Query) ou équivalent | Recommandé |
| FP-04 | État local/UI : contextes React + hooks ; Zustand si complexité croissante | À valider |
| FP-05 | Styling : CSS Modules ou Tailwind (choix équipe) | À valider |
| FP-06 | i18n : `i18next` + `react-i18next` (ou léger maison) | Recommandé |
| FP-07 | Formulaires : libellé/validation miroir `zod` partagé si possible avec le backend | À valider |
| FP-08 | Carte : Leaflet + OpenStreetMap (pas de clé payante) | Recommandé |
| FP-09 | Tests : Vitest + React Testing Library ; Playwright pour E2E | Recommandé |
| FP-10 | SSR/SSG partiel pour le SEO public (ex. prerender) | À valider |

---

## 7. Architecture globale

### 7.1 Décision

Application **SPA React** statique (bundle JS/CSS/HTML) servie par Cloudflare Pages, communiquant avec le Backend par HTTPS JSON. Aucun rendu métier sensible côté client.

| Couche | Choix | Statut |
|---|---|---|
| UI | React 18+ (version exacte à vérifier) | Confirmé (FD-01) |
| Bundler | Vite | FP-01 |
| Routing | react-router | FP-02 |
| Data fetching | TanStack Query | FP-03 |
| i18n | i18next | FP-06 |
| Carte | Leaflet + OSM | FP-08 |
| Hébergement | Cloudflare Pages | FD-02 |

### 7.2 Vue d'ensemble

```mermaid
flowchart LR
    subgraph Navigateur
        R[React SPA]
        Q[Cache data - React Query]
        S[État UI - contextes/hooks]
        I[i18n FR/EN]
    end

    R --> Q --> S
    I --> R
    R -->|fetch credentials include /api/v1| API[Backend Express]
    R -->|PUT avec URL presignee| R2[Cloudflare R2]
    R -->|upload image| CLO[Cloudinary]
    API --> PG[(PostgreSQL)]
```

### 7.3 Règles d'architecture

1. **Aucune règle métier décisive côté client** (transitions, permissions, quotas).
2. Un seul module `api/` centralise : base URL, `credentials: 'include'`, en-tête `Accept-Language`, gestion de l'erreur `{ error }`, `requestId` remonté en debug.
3. Les hooks de données ne contiennent pas de JSX ; les composants ne contiennent pas d'appels `fetch` directs.
4. Les constantes de statuts/permissions partagées sont dans `src/constants/` et doivent rester alignées sur le backend (une divergence est un bug).
5. Pas de stockage de données sensibles en `localStorage` (préférences de langue et thème uniquement).

---

## 8. Diagrammes Mermaid

### 8.1 Cycle de vie d'une soumission (vue utilisateur)

```mermaid
stateDiagram-v2
    [*] --> Brouillon
    Brouillon --> Soumise: Enregistrer la soumission
    Soumise --> EnRevue: Affectation confirmee
    EnRevue --> CorrectionsDemandees: Demande de corrections
    CorrectionsDemandees --> Soumise: Nouvelle version deposee
    EnRevue --> Approuvee: Approbations completes
    EnRevue --> Refusee: Refus motive
    CorrectionsDemandees --> Refusee: Refus motive
    Approuvee --> Publiee: Publication
    Publiee --> Suspendue: Suspension
    Suspendue --> Publiee: Levée
    Publiee --> Archivee: Archivage
    Suspendue --> Archivee: Archivage
    Archivee --> Publiee: Reactivation
```

### 8.2 Séquence — Session expirée pendant une action

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant APP as React App
    participant API as Backend

    U->>APP: Clique sur Enregistrer
    APP->>API: PATCH /me ou POST /submissions
    API-->>APP: 401 UNAUTHENTICATED
    APP->>APP: Annule l'ecriture optimiste
    APP-->>U: Modal Session expiree + retour vers /login avec next
    U->>API: POST /auth/login
    API-->>APP: 200 + nouveau cookie
    APP->>API: Rejoue l'action initiale si l'utilisateur confirme
```

### 8.3 Séquence — Upload d'un document d'archive

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant APP as React App
    participant API as Backend
    participant R2 as R2

    U->>APP: Selectionne rapport.pdf
    APP->>APP: Controle client taille + extension (confort)
    APP->>API: POST /files/upload-intents
    API-->>APP: 201 uploadUrl + fileId + expiresAt
    APP->>R2: PUT fichier (progression affichee)
    R2-->>APP: 200
    APP->>API: POST /files/:id/complete
    API-->>APP: 200 file verifie ou erreur (SIZE_MISMATCH, SCAN_INFECTED...)
    alt Verification en attente
        APP-->>U: Statut "verification en cours"
    else OK
        APP-->>U: Fichier rattache au brouillon
    end
```

---

## 9. Modules et pages

### 9.1 Arborescence proposée

```
src/
  main.jsx
  app/                  # App, routeur, providers (i18n, query, auth, theme)
  api/                  # client fetch + ressources (auth, archives, submissions...)
  constants/            # statuts, codes d'erreur, permissions (alignés backend)
  hooks/                # useSession, usePermission, usePaginatedQuery...
  i18n/                 # locales fr.json, en.json
  components/
    common/             # Button, Modal, Table, Pagination, Toast, Skeleton...
    forms/              # champs réutilisables, validation
    archive/            # cartes, filtres, détails
    moderation/         # file, décisions, affectations
    upload/             # dropzone, progression, gestion d'erreurs
  pages/
    public/             # Accueil, Catalogue, Annuaire, Détails, Carte, Recherche...
    auth/               # Login, Register, VerifyEmail, Forgot/Reset
    member/             # Dashboard, Profil, Mes contributions, Organisations
    submit/             # Formulaire brouillon, soumission, corrections
    moderation/         # Queue, Dossier, Disponibilités
    verification/       # Dossier structure
    admin/              # Users, Roles, Audit, Stats, Outbox, Search
    errors/             # 403, 404, 500, hors-ligne
```

### 9.2 Pages publiques

| Route (front) | Page | Contenu | API associée |
|---|---|---|---|
| `/` | Accueil | Présentation, compteurs, dernières publications | `GET /stats/public`, `GET /archives` |
| `/archives` | Catalogue | Grille/liste, filtres (type, région, langue, dates), pagination | `GET /archives` |
| `/archives/:id` | Détail archive | Contenu traduit, fichiers téléchargeables, structure, droits d'attribution | `GET /archives/:id`, `GET /files/:id/download` |
| `/organisations` | Annuaire | Liste, filtres type/région/vérification | `GET /organizations` |
| `/organisations/:id` | Détail structure | Infos, contenus rattachés | `GET /organizations/:id` |
| `/equipements` | Équipements | Modèles et unités listées | `GET /equipment/models`, `GET /equipment/units` |
| `/evenements` | Événements | À venir / passés | `GET /events` |
| `/recherche` | Recherche | Plein texte + filtres + résultats paginés | `GET /search` |
| `/carte` | Carte | Points des structures publiées | `GET /map/points` |
| `/connexion` | Connexion | Formulaire login | `POST /auth/login` |
| `/inscription` | Inscription | Formulaire register | `POST /auth/register` |
| `/verification-email` | Vérification e-mail | Lecture du `token` d'URL, appel API | `POST /auth/verify-email` |
| `/mot-de-passe-oublie` | Oublié | Demande | `POST /auth/forgot-password` |
| `/reinitialisation` | Reset | Nouveau mot de passe + `token` | `POST /auth/reset-password` |

### 9.3 Pages membres

| Route | Page | Permissions affichées | API |
|---|---|---|---|
| `/espace` | Tableau de bord | connecté | `GET /auth/session`, compteurs |
| `/espace/profil` | Profil + sessions | `profile.*:own` | `GET/PATCH /me`, `/me/sessions` |
| `/espace/organisations` | Mes structures | selon membership | `GET /organizations` filtré |
| `/espace/contributions` | Mes soumissions | `submission.read:own` | `GET /submissions` |
| `/contribuer` | Nouveau brouillon | `archive.create_draft` | `POST /archives` |
| `/contribuer/:archiveId` | Éditeur de brouillon | `archive.update:own_draft` | `PATCH /archives/:id`, traductions, fichiers |
| `/contribuer/:archiveId/soumettre` | Confirmation de soumission | `submission.create` | `POST /submissions` |
| `/espace/soumissions/:id` | Suivi d'une soumission | soumetteur | `GET /submissions/:id` |
| `/espace/soumissions/:id/corrections` | Formulaire de correction | soumetteur | `POST /submissions/:id/corrections` |

### 9.4 Pages modération / vérification / admin

| Route | Page | Accès affiché | API |
|---|---|---|---|
| `/moderation` | File de travail | `submission.read:assigned` | `GET /moderation/queue` |
| `/moderation/:submissionId` | Dossier | affecté | `GET /submissions/:id` + décisions |
| `/moderation/disponibilites` | Absences/disponibilités | `moderation.availability.manage:own` | `GET/POST /moderation/availability` |
| `/admin/affectations/:submissionId` | Proposer/confirmer modérateur | `moderation.assign.*` | recommendations + assignments |
| `/verifier/:organizationId` | Dossier de vérification | représentant ou `org.verify.decide` | `verification-cases` |
| `/admin` | Console admin | `stats.read:admin` | `GET /stats/admin` |
| `/admin/utilisateurs` | Utilisateurs | `user.read:any_private` | `GET /admin/users` |
| `/admin/audit` | Journal d'audit | `audit.read` | `GET /admin/audit-logs` |
| `/admin/sante` | Outbox, search, sauvegardes | `audit.read` | `GET /admin/outbox`, health |

Toute route protégée applique : vérification de session au chargement ; si 401 → redirection `/connexion?next=…` ; si 403 → page `403` explicative (jamais d'écran blanc).

---

## 10. Gestion d'état et données

### 10.1 Catégories d'état

| Catégorie | Solution proposée | Exemples |
|---|---|---|
| Serveur (cache) | React Query | listes, détails, session |
| Session utilisateur | Contexte `AuthProvider` alimenté par `GET /auth/session` | rôles, périmètres, lang |
| UI locale | `useState`/`useReducer` | modales, onglets, filtres en cours |
| Préférences | `localStorage` minuscule | `lang`, thème clair/sombre |
| Formulaires | État contrôlé + validation | brouillons, login |

### 10.2 Règles React Query

- Clés de requête structurées : `['archives', filters]`, `['submission', id]`.
- Mutation : invalidation ciblée ; **pas** d'optimisme sur les décisions de modération et les transitions (risque d'affichage mensonger).
- L'optimisme est toléré sur : marquage notification lue, préférences de profil.
- Toute mutation sensible rejoue un `GET /auth/session` après 401.

### 10.3 Pagination, tri, filtres

- Composant `Pagination` commun : page, pageSize, total, totalPages depuis `meta`.
- Filtres dans l'URL (query string) sur les pages publiques → partage de lien et retour arrière corrects.
- Annulation des requêtes en vol (AbortController) au changement de filtre.

---

## 11. Routage

- Routes publiques accessibles sans session ; routes `/espace/**`, `/moderation/**`, `/admin/**` protégées par wrapper `RequireAuth` + `RequirePermission` (confort uniquement).
- `404` : page dédiée avec liens vers le catalogue et la recherche.
- Les liens e-mail (vérification, réinitialisation) pointent vers le Frontend avec `token` en query ; le token n'est **jamais** écrit dans le `localStorage`.
- Après login : retour sur `next` validé (chemin relatif uniquement, jamais d'URL externe — protection open redirect).

---

## 12. Consommation de l'API REST

### 12.1 Client API central

```js
/**
 * Contrat du client (JSDoc, illustration)
 * @typedef {Object} ApiClient
 * @property {(path: string, options?: object) => Promise<any>} request
 * // - credentials: 'include'
 * // - Accept-Language courant
 * // - X-Request-Id généré côté client pour le debug
 * // - mappe { error: { code, message, details, requestId } } vers ApiError
 */
```

Codes d'erreur gérés explicitement côté UI :

| Code backend | Comportement Frontend |
|---|---|
| `VALIDATION_ERROR` | Erreurs champ par champ depuis `details` |
| `UNAUTHENTICATED` | Modal session expirée → login avec `next` |
| `AUTH_INVALID_CREDENTIALS` | Message unique, pas de distinction email/mot de passe |
| `AUTH_EMAIL_NOT_VERIFIED` | Écran « vérifiez votre e-mail » + renvoi possible |
| `ACCOUNT_SUSPENDED` | Message + contact support |
| `PERMISSION_DENIED` / `FORBIDDEN_ARCHIVE` | Page 403 ou message inline ; ne jamais afficher le contenu |
| `SELF_APPROVAL_FORBIDDEN` | Message clair : vous ne pouvez pas approuver votre propre contribution |
| `DUPLICATE_APPROVER` | Message : cette approbation existe déjà |
| `VERSION_APPROVAL_INVALIDATED` | Message : le contenu a changé, rechargez le dossier |
| `INVALID_TRANSITION` | Recharger l'état du dossier, message d'indisponibilité de l'action |
| `FILE_TOO_LARGE` / `MIME_NOT_ALLOWED` / `QUOTA_EXCEEDED` | Message précis + conseil |
| `RATE_LIMITED` | Compte à rebours si fourni, sinon message + délai |
| `INTERNAL_ERROR` | Message générique + `requestId` copiable |
| `SEARCH_UNAVAILABLE` | Bannière mode dégradé ; suggestion de réessayer |
| `TOKEN_EXPIRED` / `TOKEN_INVALID` | Page dédiée + lien « demander un nouveau lien » |

### 12.2 Concordance des routes

Le Frontend doit consommer **exactement** les routes documentées au §14 du cahier des charges Backend (mêmes chemins, mêmes méthodes, mêmes codes). Toute divergence est une anomalie de cohérence à tracer avant implémentation (voir rapport de vérification backend/frontend).

Familles utilisées : auth, me, organizations, verification-cases, archives, projects, documents, equipment, events, submissions, moderation, content-reports, reexaminations, files, search, map, stats, admin.

### 12.3 Formats

- Requêtes écriture : JSON ; `Idempotency-Key` généré par le client sur les soumissions et décisions.
- Dates : envoyées en ISO 8601 UTC ; affichées en `Africa/Lome` via `Intl` (§19).
- Pagination et tris : conformes aux conventions backend (§14.1).
- `Accept-Language: fr` ou `en` selon la langue active ; les champs traduits reviennent dans `data` selon la langue demandée et le repli serveur.

---

## 13. Authentification côté client

### 13.1 Parcours

1. **Inscription** : formulaire → `POST /auth/register` → écran « consultez votre e-mail » (message identique que le compte existe ou non côté serveur).
2. **Vérification** : `/verification-email?token=` → `POST /auth/verify-email` → succès (lien connexion) ou échec (renvoi).
3. **Connexion** : formulaire → cookie posé par le serveur → `AuthProvider` recharge la session → retour `next`.
4. **Déconnexion** : `POST /auth/logout` → vidage du cache React Query → accueil.
5. **Mot de passe** : oublié → formulaire → message générique ; reset avec `token` → succès → toutes les sessions invalidées (message à l'utilisateur).

### 13.2 Règles

- Jamais de mot de passe en clair dans les logs navigateur (pas de `console.log` de payload).
- `autocomplete` corrects (`email`, `current-password`, `new-password`).
- Affichage/masquage du mot de passe accessible au clavier.
- Le cookie étant `httpOnly`, l'état de session vient exclusivement de `GET /auth/session` et des réponses 401.
- `GET /auth/session` appelé au boot de l'application et après chaque reconnexion.

---

## 14. Permissions et interfaces conditionnelles

### 14.1 Principe (FD-07)

- Le serveur renvoie dans `GET /auth/session` : rôles actifs, périmètres (`scope`), et éventuellement une liste de permissions si le backend l'expose (à confirmer §23).
- Le Frontend utilise `usePermission(code, context)` pour **afficher ou masquer** des contrôles.
- **Toute** action reste soumise au contrôle serveur ; masquer un bouton n'est pas une sécurité.
- Les libellés d'actions impossibles peuvent être remplacés par une explication (ex. « Publication réservée au workflow de modération ») au lieu d'un bouton absent, selon les tests utilisateurs (à valider).

### 14.2 Matrices d'affichage (résumé)

| Écran | Condition d'affichage |
|---|---|
| Bouton « Soumettre » | `submission.create` et brouillon valide |
| File `/moderation` | session avec affectations ou périmètre lecture assignée |
| Bouton « Approuver » | affectation active sur le dossier ET `submitter_id ≠ moi` |
| Second approbateur (`dual`) | progression visible 1/2 ou 2/2 ; jamais de bouton si déjà approuvé par moi |
| « Confirmer l'affectation » | `moderation.assign.confirm` |
| Console `/admin` | `stats.read:admin` ou plus |
| « Consulter les documents confidentiels » | jamais de lien globale ; uniquement dans les contextes où le serveur suggère l'existence (et le serveur autorise le téléchargement) |

### 14.3 Cas spécifiques double approbation

- Badge `required_approvals` : « Approbations : 1/2 ».
- Si j'ai déjà approuvé : bouton désactivé + libellé « Vous avez déjà approuvé cette version ».
- Après modification majeure : rechargement du dossier ; message « Les approbations précédentes ont été annulées ».
- Concurrence : le serveur tranche (`DUPLICATE_APPROVER`) ; l'UI affiche le conflit sans perdre le commentaire saisi si possible.

---

## 15. Cycle de vie des fichiers (côté client)

### 15.1 Documents (R2)

1. `POST /files/upload-intents` avec `purpose`, `filename`, `mimeType`, `byteSize`, `archiveItemId` optionnel.
2. Contrôle **confort** en amont : taille ≤ 25 Mo (constante configurable), extension dans la liste blanche affichée.
3. `PUT` vers `uploadUrl` avec barre de progression ; gestion 4xx/5xx du stockage (message : réessayer ; nouvelle intention si expirée).
4. `POST /files/:id/complete` ; afficher `pending` (vérification), `clean` (prêt), ou erreur (`SIZE_MISMATCH`, `SCAN_INFECTED`, `OBJECT_MISSING`).
5. Nouvelle intention si `expiresAt` dépassé (jamais réutiliser une URL périmée).

### 15.2 Images (Cloudinary)

Même schéma d'intention/complete côté API ; le `PUT`/`POST` suit la configuration renvoyée par le backend (unsigned preset ou signature serveur — **à confirmer** avec le choix backend final §16). Affichage de vignette optimisée côté client sans stocker d'URL présignée longue.

### 15.3 Téléchargement

- Lien bouton « Télécharger » → `GET /files/:id/download` → redirection 302 ou proxy.
- Si 403 : message selon visibilité (« Document réservé aux membres de la structure », etc.) sans révéler l'existence d'un contenu plus sensible.
- Fichiers `pending` scan : bouton remplacé par le statut « en vérification ».

### 15.4 Suppression

- Seulement sur brouillons (proprio) : confirmation modale ; 409 `FILE_IN_PUBLISHED_CONTENT` → message « remplacez le fichier ou suspendez le contenu ».

---

## 16. Expérience de modération

### 16.1 File de travail

- Liste triable par SLA restant (couleur : vert/orange/rouge) ; filtres : type, région, statut, non affecté.
- Affichage du délai restant calculé côté serveur si fourni ; sinon calcul local à titre indicatif (jours ouvrés `Africa/Lome`) — **le serveur reste la référence**.
- Pagination serveur.

### 16.2 Dossier

- En-tête : type, sensibilité (badge), mode d'approbation, statut, version courante.
- Contenu traduit avec sélecteur de langue.
- Historique des états (`submission_state_history`) en timeline.
- Décisions : `approve`, `request_changes`, `reject` avec commentaire obligatoire pour `request_changes` et `reject`.
- En mode `dual` : panneau « Approbations » avec distincts (1/2, 2/2), désactivation si contributeur ou déjà approuvé.

### 16.3 Affectation (admin)

- Bouton « Générer des propositions » → tableau des candidats : score, facteurs (compétences, région, charge, disponibilité), avertissement de conflit.
- Confirmer / corriger (liste des modérateurs éligibles) / refuser.
- Correction manuelle : **champ justification obligatoire** (contrainte miroir de l'API).
- Aucun candidat : état vide explicite « aucun candidat admissible — dossier en attente, alerte envoyée » (aucun bouton d'attribution hasardeux).

### 16.4 Absences

- Calendrier de déclaration : type d'absence, dates, motif.
- Liste des dossiers affectés pendant l'absence + proposition de remplaçant si le serveur envoie des recommandations.
- Message clair : « Le remplacement ne réinitialise pas le délai de traitement ».

### 16.5 Notifications

- Cloche avec liste (`notifications`) + marquage lu.
- E-mails : liens profonds vers les pages de dossier concernées.

---

## 17. Recherche, catalogue et carte

### 17.1 Catalogue

- Grille/liste responsive ; carte d'archive : titre (langue active, repli FR), type, région, vignette si `public`.
- Filtres : type, région, langue, structure, catégorie, plage de dates ; réinitialisation ; compteur de résultats.
- Aucun filtre ne doit permettre d'afficher un contenu auquel l'utilisateur n'a pas droit (le serveur filtre ; l'UI n'affiche que ce qui revient).

### 17.2 Recherche

- Champ plein texte + filtres ; URL partageable.
- États : chargement (squelettes), résultats, vide, `degraded=true` (bannière « recherche simplifiée »), `SEARCH_UNAVAILABLE` (message + réessai).
- Suggest (`/search/suggest`) : debounce 300 ms, accessibilité clavier.

### 17.3 Carte

- Leaflet + OSM ; clustering des points denses.
- Filtres région/type ; clic → panneau détail + lien structure.
- Ne jamais afficher de coordonnées d'organisations non publiées (le serveur ne les renvoie pas).
- Alternative liste pour l'accessibilité (obligatoire en complément de la carte).

### 17.4 Détail d'archive

- Contenu traduit ; note de repli linguistique si traduction absente (§18).
- Badge sensibilité non exposé publiquement pour `confidential` (le visiteur ne voit que du contenu autorisé ; pas de fuite d'existence via l'UI publique).
- Fichiers avec bouton de téléchargement selon droits ; mention licence/attribution depuis `publication_authorizations` si le serveur la renvoie.

---

## 18. Bilinguisme et traductions manquantes

| Règle | Comportement |
|---|---|
| Langue par défaut | `fr` |
| Choix utilisateur | Sélecteur FR/EN dans l'en-tête ; `lang` persisté (`localStorage` + `PATCH /me/lang` si connecté) |
| Contenu traduit | Affiché dans la langue active ; si absente, repli serveur `fr` |
| Repli visible | Si le serveur renvoie un contenu en FR pour une demande EN, l'UI affiche un bandeau discret : « Traduction en cours ; version française affichée » |
| UI de l'application | 100 % traduite ; les clés manquantes en `en` signalées par un test CI (pas de clé brute visible) |
| Dates | Format localisé (`Intl.DateTimeFormat`) en fuseau `Africa/Lome` |
| Validation | Messages d'erreur API : afficher `message` du serveur (déjà localisé côté serveur si prévu) ou traduire par code d'erreur côté client (décision §23) |
| Contenu utilisateur | Pas de traduction automatique ; le contributeur saisit FR et/ou EN |

---

## 19. Statuts, chargement, erreurs réseau, sessions

### 19.1 Chargement

- Squelettes (skeletons) pour listes et détails ; jamais d'écran vide sans indication.
- Boutons d'action : état désactivé + spinner pendant les mutations ; protection anti-double-clic.
- Upload : progression par fichier ; annulation possible avant `complete`.

### 19.2 Erreurs réseau

| Situation | Comportement |
|---|---|
| Hors-ligne / timeout | Bannière « connexion instable » ; bouton Réessayer ; pas de perte silencieuse des formulaires (brouillon local `sessionStorage` optionnel — à valider) |
| 500 / `INTERNAL_ERROR` | Page ou toast avec `requestId` copiable ; pas de stack trace |
| 503 maintenance | Page dédiée si connue |
| Échec mutation | Message + conservation des données saisies |

### 19.3 Sessions

- Expiration : interception 401 → modale « session expirée » → login → retour `next` → rejeu de l'action si l'utilisateur le souhaite.
- Changement de mot de passe depuis un autre onglet : la prochaine mutation renverra 401 → même traitement.
- `/me/sessions` : liste avec bouton révoquer (session courante marquée).

### 19.4 Statuts d'archives — libellés (miroir backend)

| Statut | Libellé FR | Libellé EN |
|---|---|---|
| `draft` | Brouillon | Draft |
| `submitted` | Soumis | Submitted |
| `in_review` | En cours de revue | In review |
| `corrections_requested` | Corrections demandées | Corrections requested |
| `approved` | Approuvé | Approved |
| `published` | Publié | Published |
| `suspended` | Suspendu | Suspended |
| `archived` | Archivé | Archived |
| `rejected` | Refusé | Rejected |

Badges de couleur constants ; jamais d'affichage d'une action de transition non permise (§14).

---

## 20. Accessibilité, performance, qualité

| Domaine | Exigences minimales |
|---|---|
| Clavier | Tous les contrôles atteignables ; focus visible ; pièges de focus gérés dans les modales |
| Lecteur d'écran | Labels associés ; rôles ARIA sur toasts, modales, erreurs de champ (`aria-live`) ; images alternatives |
| Contraste | AA (4,5:1 texte courant) |
| Responsive | Mobile-first ; tableaux de modération scrollables ; carte alternative liste |
| Performance | Code-splitting par route ; images dimensionnées ; cache HTTP des assets immuables (Pages) ; pas de bibliothèque lourde inutile |
| SEO public | Titre/description uniques ; données structurées basiques si SSR/S SG validé (FP-10) |
| Analytics | Si outil tiers, respect du consentement (à valider §23) |

---

## 21. Tests et critères d'acceptation

### 21.1 Stratégie

| Niveau | Objet | Outil |
|---|---|---|
| Unitaires | Hooks, utilitaires dates/i18n, mapping erreurs | Vitest |
| Composants | Rendu, interactions, états d'erreur | Vitest + React Testing Library |
| E2E | Parcours critiques (mock API ou recette) | Playwright |
| i18n | Pas de clés manquantes FR/EN | Script CI |
| Accessibilité | Audit automated + revue manuelle clavier | axe + revue |

### 21.2 Critères d'acceptation (vérifiables)

| # | Critère | Résultat attendu |
|---|---|---|
| F-01 | Inscription → lien e-mail (simulé) → vérification → login | Parcours complet sans erreur |
| F-02 | Mot de passe oublié : réponse identique pour compte inconnu | Message générique unique |
| F-03 | Session expirée sur enregistrement | Modale + retour après login + rejeu possible |
| F-04 | Catalogue : filtres + pagination + URL partageable | État restauré au retour sur le lien |
| F-05 | Archive non publiée inaccessible par URL directe | 403/404 géré, aucun contenu affiché |
| F-06 | Soumission non connecté | Redirection login avec `next` |
| F-07 | Upload fichier valide | Progression, statut vérifié, rattachement |
| F-08 | Upload > 25 Mo | Message précis côté client + rejet serveur confirmé |
| F-09 | URL présignée expirée | Réintention automatique proposée |
| F-10 | Dossier `dual` : un seul bouton Approuver par personne ; progression 1/2→2/2 | Comportement conforme |
| F-11 | Contributeur sur sa soumission | Aucun bouton d'approbation ; tentative API masquée par message serveur |
| F-12 | Modification majeure | Message d'invalidation des approbations ; UI rechargée |
| F-13 | Affectation : justification obligatoire si écart avec la proposition | Envoi bloqué sans justification |
| F-14 | Aucun candidat | État vide + pas d'attribution possible |
| F-15 | Absence modérateur | Message « délai non réinitialisé » visible |
| F-16 | Recherche moteur indisponible | Bannière dégradée ou 503 gérée ; retry |
| F-17 | Contenu FR seul en langue EN | Repli FR + bandeau de traduction |
| F-18 | Toute l'UI traduite EN | 0 clé brute affichée |
| F-19 | Dates affichées en `Africa/Lome` | Vérifié sur un cas limite fuseau |
| F-20 | 403 admin sur `/admin` pour un membre | Page 403, pas de fuite de données |
| F-21 | Clavier : parcours login → catalogue → détail | Sans souris, focus visible partout |
| F-22 | Double clic sur Enregistrer | Une seule mutation réseau |

Aucun test n'est affirmé comme exécuté dans ce document.

---

## 22. Déploiement et environnements

| Environnement | URL (exemple) | Backend | Branches |
|---|---|---|---|
| Preview | `preview-<branche>.pages.dev` | API de test | chaque PR |
| Staging | `staging.…` | API recette | `main` |
| Production | domaine final | API production | tag/release |

- Configuration par variable d'environnement Pages : `VITE_API_BASE_URL` (ou équivalent) par environnement.
- Preview Deploys activés ; protection de la branche `main`.
- Rollback : Pages garde les déploiements ; rollback en un clic.
- Secrets : aucune clé secrète dans le bundle ; uniquement des URLs publiques d'API.
- Headers de sécurité : CSP compatible Cloudinary/R2 (ou utilisation des seules URLs servies par le backend) — à valider au déploiement.

---

## 23. Risques et décisions ouvertes

| ID | Sujet | Proposition | Décision attendue |
|---|---|---|---|
| FO-01 | SEO public : SPA pure vs prerender | Prerender léger des pages publiques | Valider FP-10 |
| FO-02 | Exposition des permissions à la session | Le backend renvoie-t-il une liste `permissions[]` ? | Confirmer avec backend |
| FO-03 | Localisation des messages d'erreur | Privilégier `error.message` serveur | Confirmer la couverture FR/EN backend |
| FO-04 | Brouillon local en cas d'échec réseau | `sessionStorage` pour formulaires longs | Valider ou rejeter |
| FO-05 | Images Cloudinary : signed vs unsigned | Selon décision backend §16 | Alignement |
| FO-06 | Choix styling | Tailwind ou CSS Modules | Décision équipe |
| FO-07 | Consentement analytics | Aucun outil tiers en V1 ? | Valider |
| FO-08 | Palette de composants | Bibliothèque (Radix, MUI…) ou maison accessible | Décision équipe |
| FO-09 | Mode sombre | Priorité V1 ou V1.1 | Valider |
| FO-10 | PWA / installabilité | Hors V1 | Confirmer |

---

## 24. Checklist avant mise en production

- [ ] Toutes les routes publiques et membres fonctionnelles contre l'API de recette.
- [ ] Concordance des routes/statuts/codes d'erreur avec le backend vérifiée (rapport REVUE_COHERENCE).
- [ ] Aucune action sensible affichée à tort pour un rôle non habilité (tests manuels par persona).
- [ ] Double approbation testée avec deux comptes distincts.
- [ ] Upload + téléchargement testés sur R2 et Cloudinary réels (recette).
- [ ] Parcours bilingue complet FR/EN sans clé brute.
- [ ] Dates en `Africa/Lome` vérifiées.
- [ ] Accessibilité : audit clavier + lecteur d'écran sur les parcours critiques.
- [ ] Performance : LCP des pages publiques mesuré et dans la cible (ou écart documenté).
- [ ] Erreurs réseau, session expirée, 403/404/500 : tous les écrans existants et testés.
- [ ] CSP/headers compatibles avec les requêtes API et stockages.
- [ ] Pas de secret dans le bundle ; `VITE_*` limitées à des valeurs publiques.
- [ ] CI verte (lint, tests, i18n) sur la release candidate.
- [ ] Plan de rollback Pages connu et testé.

---

## 25. Glossaire

| Terme | Définition |
|---|---|
| **SPA** | Application monopage React servie statiquement |
| **Cookie `httpOnly`** | Jeton de session inaccessible au JavaScript, lu par le serveur |
| **URL présignée** | URL d'upload/téléchargement temporaire délivrée par le backend |
| **Repli FR** | Affichage du contenu français quand la traduction EN manque |
| **Mode dégradé** | Recherche simplifiée quand le moteur dédié est indisponible |
| **Persona** | Profil type testé (visiteur, membre, modérateur, admin) |
| **`next`** | Chemin de retour après connexion (relatif, anti open redirect) |
| **`requestId`** | Identifiant de requête corrélatif aux logs backend |
| **SLA (affichage)** | Compte à rebours visuel ; la valeur fait foi côté serveur |
| **Preview deploy** | Déploiement automatique par branche sur Cloudflare Pages |

---

*Fin du document CDC-FRONTEND-V1.0. Ce cahier des charges est aligné sur CDC-BACKEND-V1.0 ; toute divergence détectée doit être tranchée avant implémentation, idéalement via le rapport de cohérence backend/frontend.*
