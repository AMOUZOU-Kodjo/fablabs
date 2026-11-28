# CAHIER DES CHARGES TECHNIQUE — BACKEND

## Projet : Archives des FabLabs au Togo

| Métadonnée | Valeur |
|---|---|
| Référence document | `CDC-BACKEND-V1.0` |
| Version | 1.0 (projet) |
| Date de rédaction | 20 octobre 2026 |
| Statut du document | Proposé, en attente de validation |
| Rédigé pour | Équipe de développement Backend |
| Langue | Français |
| Stack | Node.js, Express, JavaScript (ESM), PostgreSQL |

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
9. [Modules Backend](#9-modules-backend)
10. [Modèle relationnel PostgreSQL](#10-modèle-relationnel-postgresql)
11. [Dictionnaire des données](#11-dictionnaire-des-données)
12. [Permissions et rôles](#12-permissions-et-rôles)
13. [Machines à états](#13-machines-à-états)
14. [Catalogue de l'API REST](#14-catalogue-de-lapi-rest)
15. [Authentification et sécurité](#15-authentification-et-sécurité)
16. [Cycle de vie des fichiers](#16-cycle-de-vie-des-fichiers)
17. [Modération et affectations](#17-modération-et-affectations)
18. [Vérification des structures](#18-vérification-des-structures)
19. [Recherche et indexation](#19-recherche-et-indexation)
20. [Journalisation et notifications](#20-journalisation-et-notifications)
21. [Sauvegardes et reprise](#21-sauvegardes-et-reprise)
22. [Tests et critères d'acceptation](#22-tests-et-critères-dacceptation)
23. [Déploiement et maintenance](#23-déploiement-et-maintenance)
24. [Risques, dépendances et décisions ouvertes](#24-risques-dépendances-et-décisions-ouvertes)
25. [Checklist avant mise en production](#25-checklist-avant-mise-en-production)
26. [Glossaire technique](#26-glossaire-technique)

---

## 1. Historique des versions

| Version | Date | Auteur | Nature de la modification | Statut |
|---|---|---|---|---|
| 0.1 | 20/10/2026 | Équipe projet | Rédaction initiale du cahier des charges Backend | À valider |

---

## 2. Résumé exécutif

Le projet **Archives des FabLabs au Togo** vise à mettre en place une plateforme web de conservation, de recherche, de consultation et de partage des archives liées aux FabLabs, établissements scolaires, structures de formation et organisations technologiques et scientifiques au Togo.

Ce document définit le cahier des charges technique du **Backend** de la V1 :

- Un **monolithe modulaire** Node.js/Express exposant une API REST versionnée sous `/api/v1`.
- Une base **PostgreSQL** (fournisseur initialement Neon, interchangeable) comme source de vérité.
- Un stockage de fichiers **délégué** : Cloudflare R2 pour les documents d'archives, Cloudinary pour les images et médias visuels.
- Un fournisseur d'e-mails transactionnels interchangeable, derrière une interface d'adaptation.
- Un moteur de recherche dédié (Meilisearch envisagé) derrière une interface d'adaptation, réindexable depuis PostgreSQL.
- Un système de **permissions contextuelles** combiné à un RBAC, une **modération éditoriale** avec double approbation pour les archives sensibles, une **affectation proposée puis confirmée** des modérateurs, une gestion des absences, des journaux d'audit, des notifications et des sauvegardes indépendantes.

La V1 est **documentaire et modérée** : les contributions ne sont jamais publiées automatiquement, et aucun dépassement de délai ne déclenche une publication automatique.

> **Note** : ce document est un cahier des charges. Il ne contient pas de code applicatif. Les versions de dépendances devront être vérifiées au moment de l'implémentation. Les valeurs de délais, RPO/RTO et conservation sont des **propositions à valider**, pas des décisions approuvées.

---

## 3. Objectifs et périmètre

### 3.1 Objectifs fonctionnels de la V1

1. Catalogue d'archives de projets, consultable et modérable.
2. Annuaire des FabLabs et organisations.
3. Bibliothèque documentaire (documents, rapports, PDF).
4. Catalogue d'équipements et de matériels (modèles et unités physiques).
5. Espace des formations et événements.
6. Carte interactive des structures géolocalisées.
7. Comptes utilisateurs, espace membre, profil.
8. Contribution et soumission d'archives par les membres.
9. Modération éditoriale avant publication (workflow complet).
10. Vérification des structures et de leurs représentants.
11. Permissions contextuelles (RBAC + contexte).
12. Recherche dédiée avec filtres et respect strict des droits.
13. Système bilingue français/anglais.
14. Statistiques et outils d'administration.
15. Sauvegardes et procédure de restauration vérifiable.

### 3.2 Publics et modes d'accès

| Public | Accès |
|---|---|
| Visiteur non connecté | Consultation des contenus **publics** uniquement |
| Membre avec compte vérifié par e-mail | Contribution, soumission, consultation selon visibilité |
| Représentant de structure vérifiée | Gestion des contenus de sa structure |
| Modérateur spécialisé | Traitement des dossiers affectés dans son périmètre |
| Équipe nationale / remplaçants | Traitement du périmètre national habilité |
| Administrateur / superadministrateur | Administration, audit, opérations critiques auditées |

### 3.3 Qualités non fonctionnelles visées

| Qualité | Exigence V1 |
|---|---|
| Sécurité | Validation serveur systématique, contrôle d'accès serveur, audit des actions sensibles |
| Disponibilité | Objectif à définir (décision ouverte §24) ; sauvegardes indépendantes obligatoires |
| Performance de l'API | Réponses de lecture paginées < 500 ms hors recherche dédiée (objectif interne à vérifier en charge) |
| Maintainabilité | Monolithe modulaire, frontières de modules strictes, aucune dépendance directe routes → SQL |
| Portabilité | Fournisseurs (DB, stockage, e-mail, recherche) derrière interfaces d'adaptation |
| Localisation | Fuseau métier `Africa/Lome` pour l'affichage, UTC pour le stockage des instants |

---

## 4. Hors périmètre de la V1

Les éléments suivants sont explicitement **hors périmètre V1** :

- Application mobile native.
- Paiement en ligne, dons, adhésions payantes.
- Messagerie instantanée entre membres.
- Réseaux sociaux d'expression (blogs, likes, commentaires publics non modérés). Les commentaires éventuels, s'ils sont ajoutés, passent par la modération (décision ouverte §24).
- SSO / fédération d'identités (OIDC, SAML).
- Multilingue au-delà du français et de l'anglais.
- API publique pour tiers (des webhooks internes sont prévus ; une API publique extérieure est hors V1).
- Traduction automatique des contenus.
- Intelligence artificielle d'assistance à la modération.
- Application offline.

---

## 5. Décisions confirmées

Les décisions suivantes sont **confirmées** par le commanditaire (reprises du cahier des charges fonctionnel) :

| ID | Décision |
|---|---|
| D-01 | Stack : Node.js + Express + JavaScript moderne uniquement, **sans TypeScript** (JSDoc autorisé pour documenter les types). |
| D-02 | API REST versionnée sous `/api/v1`. |
| D-03 | PostgreSQL comme base de données, hébergé initialement chez Neon, fournisseur interchangeable. |
| D-04 | Cloudflare R2 pour les documents d'archives (PDF, rapports) ; Cloudinary pour les images, illustrations, vignettes. |
| D-05 | Fournisseur d'e-mails transactionnels accessible par API HTTPS, interchangeable. |
| D-06 | Moteur de recherche dédié derrière une interface d'adaptation, Meilisearch comme option envisagée. |
| D-07 | Consultation publique sans compte ; contributions réservées à un compte vérifié par e-mail ; aucune publication automatique. |
| D-08 | Équipe nationale principale + remplaçants habilités ; les remplaçants ne reçoivent pas automatiquement tous les droits nationaux ; chaque habilitation précise périmètre, catégories, niveau de sensibilité, période de validité et actions autorisées. |
| D-09 | Affectation des modérateurs : proposition automatique (compétences, catégorie, région, disponibilité, charge, conflits d'intérêts), confirmation/correction/refus par un administrateur ; toute modification manuelle est justifiée et journalisée ; sans candidat admissible, le dossier reste en attente et une alerte est déclenchée ; aucune permission n'est attribuée que le candidat ne possède pas. |
| D-10 | Règles d'approbation : archive ordinaire = une approbation ; archive officielle non sensible = contrôle renforcé de l'authenticité + approbation par une personne habilitée ; archive sensible = double validation par deux personnes distinctes et habilitées ; un contributeur n'approuve jamais sa propre contribution ; les approbations se rapportent à une version précise ; une modification importante invalide les approbations ; aucun dépassement de délai ne publie automatiquement. |
| D-11 | Rôles : visiteur, membre/contributeur, représentant de structure vérifiée, modérateur spécialisé, équipe nationale principale, remplaçant national habilité, administrateur, superadministrateur. Rôles distincts des permissions. Un titre ne donne pas accès à toutes les archives. |
| D-12 | Un administrateur technique ne bénéficie **pas** automatiquement d'un accès aux documents confidentiels. Les opérations du superadministrateur sont auditées. |
| D-13 | Quatre notions distinctes : sensibilité (`public`/`internal`/`restricted`/`confidential`), visibilité (`public`/`authenticated`/`organization`/`explicit_permissions`), statut éditorial (machine à états §13), statut officiel (distinct de la vérification de structure et de la sensibilité). Une archive confidentielle ne peut pas devenir publique par simple changement de statut éditorial. |
| D-14 | Taille maximale initiale d'un document : 25 Mo, formats autorisables configurables. Upload par URL présignée de durée limitée ; fichier privé pendant les vérifications. |
| D-15 | PostgreSQL reste la source de vérité ; le moteur de recherche est un index secondaire reconstruit ; synchronisation par outbox transactionnelle. |
| D-16 | Fuseau : `Africa/Lome` pour les dates métier affichées, UTC pour le stockage des instants techniques. Jours ouvrés et fériés configurables. |
| D-17 | Vérification d'une structure distincte de la vérification de son représentant et de l'authenticité de chaque archive. |
| D-18 | Un signalement n'entraîne pas automatiquement un retrait définitif ; workflow de traitement et décision traçables. |

---

## 6. Propositions en attente de validation

| ID | Proposition | Statut |
|---|---|---|
| P-01 | Délais de modération cibles (§17.4) : paramètres à valider. | À valider |
| P-02 | RPO cible 24 h, RTO cible 24 h ; 30 sauvegardes quotidiennes ; sauvegarde mensuelle 12 mois. | À valider |
| P-03 | Sessions côté serveur en cookie `httpOnly` + table `sessions` (plutôt que JWT persistant navigateur). | Recommandé |
| P-04 | Meilisearch comme moteur de recherche V1, derrière adaptateur. | Recommandé |
| P-05 | argon2id pour le hachage des mots de passe. | Recommandé |
| P-06 | Validation d'entrée avec `zod` (ou équivalent JS) + JSDoc. | Recommandé |
| P-07 | Limitation de débit : 10 tentatives de connexion / 15 min / compte et / IP ; fenêtres configurables. | À valider |
| P-08 | Durée de session : 7 jours glissants avec rafraîchissement ; expiration absolue 30 jours. | À valider |
| P-09 | Conservation des journaux d'audit : 5 ans. | À valider |
| P-10 | Commentaires sur les contenus publiés : hors V1 sauf décision contraire (voir §4). | À valider |
| P-11 | Nombre maximum de fichiers par archive : 20 ; quota de stockage par compte : 500 Mo. | À valider |
| P-12 | Durée de validité d'une vérification de structure : 24 mois. | À valider |

---

## 7. Architecture globale

### 7.1 Décision d'architecture

| Critère | Choix | Justification |
|---|---|---|
| Style | **Monolithe modulaire** | Équipe de taille réduite ; cohérence transactionnelle forte (modération, double approbation, outbox) ; coût d'exploitation faible ; les microservices ajouteraient de la complexité réseau sans besoin démontré. |
| Séparation | Routes/contrôleurs → services métier → autorisations → repositories SQL | Empêche les règles métier de fuir dans les routes et inversement. |
| Alternatives écartées | Microservices, serverless-only, ORM complet imposé | Complexité disproportionnée ; processus persistants nécessaires (workers) ; accès SQL explicite pour la maîtrise des index et des verrous. |

### 7.2 Vue d'ensemble

```mermaid
flowchart TB
    subgraph Client
        WEB[Frontend React - Cloudflare Pages]
    end

    subgraph API[Backend Node.js / Express - monolithe modulaire]
        RT[Routes /api/v1]
        CT[Contrôleurs]
        SV[Services métier]
        AU[Autorisations / permissions]
        VA[Validation des entrées]
        AU2[Authentification / sessions]
        FI[Traitement des fichiers]
        MD[Modération]
        NO[Notifications]
        RE[Recherche - adaptateur]
        JU[Journaux d'audit]
        WK[Workers / tâches planifiées]
    end

    WEB -->|HTTPS JSON + cookies httpOnly| RT
    RT --> CT --> VA --> SV
    SV --> AU
    SV --> AU2
    SV --> MD
    SV --> FI
    SV --> RE
    SV --> NO
    SV --> JU

    subgraph Donnees[Données]
        PG[(PostgreSQL - source de vérité)]
        R2[Cloudflare R2 - documents]
        CLO[Cloudinary - images]
        MS[Meilisearch - index secondaire]
        SMTP[API e-mail interchangeable]
    end

    SV --> PG
    FI --> R2
    FI --> CLO
    WK -->|outbox vers worker| MS
    WK -->|outbox vers worker| SMTP
    WK --> PG
```

### 7.3 Règles de dépendances

1. `routes` et `controllers` ne contiennent **aucune** requête SQL.
2. `services` dépendent de `repositories` et de `policies` (autorisation), jamais de `express` directement (hors types HTTP internes).
3. `repositories` sont les seuls modules à exécuter du SQL ; aucune construction de chaîne de requêtes dans les services.
4. Les fournisseurs externes (R2, Cloudinary, e-mail, Meilisearch) sont accessibles uniquement via des **ports/adaptateurs** (`storage.adapter.js`, `emailer.adapter.js`, `search.adapter.js`) ; le noyau métier ne importe jamais le SDK d'un fournisseur.
5. Les transitions de statut, les approbations et l'écriture outbox se font dans **une même transaction PostgreSQL**.
6. Aucun module ne « devine » les permissions : il interroge le module `authorization`.

### 7.4 Stack proposée (statut : recommandé)

| Couche | Choix | Statut |
|---|---|---|
| Runtime | Node.js LTS (version exacte à vérifier à l'implémentation) | Recommandé |
| Framework HTTP | Express | Confirmé (D-02) |
| Langage | JavaScript ESM, JSDoc pour les types | Confirmé (D-01) |
| Client PostgreSQL | `pg` (node-postgres) | Recommandé |
| Migrations | Fichiers SQL versionnés + exécuteur simple maison ou `node-pg-migrate` (à vérifier) | À valider |
| Validation | `zod` + middlewares de validation | Recommandé (P-06) |
| Hachage | `argon2` (argon2id) | Recommandé (P-05) |
| Sessions | Cookie `httpOnly`/`Secure`/`SameSite=Lax` + table `sessions` | Recommandé (P-03) |
| Rate limiting | Mécanisme en mémoire en dev ; stockage partagé (Redis ou table PostgreSQL) en prod | À valider |
| Journalisation | `pino` (ou équivalent JSON) | Recommandé |
| Tests | `node:test` ou `vitest` (à vérifier) + conteneur PostgreSQL de test | À valider |
| Lint/format | ESLint + Prettier, config équipe | Recommandé |

---

## 8. Diagrammes Mermaid

### 8.1 Diagramme de séquence — Connexion

```mermaid
sequenceDiagram
    participant C as Client
    participant API as API /api/v1
    participant DB as PostgreSQL
    participant EM as E-mail (adaptateur)

    C->>API: POST /auth/login email + password
    API->>API: Validation + rate limit
    API->>DB: SELECT user WHERE email
    alt Compte inconnu ou mot de passe invalide
        API-->>C: 401 AUTH_INVALID_CREDENTIALS message generique
        API->>API: Audit tentative echouee
    else Email non verifie
        API-->>C: 403 AUTH_EMAIL_NOT_VERIFIED
    else Succes
        API->>DB: INSERT session (transaction)
        API-->>C: 200 + Set-Cookie httpOnly + profil
        API->>DB: INSERT audit_log
    end
```

### 8.2 Diagramme de séquence — Soumission et double approbation

```mermaid
sequenceDiagram
    participant U as Contributeur
    participant API as API
    participant DB as PostgreSQL
    participant A as Moderateur A
    participant B as Moderateur B

    U->>API: POST /submissions archive sensible
    API->>API: Verifie compte verifie + permissions
    API->>DB: BEGIN INSERT archive_items + submissions + outbox COMMIT
    Note over API,DB: L administrateur confirme une affectation (D-09)
    A->>API: POST /submissions/id/decisions approve version V
    API->>DB: Verifie A different de contributeur, A habilite INSERT review_decisions approval_index=1
    B->>API: POST /submissions/id/decisions approve version V
    API->>DB: Verifie B different de A et du contributeur, B habilite approval_index=2
    API->>DB: statut in_review vers approved si required_approvals atteint
    Note over API,DB: Toute modification importante de version invalide les approbations
```

### 8.3 Diagramme de flux — Cycle de vie simplifié

```mermaid
flowchart LR
    D[draft] --> S[submitted]
    S --> IR[in_review]
    IR --> CR[corrections_requested]
    CR --> S
    IR --> AP[approved]
    IR --> REJ[rejected]
    AP --> PUB[published]
    PUB --> SUS[suspended]
    SUS --> PUB
    PUB --> ARC[archived]
    SUS --> ARC
    ARC --> PUB
```

> La machine à états complète, les transitions interdites et les contrôles serveur sont détaillés en §13.

---

## 9. Modules Backend

### 9.1 Arborescence proposée

```
src/
  app.js                 # assemblage Express
  server.js              # démarrage du processus
  config/                # lecture/validation des variables d'environnement
  db/                    # pool, transactions, exécuteur de migrations
    migrations/          # fichiers SQL versionnés
  http/
    routes/v1/           # définitions de routes par famille
    controllers/         # parse HTTP, appels services, format réponse
    middlewares/         # auth, rate limit, erreurs, requestId, validation
  modules/
    auth/                # service, repository, tokens
    users/
    profiles/
    organizations/       # annuaire, memberships
    verification/        # dossiers de vérification de structures
    archives/            # archive_items générique + traductions
    projects/
    documents/
    equipment/
    events/
    submissions/         # soumissions et décisions
    moderation/          # affectations, SLA, recommandations
    permissions/         # rôles, permissions, policies (autorisation)
    files/               # cycles d'upload R2 / Cloudinary
    search/              # adaptateur moteur, indexation
    notifications/       # e-mails, notifications internes
    audit/               # journal d'audit
    stats/
    admin/
    outbox/              # outbox_events + workers
    retention/           # politiques et jobs de conservation
  workers/               # processus/tâches planifiées
  adapters/              # storage, emailer, search (interfaces + implémentations)
  shared/                # erreurs métier, utilitaires dates, ids, pagination
```

### 9.2 Responsabilités et frontières

| Module | Responsabilités | Dépendances autorisées | Ne doit pas contenir |
|---|---|---|---|
| `auth` | inscription, vérification e-mail, connexion, sessions, réinitialisation, rate limit | users, audit, notifications, outbox | règles de modération |
| `users` / `profiles` | profils, préférences de langue | auth (identité), permissions | SQL hors repository |
| `organizations` | annuaire, memberships, géolocalisation | verification, permissions, locations | décisions de vérification |
| `verification` | dossiers de vérification, justificatifs, décisions | organizations, files, permissions | publication d'archives |
| `archives` | catalogue générique, traductions, visibilité/sensibilité | files, search (outbox), permissions | workflows de soumission |
| `projects`, `documents`, `equipment`, `events` | spécialisations par type de contenu | archives, files | droits d'accès propres (délégués) |
| `submissions` | machine à états des contributions, versions, décisions | moderation, archives, audit, notifications | SQL direct |
| `moderation` | recommandations d'affectation, affectations, disponibilités, SLA | permissions, audit, notifications | attribution d'une permission non détenue |
| `permissions` | rôles, permissions, policies contextuelles | users, organizations | décisions éditoriales |
| `files` | intentions d'upload, clés uniques, URL présignées, vérifications | adapters storage, audit | publication sans validation éditoriale |
| `search` | adaptateur moteur, mapping, réindexation | outbox, archives (lecture) | source de vérité |
| `notifications` | file des e-mails, préférences, suivi | outbox, emailer adapter | envoi direct synchrone depuis un contrôleur |
| `audit` | écriture des journaux d'audit | pg | stockage de secrets/mots de passe |
| `outbox` | table outbox + workers, réessais, idempotence | pg, adapters | logique métier |
| `retention` | politiques, jobs de purge/anonymisation | archives, files, audit | suppression sans politique |
| `stats` | agrégats admin/public | pg (vues de lecture) | écriture métier |

### 9.3 Gestion des erreurs métier

Toutes les erreurs métier sont des instances d'une erreur typée partagée (illustration JSDoc, pas une implémentation) :

```js
/**
 * @typedef {Object} AppErrorOptions
 * @property {string} code   // ex. "PERMISSION_DENIED"
 * @property {number} status // code HTTP
 * @property {string} message // message utilisateur sûr (FR/EN)
 * @property {Object=} details // détails de validation, jamais de secrets
 */
```

Nomenclature des codes : voir §14.11. Aucune trace interne, aucun secret et aucun message SQL ne doit atteindre le client.

---

## 10. Modèle relationnel PostgreSQL

### 10.1 Principes

- Identifiants : `UUID` (`gen_random_uuid()`) pour les entités métier ; `bigserial` uniquement pour `audit_logs`.
- Horodatage : colonnes `created_at` / `updated_at` en `timestamptz` (UTC).
- Bilinguisme : tables de traduction séparées ; **aucune contrainte exigeant les deux langues**. Langue par défaut `fr`. Un conteneur peut avoir 0, 1 ou 2 traductions ; la lecture applique une chaîne de repli (langue demandée → `fr` → premier enregistrement).
- Suppression : pas de `DELETE` physique sur les entités métier ; `deleted_at` (soft delete) ou archivage ; les suppressions définitives passent par `retention`.
- Intégrité : contraintes `CHECK` sur les listes de valeurs ; `FOREIGN KEY` avec stratégie `RESTRICT` par défaut ; aucun `ON DELETE CASCADE` sur les entités auditables.
- Migrations : fichiers SQL numérotés (`0001_init.sql`, …), appliqués dans l'ordre, journalisés dans `schema_migrations` ; jamais de modification d'un fichier déjà appliqué (correction = nouvelle migration).

### 10.2 Ajustements par rapport à la liste initiale d'entités

Conformément à l'instruction « ne pas créer des tables uniquement pour atteindre une liste » :

| Entité d'origine | Traitement | Justification |
|---|---|---|
| `notification_outbox` **et** `outbox_events` | **Fusionnées** en une table `outbox_events` avec `event_type` (`email.*`, `search.*`, `notification.*`) | Même mécanisme de persistance, de réessais et d'idempotence ; deux tables dupliqueraient les workers |
| — | **Ajout** de `sessions` | Requis par la décision recommandée P-03 (sessions côté serveur) |
| — | **Ajout** de `auth_tokens` | Jetons de vérification e-mail et de réinitialisation, usage unique, expirables, distincts des sessions |
| — | **Ajout** de `schema_migrations` | Journal des migrations appliquées |
| — | **Ajout** de `holidays` | Jours fériés configurables (D-16) pour les SLA en jours ouvrés |
| `verification_evidence` | Conservée | Pièces privées d'un dossier de vérification, responsabilité distincte |
| `publication_authorizations` | Conservée | Droit de diffusion distinct de la sensibilité et du statut éditorial (§16) |
| `official_source_records` | Conservée | Traçabilité des sources officielles invoquées pour le statut officiel |
| `content_versions` | Conservée | Nécessaire aux approbations par version (D-10) |
| `assignment_recommendations` | Conservée | Historique des propositions automatiques, distinct de l'affectation effective |

Toutes les autres entités de la liste (`users`, `profiles`, `roles`, `permissions`, `user_roles`, `role_permissions`, `organizations`, `organization_translations`, `organization_memberships`, `organization_verification_cases`, `locations`, `regions`, `archive_items`, `archive_item_translations`, `projects`, `documents`, `equipment_models`, `equipment_units`, `events`, `project_contributors`, `files`, `archive_item_files`, `submissions`, `review_assignments`, `review_decisions`, `submission_state_history`, `moderator_assignments`, `moderator_availability`, `moderation_sla_policies`, `content_reports`, `reexamination_requests`, `audit_logs`, `notifications`, `retention_policies`, `retention_jobs`) sont conservées, avec responsabilités précisées au dictionnaire (§11).

### 10.3 Modèle logique — diagrammes ER

#### 10.3.1 Identité, organisations et permissions

```mermaid
erDiagram
    users ||--o| profiles : "a un profil"
    users ||--o{ user_roles : "porte"
    roles ||--o{ user_roles : "attribue via"
    roles ||--o{ role_permissions : "contient"
    permissions ||--o{ role_permissions : "lie a"
    users ||--o{ sessions : "sessions actives"
    users ||--o{ auth_tokens : "jetons"
    users ||--o{ organization_memberships : "appartient"
    organizations ||--o{ organization_memberships : "membres"
    organizations ||--o{ organization_translations : "traductions"
    organizations ||--o| locations : "situee a"
    regions ||--o{ locations : "contient"
    organizations ||--o{ organization_verification_cases : "dossiers verification"
    organization_verification_cases ||--o{ verification_evidence : "justificatifs"
    users ||--o{ moderator_assignments : "habilitations"
    users ||--o{ moderator_availability : "disponibilites"
```

#### 10.3.2 Catalogue, soumissions et modération

```mermaid
erDiagram
    archive_items ||--o{ archive_item_translations : "traductions"
    archive_items ||--o{ archive_item_files : "fichiers"
    files ||--o{ archive_item_files : "attache a"
    archive_items ||--|| projects : "si type project"
    archive_items ||--o| documents : "si type document"
    archive_items ||--o{ equipment_models : "si type equipment"
    archive_items ||--o{ events : "si type event"
    equipment_models ||--o{ equipment_units : "unites physiques"
    projects ||--o{ project_contributors : "contributeurs"
    users ||--o{ project_contributors : "contribue a"
    submissions ||--o{ content_versions : "versions"
    archive_items ||--o{ submissions : "soumissions liees"
    submissions ||--o{ review_assignments : "affectations"
    users ||--o{ review_assignments : "recoit"
    submissions ||--o{ review_decisions : "decisions"
    users ||--o{ review_decisions : "emet"
    submissions ||--o{ submission_state_history : "historique"
    submissions ||--o{ assignment_recommendations : "propositions"
    archive_items ||--o{ content_reports : "signalements"
    archive_items ||--o{ reexamination_requests : "reexamens"
    archive_items ||--o{ publication_authorizations : "droits diffusion"
    archive_items ||--o{ official_source_records : "sources officielles"
```

#### 10.3.3 Infrastructure : audit, outbox, retention

```mermaid
erDiagram
    audit_logs }o--|| users : "acteur nullable"
    notifications }o--|| users : "destinataire"
    retention_policies ||--o{ retention_jobs : "planifie"
```

### 10.4 Schémas et conventions SQL

- Schéma unique `public` en V1 (simplification ; séparation par schémas possible en V2).
- `CHECK (col IN (...))` pour les statuts éditoriaux (évolutions probables) ; `CREATE TYPE` pour les codes de langue (`lang_code` : `fr`/`en`).
- Toutes les tables ont `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `created_at timestamptz NOT NULL DEFAULT now()` et `updated_at timestamptz NOT NULL DEFAULT now()` (trigger ou service), sauf mention contraire (`audit_logs` en `bigserial`, tables de jointure composites).

---

## 11. Dictionnaire des données

> Pour chaque table : finalité, colonnes (type, contraintes), index, intégrité, suppression, conservation, champs sensibles. Types PostgreSQL. Les colonnes `created_at`/`updated_at` sont omises dans les tableaux quand présentes par convention (§10.4).

### 11.1 `schema_migrations`

| Colonne | Type | Contraintes |
|---|---|---|
| version | varchar(32) | PRIMARY KEY |
| applied_at | timestamptz | NOT NULL |
| checksum | varchar(64) | NOT NULL (SHA-256 du fichier) |

Journal d'application des migrations ; jamais purgé.

### 11.2 `users`

Finalité : identité d'authentification. Aucune donnée de profil publique ici.

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| email | varchar(320) | NOT NULL, UNIQUE sur `lower(email)` |
| password_hash | varchar(255) | NOT NULL (argon2id) |
| email_verified_at | timestamptz | NULL |
| status | varchar(32) | NOT NULL, DEFAULT `pending_verification`, CHECK IN (`active`,`pending_verification`,`suspended`,`deleted`) |
| preferred_lang | varchar(2) | NOT NULL, DEFAULT `fr`, CHECK IN (`fr`,`en`) |
| last_login_at | timestamptz | NULL |
| deleted_at | timestamptz | NULL |

Index : unique `lower(email)` ; `(status)` ; `(created_at)`.
Suppression : soft delete ; anonymisation différée selon politique (§11.46). Jamais de suppression si l'utilisateur a émis des décisions de modération (RESTRICT).
Sensible : `email`, `password_hash`.

### 11.3 `profiles`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | NOT NULL, UNIQUE, FK→users RESTRICT |
| display_name | varchar(120) | NULL |
| bio | text | NULL |
| avatar_url | varchar(1024) | NULL (Cloudinary) |
| locale | varchar(2) | CHECK IN (`fr`,`en`) |
| public_profile | boolean | DEFAULT false |

Index : unique `(user_id)`.

### 11.4 `roles`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| code | varchar(64) | NOT NULL, UNIQUE, CHECK IN (`member`,`org_representative`,`moderator_specialized`,`national_team`,`national_replacement`,`admin`,`superadmin`) |
| is_system | boolean | DEFAULT true (non supprimables) |

Le rôle `visitor` n'est pas stocké : c'est l'absence d'authentification.

### 11.5 `permissions`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| code | varchar(96) | NOT NULL, UNIQUE — format `ressource.action` (ex. `archive.create`, `submission.approve`, `org.verify`, `user.suspend`, `system.audit.read`) |
| description | varchar(255) | NOT NULL |

### 11.6 `user_roles`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK→users RESTRICT, NOT NULL |
| role_id | uuid | FK→roles RESTRICT, NOT NULL |
| scope_type | varchar(32) | NULL, CHECK IN (`global`,`organization`,`region`,`category`) — NULL = global |
| scope_id | uuid | NULL (organisation ou région concernée) |
| valid_from | timestamptz | NOT NULL, DEFAULT now() |
| valid_to | timestamptz | NULL |
| granted_by | uuid | FK→users |
| reason | text | NOT NULL si attribution manuelle |

UNIQUE `(user_id, role_id, scope_type, scope_id)`. Index : `(user_id, valid_to)` ; `(role_id)`.
Intégrité : `valid_to > valid_from` ; un rôle scoped doit renseigner `scope_id`.
C'est ici que vivent les **habilitations temporelles** ; les habilitations de modération détaillées (périmètre, catégories, sensibilité) sont dans `moderator_assignments` (§11.33).

### 11.7 `role_permissions`

| Colonne | Type | Contraintes |
|---|---|---|
| role_id | uuid | FK→roles RESTRICT, NOT NULL |
| permission_id | uuid | FK→permissions RESTRICT, NOT NULL |
| conditions | jsonb | NULL — restrictions contextuelles minimales (ex. `{"sensitivity_max":"internal"}`) |

PK composite `(role_id, permission_id)`.

### 11.8 `sessions`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK→users RESTRICT, NOT NULL |
| token_hash | varchar(64) | NOT NULL, UNIQUE (SHA-256 du jeton ; le jeton clair n'est jamais stocké) |
| ip | inet | NULL |
| user_agent | varchar(512) | NULL |
| created_at | timestamptz | NOT NULL |
| last_seen_at | timestamptz | NOT NULL |
| expires_at | timestamptz | NOT NULL |
| revoked_at | timestamptz | NULL |
| revoked_reason | varchar(64) | NULL, CHECK IN (`logout`,`password_change`,`admin`,`suspension`,`expiry`) |

Index : `(user_id)` ; `(expires_at)`.
Le cookie contient un jeton aléatoire ; seul le hash est stocké. Purge des expirées par job ; conservation des révoquées 90 jours pour investigation (à valider).

### 11.9 `auth_tokens`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK→users RESTRICT, NOT NULL |
| purpose | varchar(32) | NOT NULL, CHECK IN (`email_verification`,`password_reset`) |
| token_hash | varchar(64) | NOT NULL, UNIQUE |
| expires_at | timestamptz | NOT NULL |
| consumed_at | timestamptz | NULL |
| requested_ip | inet | NULL |

Usage unique : validation exige `consumed_at IS NULL` et `expires_at > now()`, puis pose `consumed_at` dans la même transaction. Durées proposées : vérification e-mail 48 h ; réinitialisation 1 h. Ne jamais journaliser le jeton clair.

### 11.10 `regions`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| code | varchar(32) | NOT NULL, UNIQUE (régions officielles du Togo) |
| name_fr | varchar(120) | NOT NULL |
| name_en | varchar(120) | NULL |
| latitude | numeric(9,6) | NULL |
| longitude | numeric(9,6) | NULL |

### 11.11 `locations`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| region_id | uuid | FK→regions RESTRICT, NOT NULL |
| address_line | varchar(255) | NULL |
| city | varchar(120) | NULL |
| postal_code | varchar(16) | NULL |
| latitude | numeric(9,6) | NULL, CHECK latitude BETWEEN -90 AND 90 |
| longitude | numeric(9,6) | NULL, CHECK longitude BETWEEN -180 AND 180 |

Index : btree `(latitude, longitude)` en V1 (extension `earthdistance` à évaluer à l'implémentation).

### 11.12 `organizations`

Finalité : FabLab, établissement, structure de formation, organisation technologique ou scientifique.

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| slug | varchar(160) | NOT NULL, UNIQUE |
| org_type | varchar(32) | NOT NULL, CHECK IN (`fablab`,`school`,`training`,`ngo`,`company`,`public_institution`,`other`) |
| location_id | uuid | FK→locations RESTRICT |
| website | varchar(1024) | NULL |
| email_public | varchar(320) | NULL |
| phone_public | varchar(32) | NULL |
| logo_url | varchar(1024) | NULL (Cloudinary) |
| verification_status | varchar(32) | NOT NULL, DEFAULT `draft` — machine à états §13.4 |
| verification_expires_at | timestamptz | NULL |
| is_published | boolean | DEFAULT false |
| deleted_at | timestamptz | NULL |

Index : unique `(slug)` ; `(verification_status)` ; `(is_published)` ; `(org_type)`.
`verification_status` reflète le **dossier de structure** ; il ne détermine pas à lui seul la visibilité des archives de la structure.

### 11.13 `organization_translations`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| organization_id | uuid | FK→organizations RESTRICT, NOT NULL |
| lang | varchar(2) | NOT NULL, CHECK IN (`fr`,`en`) |
| name | varchar(200) | NOT NULL |
| description | text | NULL |

UNIQUE `(organization_id, lang)`.

### 11.14 `organization_memberships`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| organization_id | uuid | FK→organizations RESTRICT, NOT NULL |
| user_id | uuid | FK→users RESTRICT, NOT NULL |
| member_role | varchar(32) | NOT NULL, CHECK IN (`owner`,`staff`,`contributor`) |
| is_representative | boolean | DEFAULT false |
| status | varchar(32) | NOT NULL, DEFAULT `pending`, CHECK IN (`pending`,`active`,`revoked`) |
| invited_by | uuid | FK→users NULL |
| joined_at | timestamptz | NULL |
| left_at | timestamptz | NULL |

UNIQUE `(organization_id, user_id)` ; index `(user_id, status)`.
Intégrité : `is_representative = true` n'est pleinement actif que si l'organisation est `verified` (contrôle applicatif §18).

### 11.15 `organization_verification_cases`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| organization_id | uuid | FK→organizations RESTRICT, NOT NULL |
| submitted_by | uuid | FK→users, NOT NULL |
| status | varchar(32) | NOT NULL, DEFAULT `draft`, CHECK IN (`draft`,`under_review`,`needs_more_info`,`verified`,`rejected`,`suspended`,`expired`) |
| assigned_to | uuid | FK→users NULL |
| decided_by | uuid | FK→users NULL |
| decision_reason | text | NULL |
| submitted_at | timestamptz | NULL |
| decided_at | timestamptz | NULL |
| expires_at | timestamptz | NULL |

Index : `(organization_id, status)` ; `(status, assigned_to)`.
Règle : un seul dossier `under_review` actif par organisation (index unique partiel). Historique des dossiers conservé.

### 11.16 `verification_evidence`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| case_id | uuid | FK→organization_verification_cases RESTRICT, NOT NULL |
| file_id | uuid | FK→files RESTRICT, NOT NULL |
| evidence_type | varchar(32) | NOT NULL, CHECK IN (`statute`,`registration`,`letter`,`website_proof`,`photo`,`other`) |
| note | text | NULL |
| added_by | uuid | FK→users, NOT NULL |

**Toujours privé** (`access_class='confidential'`) : jamais indexé en recherche publique, jamais servi sans autorisation sur le dossier (§16.4).

### 11.17 `archive_items`

Finalité : catalogue générique d'éléments d'archive. Source unique de visibilité/sensibilité pour tout contenu du catalogue.

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| item_type | varchar(32) | NOT NULL, CHECK IN (`project`,`document`,`equipment`,`event`,`resource`) |
| organization_id | uuid | FK→organizations RESTRICT, NULL |
| location_id | uuid | FK→locations, NULL |
| created_by | uuid | FK→users RESTRICT |
| sensitivity | varchar(32) | NOT NULL, DEFAULT `public`, CHECK IN (`public`,`internal`,`restricted`,`confidential`) |
| visibility | varchar(32) | NOT NULL, DEFAULT `public`, CHECK IN (`public`,`authenticated`,`organization`,`explicit_permissions`) |
| editorial_status | varchar(32) | NOT NULL, DEFAULT `draft`, CHECK IN (`draft`,`submitted`,`in_review`,`corrections_requested`,`approved`,`published`,`suspended`,`archived`,`rejected`) |
| official_status | varchar(32) | NOT NULL, DEFAULT `none`, CHECK IN (`none`,`claimed`,`validated`,`contested`) |
| publication_date | timestamptz | NULL (renseigné à la transition vers `published`) |
| current_version_id | uuid | NULL, FK→content_versions |
| retention_policy_id | uuid | FK→retention_policies, NULL |
| deleted_at | timestamptz | NULL |

Index : `(editorial_status)` ; `(sensitivity)` ; `(organization_id)` ; `(item_type, editorial_status)` ; `(publication_date DESC)` ; `(deleted_at)`.
Intégrité majeure (D-13) :
- `visibility = 'public'` impose `sensitivity = 'public'` (CHECK) ;
- `editorial_status = 'published'` impose `publication_date IS NOT NULL` ;
- une archive `confidential` ne peut donc jamais être `visibility='public'`.

### 11.18 `archive_item_translations`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| archive_item_id | uuid | FK→archive_items RESTRICT, NOT NULL |
| lang | varchar(2) | NOT NULL, CHECK IN (`fr`,`en`) |
| title | varchar(300) | NOT NULL |
| summary | text | NULL |
| body | text | NULL |
| tags | text[] | NULL |

UNIQUE `(archive_item_id, lang)`. Traduction facultative dans l'une ou l'autre langue (§10.1).

### 11.19 `projects`

| Colonne | Type | Contraintes |
|---|---|---|
| archive_item_id | uuid | PK, FK→archive_items RESTRICT (`item_type='project'`, 1:1) |
| started_on | date | NULL |
| ended_on | date | NULL |
| budget | numeric(14,2) | NULL |
| currency | varchar(3) | NULL (ISO 4217) |
| status | varchar(32) | NULL, CHECK IN (`planned`,`ongoing`,`completed`,`abandoned`) |

CHECK `ended_on >= started_on` si les deux sont renseignés.

### 11.20 `project_contributors`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| project_id | uuid | FK→projects RESTRICT, NOT NULL |
| user_id | uuid | FK→users RESTRICT, NULL (contributeur sans compte) |
| external_name | varchar(160) | NULL |
| role_label | varchar(120) | NULL |
| is_primary | boolean | DEFAULT false |

CHECK `(user_id IS NOT NULL) OR (external_name IS NOT NULL)`. UNIQUE `(project_id, user_id)` quand `user_id` non nul.

### 11.21 `documents`

| Colonne | Type | Contraintes |
|---|---|---|
| archive_item_id | uuid | PK, FK→archive_items (`item_type='document'`) |
| doc_type | varchar(32) | NULL, CHECK IN (`report`,`manual`,`article`,`policy`,`other`) |
| pages | int | NULL, CHECK pages > 0 |
| language_primary | varchar(2) | CHECK IN (`fr`,`en`) |

### 11.22 `equipment_models`

| Colonne | Type | Contraintes |
|---|---|---|
| archive_item_id | uuid | PK, FK→archive_items (`item_type='equipment'`) |
| manufacturer | varchar(160) | NULL |
| model_name | varchar(160) | NOT NULL |
| category | varchar(64) | NOT NULL (ex. `3d_printer`, `cnc`, `laser`, `electronics`) |
| technical_specs | jsonb | NULL |

Index : `(category)`.

### 11.23 `equipment_units`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| model_id | uuid | FK→equipment_models RESTRICT, NOT NULL |
| organization_id | uuid | FK→organizations RESTRICT, NOT NULL |
| inventory_code | varchar(64) | NULL |
| condition_status | varchar(32) | NOT NULL, DEFAULT `unknown`, CHECK IN (`new`,`good`,`needs_maintenance`,`broken`,`retired`) |
| acquired_on | date | NULL |
| is_publicly_listed | boolean | DEFAULT false |

UNIQUE partielle `(organization_id, inventory_code)` quand `inventory_code` non nul.
`is_publicly_listed = true` exige que le modèle soit publié et public (contrôle applicatif au listing).

### 11.24 `events`

| Colonne | Type | Contraintes |
|---|---|---|
| archive_item_id | uuid | PK, FK→archive_items (`item_type='event'`) |
| starts_at | timestamptz | NOT NULL |
| ends_at | timestamptz | NULL |
| event_format | varchar(16) | NULL, CHECK IN (`onsite`,`online`,`hybrid`) |
| registration_url | varchar(1024) | NULL |
| capacity | int | NULL |

CHECK `ends_at >= starts_at`.

### 11.25 `files`

Finalité : métadonnées d'un objet de stockage (document R2 ou image Cloudinary). Ne stocke jamais le binaire.

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| storage_provider | varchar(16) | NOT NULL, CHECK IN (`r2`,`cloudinary`) |
| storage_key | varchar(512) | NOT NULL, UNIQUE |
| purpose | varchar(32) | NOT NULL, CHECK IN (`archive_document`,`archive_image`,`verification_evidence`,`avatar`,`organization_logo`) |
| original_filename | varchar(255) | NOT NULL |
| mime_type | varchar(128) | NOT NULL |
| byte_size | bigint | NOT NULL, CHECK byte_size > 0 |
| sha256 | varchar(64) | NOT NULL |
| scan_status | varchar(32) | NOT NULL, DEFAULT `pending`, CHECK IN (`pending`,`clean`,`infected`,`unavailable`) |
| access_class | varchar(32) | NOT NULL, DEFAULT `private`, CHECK IN (`public`,`private`,`restricted`,`confidential`) |
| uploaded_by | uuid | FK→users RESTRICT |
| verified_at | timestamptz | NULL |
| deleted_at | timestamptz | NULL |

Index : unique `(storage_key)` ; `(sha256)` ; `(purpose, access_class)` ; `(scan_status)`.
Conservation : alignée sur l'élément rattaché ; purge via `retention_jobs`.

### 11.26 `archive_item_files`

| Colonne | Type | Contraintes |
|---|---|---|
| archive_item_id | uuid | FK→archive_items RESTRICT, NOT NULL |
| file_id | uuid | FK→files RESTRICT, NOT NULL |
| role | varchar(32) | NOT NULL, DEFAULT `attachment`, CHECK IN (`main`,`attachment`,`thumbnail`) |
| added_by | uuid | FK→users, NOT NULL |
| added_at | timestamptz | NOT NULL |

PK composite `(archive_item_id, file_id)`.

### 11.27 `submissions`

Finalité : enveloppe de travail d'une contribution soumise à modération, liée à un `archive_items` (création ou modification proposée).

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| archive_item_id | uuid | FK→archive_items RESTRICT, NOT NULL |
| submitter_id | uuid | FK→users RESTRICT, NOT NULL |
| submission_kind | varchar(32) | NOT NULL, CHECK IN (`new`,`update`,`correction`,`verification_related`) |
| editorial_status | varchar(32) | NOT NULL, DEFAULT `submitted` — aligné sur `archive_items.editorial_status` par le service |
| approval_mode | varchar(32) | NOT NULL, CHECK IN (`single`,`reinforced`,`dual`) — figé à la soumission |
| required_approvals | smallint | NOT NULL, CHECK required_approvals BETWEEN 1 AND 2 |
| current_version_id | uuid | FK→content_versions, NOT NULL |
| assigned_moderator_id | uuid | FK→users, NULL |
| sla_due_at | timestamptz | NULL |
| sla_suspended_at | timestamptz | NULL |
| sla_elapsed_ms | bigint | NOT NULL, DEFAULT 0 |
| submitted_at | timestamptz | NOT NULL, DEFAULT now() |
| closed_at | timestamptz | NULL |

Index : `(editorial_status, sla_due_at)` ; `(assigned_moderator_id)` ; `(submitter_id)` ; `(archive_item_id)` ; unique partiel `(archive_item_id)` WHERE `editorial_status IN ('submitted','in_review','corrections_requested')` (une seule soumission active par archive).
Intégrité : `required_approvals = 2` ⟺ `approval_mode = 'dual'` ; le `submitter_id` ne peut jamais être approbateur (§11.29).

### 11.28 `content_versions`

Finalité : instantané versionné du contenu éditorial ; support des approbations par version (D-10).

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| archive_item_id | uuid | FK→archive_items RESTRICT, NOT NULL |
| version_number | int | NOT NULL, CHECK version_number > 0 |
| payload | jsonb | NOT NULL (traductions, métadonnées spécialisées, références de fichiers proposés) |
| is_major_change | boolean | DEFAULT false |
| created_by | uuid | FK→users, NOT NULL |

UNIQUE `(archive_item_id, version_number)`.
Règle D-10 : toute version avec `is_major_change = true` rend caduques les approbations des versions antérieures (`invalidated_at` sur `review_decisions`).

### 11.29 `review_decisions`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| submission_id | uuid | FK→submissions RESTRICT, NOT NULL |
| content_version_id | uuid | FK→content_versions RESTRICT, NOT NULL |
| moderator_id | uuid | FK→users RESTRICT, NOT NULL |
| decision | varchar(32) | NOT NULL, CHECK IN (`approve`,`request_changes`,`reject`) |
| approval_index | smallint | NULL, CHECK approval_index IN (1,2) |
| comment | text | NULL |
| invalidated_at | timestamptz | NULL |
| created_at | timestamptz | NOT NULL |

- UNIQUE `(submission_id, content_version_id, moderator_id)`.
- UNIQUE partiel `(submission_id, content_version_id, approval_index)` WHERE `invalidated_at IS NULL AND decision='approve'` — garantit deux approbateurs **distincts** pour les index 1 et 2.
- Contrôle applicatif obligatoire : `moderator_id <> submissions.submitter_id` (jamais d'approbation de sa propre contribution, D-10).

### 11.30 `submission_state_history`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| submission_id | uuid | FK→submissions RESTRICT, NOT NULL |
| from_status | varchar(32) | NULL |
| to_status | varchar(32) | NOT NULL |
| actor_id | uuid | FK→users, NULL (NULL = système) |
| reason | text | NULL |
| sla_action | varchar(32) | NULL, CHECK IN (`started`,`suspended`,`resumed`,`deadline_alert_75`,`deadline_alert_due`,`replacement_proposed`) |
| created_at | timestamptz | NOT NULL |

Index : `(submission_id, created_at)`. Historique immuable : aucun UPDATE, aucun DELETE.

### 11.31 `review_assignments`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| submission_id | uuid | FK→submissions RESTRICT, NOT NULL |
| moderator_id | uuid | FK→users, NOT NULL |
| assigned_by | uuid | FK→users, NOT NULL (un admin confirme ; le système ne crée que des recommandations) |
| assignment_kind | varchar(16) | NOT NULL, CHECK IN (`manual`,`replacement`) |
| justification | text | NOT NULL si `assignment_kind='manual'` |
| status | varchar(16) | NOT NULL, DEFAULT `active`, CHECK IN (`active`,`completed`,`released`) |
| assigned_at | timestamptz | NOT NULL |
| released_at | timestamptz | NULL |

Index : `(submission_id, status)` ; `(moderator_id, status)`.
Intégrité : au plus une affectation `active` par `(submission_id, moderator_id)` ; en mode `dual`, jusqu'à deux affectations actives distinctes (approbateurs A et B).

### 11.32 `assignment_recommendations`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| submission_id | uuid | FK→submissions RESTRICT, NOT NULL |
| candidate_user_id | uuid | FK→users, NOT NULL |
| score | numeric(6,3) | NOT NULL |
| factors | jsonb | NOT NULL (compétences, catégorie, région, disponibilité, charge, conflits) |
| rank | smallint | NOT NULL |
| status | varchar(16) | NOT NULL, DEFAULT `proposed`, CHECK IN (`proposed`,`accepted`,`rejected`,`superseded`) |
| decided_by | uuid | FK→users, NULL |
| decided_at | timestamptz | NULL |

Index : `(submission_id, rank)`.
Règle D-09 : le score n'est qu'une **proposition** ; à la confirmation, le serveur revérifie que le candidat possède bien toutes les permissions requises.

### 11.33 `moderator_assignments`

Finalité : habilitations pérennes (non liées à un dossier) : périmètre d'un modérateur spécialisé ou remplaçant national.

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK→users RESTRICT, NOT NULL |
| assignment_type | varchar(32) | NOT NULL, CHECK IN (`specialized`,`national_main`,`national_replacement`) |
| scope | jsonb | NOT NULL — ex. `{"regions":["..."],"categories":["..."],"sensitivity_max":"restricted","actions":["review","decide"],"valid_from":"...","valid_to":"..."}` |
| granted_by | uuid | FK→users, NOT NULL |
| reason | text | NOT NULL |
| valid_from | timestamptz | NOT NULL |
| valid_to | timestamptz | NULL |
| revoked_at | timestamptz | NULL |
| revoked_reason | text | NULL |

Index : `(user_id, revoked_at)` ; `(assignment_type)`.
Règle D-08 : un `national_replacement` ne reçoit que le périmètre explicitement accordé dans `scope`, jamais l'intégralité des droits nationaux.

### 11.34 `moderator_availability`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK→users RESTRICT, NOT NULL |
| starts_at | timestamptz | NOT NULL |
| ends_at | timestamptz | NOT NULL |
| kind | varchar(16) | NOT NULL, CHECK IN (`available`,`absence_declared`,`absence_unplanned`,`long_leave`) |
| reason | text | NULL |

CHECK `ends_at > starts_at`. Index : `(user_id, starts_at, ends_at)`.
Absences déclarées, imprévues, longues et retours (`available`) utilisent cette table (§17.3).

### 11.35 `moderation_sla_policies`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| scope_key | varchar(64) | NOT NULL, UNIQUE — ex. `ordinary`, `structure_or_equipment`, `official_non_sensitive`, `dual_approval`, `corrected_resubmission` |
| take_in_charge_business_days | int | NOT NULL, CHECK > 0 |
| decision_business_days | int | NOT NULL, CHECK > 0 |
| alert_75_percent | boolean | NOT NULL, DEFAULT true |
| is_active | boolean | DEFAULT true |
| valid_from | timestamptz | NOT NULL |
| valid_to | timestamptz | NULL |

Valeurs proposées (P-01, **à valider**) : §17.4.

### 11.36 `holidays`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| holiday_date | date | NOT NULL, UNIQUE |
| name | varchar(120) | NOT NULL |
| scope | varchar(32) | NOT NULL, DEFAULT `national` |

Sert au calcul des jours ouvrés (D-16).

### 11.37 `official_source_records`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| archive_item_id | uuid | FK→archive_items RESTRICT, NOT NULL |
| source_name | varchar(200) | NOT NULL |
| source_url | varchar(1024) | NULL |
| reference | varchar(200) | NULL (référence officielle, n° d'agrément…) |
| captured_at | timestamptz | NOT NULL |
| recorded_by | uuid | FK→users, NOT NULL |
| note | text | NULL |

Justifie le passage de `official_status` à `validated` (contrôle renforcé d'authenticité, D-10).

### 11.38 `publication_authorizations`

Finalité : droits de diffusion distincts de la sensibilité et du statut éditorial (§16).

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| archive_item_id | uuid | FK→archive_items RESTRICT, NOT NULL |
| license_code | varchar(64) | NULL (ex. `CC-BY-4.0`, `proprietary`) |
| attribution_text | varchar(500) | NULL |
| reuse_allowed | boolean | NOT NULL, DEFAULT false |
| authorized_by | uuid | FK→users, NOT NULL |
| authorization_proof_file_id | uuid | FK→files, NULL (preuve privée) |
| valid_from | timestamptz | NULL |
| valid_to | timestamptz | NULL |
| note | text | NULL |

Publication possible seulement si les droits de diffusion le permettent (§16.1).

### 11.39 `content_reports`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| archive_item_id | uuid | FK→archive_items RESTRICT, NOT NULL |
| reporter_id | uuid | FK→users, NULL (signalement anonyme : à valider §24 ; défaut : compte requis, donc NON NULL en V1) |
| reason_code | varchar(32) | NOT NULL, CHECK IN (`inaccuracy`,`copyright`,`privacy`,`safety`,`official_misuse`,`other`) |
| risk_level | varchar(16) | NOT NULL, DEFAULT `medium`, CHECK IN (`low`,`medium`,`high`,`critical`) |
| description | text | NULL |
| status | varchar(16) | NOT NULL, DEFAULT `open`, CHECK IN (`open`,`triaged`,`actioned`,`dismissed`) |
| handled_by | uuid | FK→users, NULL |
| resolution_note | text | NULL |
| resolved_at | timestamptz | NULL |

Index : `(status, risk_level)` ; `(archive_item_id)`.
D-18 : le signalement n'entraîne aucune modification automatique du statut éditorial.

### 11.40 `reexamination_requests`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| archive_item_id | uuid | FK→archive_items RESTRICT, NOT NULL |
| requested_by | uuid | FK→users, NOT NULL |
| grounds | text | NOT NULL |
| status | varchar(16) | NOT NULL, DEFAULT `open`, CHECK IN (`open`,`accepted`,`refused`) |
| decided_by | uuid | FK→users, NULL |
| decision_note | text | NULL |
| decided_at | timestamptz | NULL |

### 11.41 `audit_logs`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigserial | PK |
| actor_id | uuid | NULL, FK→users (RESTRICT) — NULL = action système |
| action | varchar(96) | NOT NULL (ex. `submission.decision.approve`, `auth.login.failed`, `superadmin.role.grant`) |
| entity_type | varchar(64) | NOT NULL |
| entity_id | uuid | NULL |
| result | varchar(16) | NOT NULL, CHECK IN (`success`,`failure`,`denied`) |
| request_id | varchar(64) | NOT NULL |
| ip | inet | NULL |
| details | jsonb | NULL — jamais de mot de passe, jeton, secret ou contenu confidentiel complet |
| created_at | timestamptz | NOT NULL, DEFAULT now() |

Index : `(entity_type, entity_id)` ; `(actor_id, created_at)` ; `(created_at)` ; `(action)`.
Immuabilité : aucun UPDATE ni DELETE applicatif ; purge uniquement par politique (P-09 : 5 ans, à valider).

### 11.42 `notifications`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK→users RESTRICT, NOT NULL |
| type | varchar(64) | NOT NULL (ex. `submission.assigned`, `submission.decided`, `corrections.requested`) |
| payload | jsonb | NOT NULL (identifiants, pas de contenu confidentiel) |
| read_at | timestamptz | NULL |

Index : `(user_id, read_at, created_at DESC)`.

### 11.43 `outbox_events`

Finalité : file transactionnelle fiable pour e-mails, notifications et synchronisation de la recherche (fusion §10.2).

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| event_type | varchar(64) | NOT NULL — préfixes : `email.`, `notification.`, `search.` |
| payload | jsonb | NOT NULL |
| status | varchar(16) | NOT NULL, DEFAULT `pending`, CHECK IN (`pending`,`processing`,`processed`,`failed`,`dead`) |
| attempts | int | NOT NULL, DEFAULT 0 |
| next_attempt_at | timestamptz | NOT NULL, DEFAULT now() |
| locked_by | varchar(64) | NULL |
| locked_at | timestamptz | NULL |
| processed_at | timestamptz | NULL |
| last_error | text | NULL (message tronqué, sans secret) |
| dedupe_key | varchar(200) | NULL, UNIQUE |

Index : `(status, next_attempt_at)` ; `(event_type)`.
Écrit **dans la même transaction** que le changement d'état métier. Idempotence : `dedupe_key` ; un `search.upsert` rejoué est sans effet ; un e-mail rejoué porte un identifiant d'événement dans le gabarit.

### 11.44 `retention_policies`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| entity_type | varchar(64) | NOT NULL, UNIQUE (ex. `archive_item`, `audit_log`, `file`, `user`) |
| retention_years | int | NULL |
| retention_days | int | NULL |
| action_on_expiry | varchar(32) | NOT NULL, CHECK IN (`delete`,`anonymize`,`archive`) |
| legal_basis | varchar(200) | NULL (à documenter avec le responsable du traitement) |
| is_active | boolean | DEFAULT true |

### 11.45 `retention_jobs`

| Colonne | Type | Contraintes |
|---|---|---|
| id | uuid | PK |
| policy_id | uuid | FK→retention_policies RESTRICT, NOT NULL |
| entity_type | varchar(64) | NOT NULL |
| entity_id | uuid | NOT NULL |
| scheduled_for | timestamptz | NOT NULL |
| executed_at | timestamptz | NULL |
| outcome | varchar(32) | NULL, CHECK IN (`deleted`,`anonymized`,`archived`,`skipped`,`failed`) |
| error | text | NULL |

Index : `(scheduled_for)` WHERE `executed_at IS NULL`.

### 11.46 Règles transversales de suppression et de conservation

| Donnée | Suppression | Conservation |
|---|---|---|
| `users` | Anonymisation contrôlée ; jamais si l'utilisateur a émis des décisions de modération (traçabilité) | Jusqu'à demande de rectification/effacement ou politique |
| `archive_items` | Soft delete ; purge physique via `retention` | Selon politique par type (à définir, §24) |
| `files` | Suppression du stockage + `deleted_at`, après retrait des rattachements | Alignée sur l'élément parent |
| `submissions`, `review_decisions`, `submission_state_history` | Pas de suppression applicative | Traçabilité ; purge exceptionnelle |
| `audit_logs` | Purge par politique (P-09) | 5 ans proposés |
| `verification_evidence` | Purge 12 mois après clôture du dossier (proposition, à valider) | — |
| `outbox_events` | Purge 30 jours après `processed`/`dead` (proposition, à valider) | — |

---

## 12. Permissions et rôles

### 12.1 Principe

RBAC de base **renforcé** par autorisations contextuelles. Un rôle n'accorde que des **permissions candidates** ; chaque requête les interprète selon le contexte (appartenance à la structure, affectation active, sensibilité, visibilité, statut éditorial, conflits d'intérêts, double approbation, suspension). Un titre de rôle ne donne jamais accès à toutes les archives (D-11).

### 12.2 Rôles

| Rôle (code) | Description | Portée typique |
|---|---|---|
| *(visiteur)* | Non authentifié | Lecture des contenus `public`/`published` |
| `member` | Membre/contributeur avec e-mail vérifié | Créer des brouillons et soumissions, lire selon visibilité |
| `org_representative` | Représentant d'une structure vérifiée | Gérer les contenus de sa structure (périmètre `organization`) |
| `moderator_specialized` | Modérateur affecté dans ses catégories/régions | Traiter les dossiers affectés, dans les limites de `sensitivity_max` |
| `national_team` | Équipe nationale principale | Périmètre national défini par habilitation |
| `national_replacement` | Remplaçant national habilité | Uniquement le périmètre de son habilitation (D-08) |
| `admin` | Administrateur technique/éditorial | Affectation, administration des contenus ; **pas** d'accès automatique confidentiel (D-12) |
| `superadmin` | Superadministrateur | Opérations critiques (rôles, politiques, purge) — systématiquement auditées |

### 12.3 Matrice des permissions par ressource et action

Légende : ✅ accordée au rôle (sous réserve du contrôle contextuel) ; ⛔ refusée ; ◻️ = cas par cas (selon affectation, périmètre ou accord explicite).

| Ressource / Action | member | org_rep | modér. | national | replacement | admin | superadmin |
|---|---|---|---|---|---|---|---|
| `profile.read:own` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `profile.update:own` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `profile.read:any_public` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `user.read:any_private` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ◻️ limité | ✅ |
| `user.suspend` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ◻️ si habilitation | ✅ |
| `org.create` | ✅ | ✅ | ⛔ | ⛔ | ⛔ | ✅ | ✅ |
| `org.read:any` | ◻️ si is_published | ◻️ | ✅ dossier affecté | ◻️ | ◻️ | ✅ | ✅ |
| `org.update` | ⛔ | ✅ sa structure | ⛔ | ⛔ | ⛔ | ◻️ | ✅ |
| `org.verify.decide` | ⛔ | ⛔ | ✅ si affecté | ◻️ | ⛔ | ◻️ | ✅ |
| `membership.manage` | ⛔ | ✅ sa structure | ⛔ | ⛔ | ⛔ | ✅ | ✅ |
| `archive.read:public` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `archive.read:authenticated` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `archive.read:organization` | ✅ membre actif | ✅ | ✅ si affecté | ◻️ si habilité | ◻️ | ✅ | ✅ |
| `archive.read:explicit` | ◻️ si accord explicite | ◻️ | ◻️ si affecté | ◻️ | ◻️ | ⛔ sauf accord (D-12) | ✅ audité |
| `archive.create_draft` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `archive.update:own_draft` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `archive.publish` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ (publication uniquement via workflow §13) |
| `submission.create` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `submission.read:own` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `submission.read:assigned` | ⛔ | ⛔ | ✅ | ✅ | ✅ | ◻️ | ✅ |
| `submission.decide` | ⛔ | ⛔ | ✅ affecté, périmètre, ≠ contributeur | ✅ pareil | ✅ pareil | ⛔ sauf affectation explicite | ✅ audité, ≠ contributeur |
| `submission.approve:dual_second` | ⛔ | ⛔ | ✅ 2ᵉ approbateur distinct | ✅ | ✅ | ⛔ | ✅ audité |
| `moderation.recommend` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ | ✅ |
| `moderation.assign.confirm` | ⛔ | ⛔ | ⛔ | ◻️ si habilité | ⛔ | ✅ | ✅ |
| `moderation.assign.override` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ justification obligatoire | ✅ |
| `moderation.availability.manage:own` | ⛔ | ⛔ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `report.create` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `report.handle` | ⛔ | ⛔ | ✅ | ✅ | ⛔ | ✅ | ✅ |
| `reexamination.request` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `reexamination.decide` | ⛔ | ⛔ | ✅ | ✅ | ⛔ | ✅ | ✅ |
| `file.upload:intention` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `file.download` | ◻️ selon visibilité | ◻️ | ◻️ | ◻️ | ◻️ | ◻️ selon sensibilité | ✅ audité |
| `search.query` | ✅ index public | ✅ | ✅ index + périmètre | ✅ périmètre | ✅ périmètre | ✅ | ✅ |
| `stats.read:public` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `stats.read:admin` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ | ✅ |
| `audit.read` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ◻️ si habilité | ✅ |
| `system.retention.run` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ |
| `system.role.grant` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ |
| `system.backup.restore` | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ procédure dédiée |

### 12.4 Contrôles serveur systématiques

Pour **chaque** opération sensible, le serveur vérifie, dans l'ordre :

1. Authentification et état du compte (`active`, non suspendu, e-mail vérifié pour toute écriture).
2. Existence du rôle et de la permission applicables (matrice §12.3).
3. Portée du rôle (`scope_type`/`scope_id`, `moderator_assignments.scope`, validité temporelle).
4. Appartenance à la structure (`organization_memberships.status='active'`) si requise.
5. Affectation active du dossier (`review_assignments.status='active'`) pour toute décision de modération.
6. Sensibilité de la ressource vs `sensitivity_max` du modérateur.
7. Visibilité requise vs visibilité de la ressource.
8. Statut éditorial autorisant l'action (machine à états §13).
9. Conflit d'intérêts : `actor ≠ submitter` pour approbations ; appartenance à la même organisation que le soumetteur → règle configurable de double vigilance (à valider §24).
10. Conditions de double approbation (approbations valides non nulles sur la version courante).
11. Absence de suspension/révocation (`revoked_at`, `valid_to`, `user.status`).

Tout refus produit `403 PERMISSION_DENIED` (ou `404` pour masquer l'existence, selon règle par ressource — à valider) et une ligne `audit_logs` avec `result='denied'`.

### 12.5 Superadministrateur

- Permissions critiques : `system.role.grant`, `system.retention.run`, `system.backup.restore`, `archive.read:explicit`, `audit.read`.
- **Toutes** ses opérations sur des ressources hors de son profil sont auditées avec `details` minimal et horodaté.
- Le garde-fou contributeur ≠ approbateur s'applique aussi à lui.

---

## 13. Machines à états

### 13.1 Statut éditorial (`archive_items.editorial_status` / `submissions.editorial_status`)

Valeurs : `draft`, `submitted`, `in_review`, `corrections_requested`, `approved`, `published`, `suspended`, `archived`, `rejected`.

#### Transitions autorisées

| De | Vers | Acteur | Conditions |
|---|---|---|---|
| draft | submitted | contributeur | compte vérifié ; droits de diffusion renseignés si exigés ; fichiers intentés |
| submitted | in_review | système (affectation) ou admin | affectation active posée |
| in_review | corrections_requested | modérateur affecté | `decision='request_changes'` ; SLA suspendu |
| corrections_requested | submitted | contributeur | nouvelle `content_versions` ; nouvelles approbations requises ; SLA repris (politique corrigée) |
| in_review | approved | système | nombre d'approbations valides ≥ `required_approvals` sur la version courante |
| in_review | rejected | modérateur | décision `reject` motivée |
| corrections_requested | rejected | modérateur | motif |
| approved | published | admin ou modérateur habilité | droits de diffusion OK ; fichiers `scan_status` ∈ {`clean`,`unavailable`} ; au moins une traduction `fr` |
| published | suspended | admin/modérateur | motif ; notification contributeur ; réversible |
| published | archived | admin | conservation OK ; réversible |
| suspended | published | admin/modérateur | levée de suspension motivée |
| suspended | archived | admin | |
| archived | published | admin | réactivation motivée |
| draft | archived | auteur ou admin | brouillon abandonné |
| submitted / in_review / corrections_requested | archived | admin | abandon administratif motivé |

#### Transitions interdites (non exhaustif)

| De | Vers | Raison |
|---|---|---|
| draft | published | Toute publication passe par `submitted → … → approved → published` |
| submitted | published | Même raison |
| in_review | published | Il faut passer par `approved` |
| approved | draft | Régression interdite ; nouvelle version à la place |
| rejected | in_review | Utiliser un réexamen ou une nouvelle soumission |
| suspended | draft | Interdit |
| * | published | **Sauf** si toutes les conditions de `approved → published` sont vérifiées ; **aucun timer de SLA ne déclenche cette transition** (D-10) |
| Changement de sensibilité/visibilité par transition de statut | — | Un changement de `sensitivity`/`visibility` exige une **nouvelle version + révision des droits** ; une archive `confidential` ne peut pas devenir publique par simple modification de statut éditorial (D-13) |

#### Garde-fous serveur

- Transition validée par un tableau autorisé dans le service `submissions` ; tentative non listée → `409 INVALID_TRANSITION`.
- Transition et `submission_state_history` écrits dans la **même transaction**.
- `archive_items.editorial_status` et `submissions.editorial_status` mis à jour atomiquement (service unique ou trigger).
- Sensibilité/visibilité modifiables uniquement via nouvelle version ; si `sensitivity` devient `confidential` ou `restricted`, la `visibility` est recalculée et jamais laissée à `public` (contrainte §11.17).

### 13.2 Double approbation (mode `dual`)

1. À la soumission : `required_approvals=2`, `approval_mode='dual'`.
2. Jusqu'à deux affectations actives (A et B).
3. A approuve la version V → `approval_index=1`.
4. B approuve la version V → `approval_index=2` ; si B = A → `409 DUPLICATE_APPROVER` ; si un des deux est le contributeur → `403 SELF_APPROVAL_FORBIDDEN`.
5. Seulement alors le système bascule `in_review → approved`.
6. Toute nouvelle version majeure pose `invalidated_at` sur les approbations non consommées → le compteur repart à zéro.
7. Aucune approbation n'est transférable à une autre version.

### 13.3 Statut officiel (`archive_items.official_status`)

| Valeur | Signification |
|---|---|
| `none` | Pas de prétention à l'officialité |
| `claimed` | Revendiqué par le contributeur, non contrôlé |
| `validated` | Contrôlé via `official_source_records` + personne habilitée (approbation renforcée, D-10) |
| `contested` | Contesté (signalement ou réexamen) |

Distinct de `verification_status` des organisations et de `sensitivity` (D-13).

### 13.4 Vérification des structures (`organizations.verification_status`)

Valeurs : `draft`, `under_review`, `needs_more_info`, `verified`, `rejected`, `suspended`, `expired`.

| De | Vers | Conditions |
|---|---|---|
| draft | under_review | soumission du dossier + au moins 1 justificatif |
| under_review | needs_more_info | demande motivée ; SLA suspendu |
| needs_more_info | under_review | complément fourni |
| under_review | verified | contrôles de sources ; décideur ≠ soumetteur |
| under_review | rejected | motif |
| verified | expired | `verification_expires_at` atteinte (job) |
| verified | suspended | signalement sérieux / retrait de représentant |
| suspended | verified | levée motivée |
| expired / rejected / suspended | under_review | nouvelle demande |

### 13.5 Dossier de vérification (`organization_verification_cases.status`)

Aligné sur §13.4 ; un seul dossier actif `under_review` par organisation ; historique conservé (§11.15).

### 13.6 Signalements (`content_reports.status`)

`open → triaged → (actioned | dismissed)` ; toute décision est motivée et journalisée ; `actioned` peut entraîner suspension ou nouvelle version, **jamais de retrait définitif automatique** (D-18).

### 13.7 Statut utilisateur

`pending_verification → active` (e-mail vérifié) ; `active → suspended` (admin) ; `suspended → active` (levée) ; `→ deleted` (soft delete). Suspension ⇒ révocation immédiate des sessions et gel des affectations actives.

---

## 14. Catalogue de l'API REST

### 14.1 Conventions

- Base : `/api/v1`.
- Format : JSON (`Content-Type: application/json`), UTF-8.
- Authentification : cookie de session `httpOnly` (P-03). Pas de bearer token persistant côté navigateur.
- Identifiants : UUID dans les chemins.
- Pagination : `?page=1&pageSize=25` (max 100) ; réponse `{ data, meta: { page, pageSize, total, totalPages } }`.
- Tri : `?sort=field:asc|desc` ; filtres documentés par route.
- Idempotence des écritures sensibles : en-tête `Idempotency-Key` sur les routes marquées.
- Chaque réponse porte l'en-tête `X-Request-Id` (corrélation avec `audit_logs`).
- Langue de réponse : `Accept-Language: fr|en` (repli `fr`) pour les contenus traduits.

### 14.2 Format de réponse uniforme

**Succès (200/201/204)**

```json
{
  "data": {},
  "meta": {
    "requestId": "0b7a…",
    "page": 1,
    "pageSize": 25,
    "total": 130,
    "totalPages": 6
  }
}
```

`meta` est omis ou réduit pour les réponses unitaires.

**Erreur**

```json
{
  "error": {
    "code": "PERMISSION_DENIED",
    "message": "Vous n'êtes pas autorisé à effectuer cette action.",
    "details": [{ "field": "title", "issue": "required" }],
    "requestId": "0b7a…"
  }
}
```

### 14.3 Authentification et comptes

| Méthode | Chemin | Description | Auth | Permissions | Validation | Codes | Erreurs métier | Effets / journalisation |
|---|---|---|---|---|---|---|---|---|
| POST | `/auth/register` | Inscription | Non | — | `email` (format, unique), `password` (min. 12 car.), `displayName`, `lang` | 201, 400, 409, 429 | `VALIDATION_ERROR`, `EMAIL_TAKEN`, `RATE_LIMITED` | user `pending_verification` + profil + `auth_tokens(email_verification)` ; outbox `email.verification` ; audit |
| POST | `/auth/verify-email` | Vérifie l'e-mail | Non | — | `token` usage unique | 200, 400, 404, 410 | `TOKEN_INVALID`, `TOKEN_EXPIRED` | `email_verified_at` ; user → `active` ; audit |
| POST | `/auth/resend-verification` | Renvoi d'e-mail | Non | — | `email` | 200, 429 | `RATE_LIMITED` | Réponse générique ; outbox si compte existe ; audit |
| POST | `/auth/login` | Connexion | Non | — | `email`, `password` | 200, 401, 403, 429 | `AUTH_INVALID_CREDENTIALS`, `AUTH_EMAIL_NOT_VERIFIED`, `ACCOUNT_SUSPENDED`, `RATE_LIMITED` | Crée `sessions` ; cookie httpOnly ; audit succès/échec |
| POST | `/auth/logout` | Déconnexion | Oui | — | — | 204, 401 | `UNAUTHENTICATED` | Révoque la session ; audit |
| POST | `/auth/logout-all` | Déconnexion globale | Oui | — | `password` | 204, 401, 403 | `AUTH_INVALID_CREDENTIALS` | Révoque toutes les sessions ; audit |
| POST | `/auth/forgot-password` | Demande de réinitialisation | Non | — | `email` | 200, 429 | `RATE_LIMITED` | Toujours 200 (anti-énumération) ; outbox si compte existe |
| POST | `/auth/reset-password` | Réinitialisation | Non | — | `token`, `newPassword` | 200, 400, 410 | `TOKEN_INVALID`, `TOKEN_EXPIRED` | Met à jour le hash ; révoque toutes les sessions ; audit |
| GET | `/auth/session` | État de session courant | Oui | — | — | 200, 401 | `UNAUTHENTICATED` | Profil + rôles actifs + périmètres |

### 14.4 Profil utilisateur

| Méthode | Chemin | Description | Auth | Permissions | Codes | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/me` | Profil courant | Oui | `profile.read:own` | 200, 401 | `UNAUTHENTICATED` |
| PATCH | `/me` | Modifier profil | Oui | `profile.update:own` | 200, 400 | `VALIDATION_ERROR` |
| PATCH | `/me/password` | Changer le mot de passe | Oui | `profile.update:own` | 200, 400, 403 | `AUTH_INVALID_CREDENTIALS` ; révoque les autres sessions ; audit |
| GET | `/me/sessions` | Lister ses sessions | Oui | `profile.read:own` | 200 | |
| DELETE | `/me/sessions/:id` | Révoquer une session | Oui | `profile.read:own` | 204, 404 | |
| GET | `/users/:id` | Profil public | Non | `public_profile` ou admin | 200, 404 | `NOT_FOUND` |

### 14.5 Organisations et annuaire

| Méthode | Chemin | Description | Auth | Permissions / périmètre | Codes | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/organizations` | Liste paginée ; filtres `type`, `region`, `verification_status`, `q`, `lang` | Non | Visiteur : `is_published` uniquement | 200 | |
| GET | `/organizations/:id` | Détail | Non | idem ; traduction via `Accept-Language` | 200, 404 | |
| POST | `/organizations` | Créer une structure (brouillon) | Oui | `org.create` | 201, 400, 403 | `VALIDATION_ERROR` |
| PATCH | `/organizations/:id` | Modifier | Oui | `org.update` (représentant actif ou admin) | 200, 403, 404 | `PERMISSION_DENIED` |
| POST | `/organizations/:id/translations` | Ajouter une traduction | Oui | `org.update` | 201, 409 | `TRANSLATION_EXISTS` |
| GET | `/organizations/:id/members` | Membres | Oui | `membership.manage` ou lecture admin | 200, 403 | |
| POST | `/organizations/:id/members` | Inviter/ajouter | Oui | `membership.manage` | 201, 409 | |
| PATCH | `/organizations/:id/members/:membershipId` | Modifier un membre | Oui | `membership.manage` | 200, 403 | |
| DELETE | `/organizations/:id/members/:membershipId` | Retirer | Oui | `membership.manage` | 204 | |
| GET | `/map/organizations` | Points de carte (publiés) | Non | Lecture publique | 200 | Retourne id, nom, type, lat/lng, région ; jamais d'infos privées |

### 14.6 Vérification des structures

| Méthode | Chemin | Description | Auth | Permissions | Codes | Erreurs |
|---|---|---|---|---|---|---|
| POST | `/organizations/:id/verification-cases` | Ouvrir un dossier | Oui | `is_representative` ou admin | 201, 409 | `CASE_ALREADY_OPEN` |
| GET | `/verification-cases/:id` | Consulter (restreint) | Oui | `org.verify.decide` ou soumetteur | 200, 403, 404 | `PERMISSION_DENIED` |
| POST | `/verification-cases/:id/evidence` | Ajouter un justificatif (privé) | Oui | soumetteur ou modérateur affecté | 201, 400 | `FILE_NOT_VERIFIED` |
| POST | `/verification-cases/:id/submit` | Soumettre le dossier | Oui | soumetteur | 200, 409 | `INVALID_TRANSITION` |
| POST | `/verification-cases/:id/request-info` | Demander des compléments | Oui | `org.verify.decide`, affecté | 200, 403 | `SLA_SUSPENDED` |
| POST | `/verification-cases/:id/decision` | Décision `verified`/`rejected` | Oui | `org.verify.decide`, affecté, ≠ soumetteur | 200, 403, 409 | `SELF_APPROVAL_FORBIDDEN` |

### 14.7 Archives, projets, documents, équipements, événements

| Méthode | Chemin | Description | Auth | Permissions | Codes | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/archives` | Catalogue ; filtres `type`, `region`, `organization`, `lang`, `dateFrom`, `dateTo` | Non | Visiteur : `published` + `visibility='public'` | 200 | |
| GET | `/archives/:id` | Détail | Non | Règles de visibilité (§12.4) | 200, 403, 404 | `FORBIDDEN_ARCHIVE`, `NOT_FOUND` |
| POST | `/archives` | Créer un brouillon | Oui | `archive.create_draft` | 201, 400 | `VALIDATION_ERROR` |
| PATCH | `/archives/:id` | Modifier brouillon ou proposer version | Oui | `archive.update:own_draft` ou soumission | 200, 403, 409 | `INVALID_STATUS` |
| POST | `/archives/:id/translations` | Ajouter traduction | Oui | propriétaire ou admin | 201, 409 | |
| GET | `/projects/:archiveItemId` | Détail projet | Non | idem archives | 200, 404 | |
| GET | `/documents/:archiveItemId` | Détail document | Non | idem | 200, 404 | |
| GET | `/equipment/models` | Liste modèles | Non | idem | 200 | |
| GET | `/equipment/models/:archiveItemId` | Détail modèle | Non | idem | 200, 404 | |
| GET | `/equipment/units` | Unités (filtre `organization`) | Non | unités `is_publicly_listed` | 200 | |
| GET | `/events` | Événements (`upcoming`/`past`) | Non | idem archives | 200 | |
| GET | `/events/:archiveItemId` | Détail événement | Non | idem | 200, 404 | |

### 14.8 Soumissions, modération, signalements

| Méthode | Chemin | Description | Auth | Permissions | Codes | Erreurs |
|---|---|---|---|---|---|---|
| POST | `/submissions` | Soumettre une contribution | Oui | `submission.create` + e-mail vérifié | 201, 400, 403 | `EMAIL_NOT_VERIFIED` |
| GET | `/submissions` | Ses soumissions / filtre assignée | Oui | `submission.read:own` (+ `read:assigned`) | 200 | |
| GET | `/submissions/:id` | Détail | Oui | selon rôle | 200, 403, 404 | |
| POST | `/submissions/:id/corrections` | Soumettre une correction | Oui | soumetteur | 201, 409 | `INVALID_TRANSITION` |
| POST | `/submissions/:id/assignments/recommendations` | Générer/régénérer propositions | Oui | `moderation.recommend` | 200, 403 | `NO_CANDIDATE` (200 avec liste vide + alerte) |
| POST | `/submissions/:id/assignments` | Confirmer/corriger une affectation | Oui | `moderation.assign.confirm` | 201, 403, 409 | `CANDIDATE_LACKS_PERMISSION` ; justification obligatoire si écart avec la proposition |
| DELETE | `/submissions/:id/assignments/:assignmentId` | Libérer une affectation (absence) | Oui | `moderation.assign.override` | 204 | |
| POST | `/submissions/:id/decisions` | Décision (`approve`/`request_changes`/`reject`) | Oui | `submission.decide` + affectation active + périmètre + ≠ soumetteur | 201, 403, 409 | `SELF_APPROVAL_FORBIDDEN`, `DUPLICATE_APPROVER`, `VERSION_APPROVAL_INVALIDATED`, `INVALID_TRANSITION` |
| POST | `/submissions/:id/publish` | Publier après `approved` | Oui | `submission.decide` ou admin | 200, 409 | `RIGHTS_NOT_GRANTED`, `FILE_NOT_CLEAN`, `INVALID_TRANSITION` |
| POST | `/submissions/:id/suspend` | Suspendre une publication | Oui | admin/modérateur | 200, 409 | `INVALID_TRANSITION` |
| POST | `/submissions/:id/restore` | Lever une suspension | Oui | admin/modérateur | 200, 409 | |
| POST | `/submissions/:id/archive` | Archiver | Oui | admin | 200, 409 | |
| POST | `/content-reports` | Signaler | Oui | `report.create` | 201, 400 | |
| GET | `/content-reports` | File de signalements | Oui | `report.handle` | 200, 403 | |
| PATCH | `/content-reports/:id` | Traiter (`triaged`/`actioned`/`dismissed`) | Oui | `report.handle` | 200, 403 | |
| POST | `/reexaminations` | Demande de réexamen | Oui | `reexamination.request` | 201 | |
| PATCH | `/reexaminations/:id` | Décision | Oui | `reexamination.decide` | 200, 403 | |
| GET | `/moderation/queue` | File de travail | Oui | `submission.read:assigned` | 200 | tri par `sla_due_at` |
| GET | `/moderation/availability` | Disponibilités (soi ou équipe) | Oui | `moderation.availability.manage:own` | 200 | |
| POST | `/moderation/availability` | Déclarer absence/disponibilité | Oui | idem | 201, 400 | |

### 14.9 Fichiers

| Méthode | Chemin | Description | Auth | Permissions | Codes | Erreurs |
|---|---|---|---|---|---|---|
| POST | `/files/upload-intents` | Demande d'upload (R2 ou Cloudinary) | Oui | `file.upload:intention` | 201, 400, 403, 429 | `FILE_TOO_LARGE`, `MIME_NOT_ALLOWED`, `QUOTA_EXCEEDED` |
| POST | `/files/:id/complete` | Confirmer la fin de transfert | Oui | propriétaire du intent | 200, 409 | `OBJECT_MISSING`, `SIZE_MISMATCH`, `SCAN_INFECTED` |
| GET | `/files/:id` | Métadonnées | Oui | `access_class` + visibilité parent | 200, 403, 404 | |
| GET | `/files/:id/download` | Téléchargement (302 présignée courte durée ou proxy) | selon classe | règles §16 | 302/200, 403 | `FORBIDDEN_ARCHIVE` |
| DELETE | `/files/:id` | Suppression contrôlée | Oui | propriétaire (brouillon) ou admin | 204, 409 | `FILE_IN_PUBLISHED_CONTENT` |

**Format `upload-intents`**

```json
// POST /api/v1/files/upload-intents
{
  "purpose": "archive_document",
  "filename": "rapport-2026.pdf",
  "mimeType": "application/pdf",
  "byteSize": 1048576,
  "archiveItemId": "uuid-optionnel"
}
```

```json
// 201 Created
{
  "data": {
    "fileId": "uuid",
    "provider": "r2",
    "uploadUrl": "https://… présignée, expire dans 15 min",
    "headers": { "Content-Type": "application/pdf" },
    "expiresAt": "2026-10-20T12:15:00Z",
    "storageKey": "…"
  }
}
```

L'URL présignée n'est **jamais** une autorisation d'accès permanent (§16).

### 14.10 Recherche, carte, statistiques, administration

| Méthode | Chemin | Description | Auth | Permissions | Codes | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/search` | Plein texte + filtres `type`, `region`, `lang`, `organization`, `category`, `dateFrom`, `dateTo` | Non | Résultats filtrés selon droits (§19) | 200, 503 | `SEARCH_UNAVAILABLE` |
| GET | `/search/suggest` | Suggestions légères | Non | idem | 200, 503 | |
| GET | `/map/points` | Points carte filtrés | Non | Lecture publique | 200 | |
| GET | `/stats/public` | Statistiques publiques | Non | Lecture publique | 200 | |
| GET | `/stats/admin` | Statistiques d'administration | Oui | `stats.read:admin` | 200, 403 | |
| GET | `/admin/users` | Recherche d'utilisateurs | Oui | `user.read:any_private` (limitée) | 200, 403 | |
| POST | `/admin/users/:id/suspend` | Suspendre | Oui | `user.suspend` | 200, 403 | audit |
| POST | `/admin/users/:id/roles` | Accorder/retirer un rôle | Oui | `system.role.grant` | 200, 403 | audit systématique |
| GET | `/admin/audit-logs` | Consultation audit | Oui | `audit.read` | 200, 403 | filtres `actor`, `action`, `date`, `entity` |
| POST | `/admin/retention/jobs` | Déclencher un job de rétention | Oui | `system.retention.run` | 202, 403 | audit |
| GET | `/admin/outbox` | Santé de la file outbox | Oui | `audit.read` | 200, 403 | jamais les payloads d'e-mail complets |
| POST | `/admin/search/reindex` | Reconstruction de l'index | Oui | permission dédiée (à définir) | 202, 403 | audit |

### 14.11 Nomenclature des erreurs API

| Code | HTTP | Signification |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Échec de validation (détails en `details`) |
| `MALFORMED_REQUEST` | 400 | JSON invalide |
| `UNAUTHENTICATED` | 401 | Session absente ou expirée |
| `AUTH_INVALID_CREDENTIALS` | 401 | Email/mot de passe inconnus (message unique) |
| `AUTH_EMAIL_NOT_VERIFIED` | 403 | E-mail non vérifié |
| `ACCOUNT_SUSPENDED` | 403 | Compte suspendu |
| `PERMISSION_DENIED` | 403 | Permission/contexte insuffisant |
| `FORBIDDEN_ARCHIVE` | 403 | Archive connue mais accès refusé (alternative 404 à évaluer par ressource) |
| `SELF_APPROVAL_FORBIDDEN` | 403 | Approbation de sa propre contribution |
| `NOT_FOUND` | 404 | Ressource inexistante ou non exposée |
| `METHOD_NOT_ALLOWED` | 405 | Méthode non supportée |
| `CONFLICT` | 409 | Conflit d'état générique |
| `INVALID_TRANSITION` | 409 | Transition de statut interdite |
| `DUPLICATE_APPROVER` | 409 | Deuxième approbation par la même personne |
| `VERSION_APPROVAL_INVALIDATED` | 409 | Approbations caduques (version majeure) |
| `CASE_ALREADY_OPEN` | 409 | Dossier de vérification déjà ouvert |
| `FILE_IN_PUBLISHED_CONTENT` | 409 | Fichier rattaché à du contenu publié |
| `CANDIDATE_LACKS_PERMISSION` | 409 | Candidat à l'affectation sans permission requise |
| `FILE_TOO_LARGE` | 413 | Fichier trop volumineux |
| `QUOTA_EXCEEDED` | 413 | Quota de stockage dépassé |
| `MIME_NOT_ALLOWED` | 415 | Type de fichier interdit |
| `TOKEN_EXPIRED` | 410 | Jeton expiré |
| `TOKEN_INVALID` | 400 | Jeton invalide ou déjà consommé |
| `RATE_LIMITED` | 429 | Trop de requêtes |
| `INTERNAL_ERROR` | 500 | Aucun détail interne exposé ; `requestId` pour corrélation |
| `SEARCH_UNAVAILABLE` | 503 | Moteur indisponible |
| `SERVICE_UNAVAILABLE` | 503 | Maintenance |

---

## 15. Authentification et sécurité

### 15.1 Inscription et vérification e-mail

1. `POST /auth/register` crée le compte en `pending_verification`.
2. Un jeton aléatoire (32 octets CSPRNG) est généré ; **seul son hash** est stocké (`auth_tokens`).
3. Un e-mail contenant un lien HTTPS vers le frontend (`/verify-email?token=…`) part via l'outbox.
4. `POST /auth/verify-email` consomme le jeton (usage unique, expiration 48 h proposée).
5. Toute écriture de contenu exige `status='active'` (e-mail vérifié).

### 15.2 Connexion, sessions, déconnexion

- **Recommandation P-03** : sessions côté serveur, cookie `httpOnly; Secure; SameSite=Lax; Path=/`, contenant un jeton aléatoire ; hash stocké en base.

| Option | Avantages | Limites | Verdict |
|---|---|---|---|
| Cookie + session serveur | Révocation immédiate, contrôle total, pas de jeton en JS | Nécessite la base pour chaque requête auth | **Recommandé** |
| JWT en localStorage | Stateless | Vol par XSS, révocation difficile, jeton persistant navigateur | Déconseillé (prompt : ne pas stocker inutilement des jetons persistants) |
| JWT en cookie httpOnly | Stateless partiel | Révocation moins simple sans blacklist | Acceptable si session serveur impossible |

- Durées (P-08, à valider) : inactivité 7 jours (glissant, `last_seen_at`), expiration absolue 30 jours.
- Déconnexion : `revoked_at` + suppression du cookie.
- Changement de mot de passe, suspension, `logout-all` → révocation de toutes les sessions.

### 15.3 Mots de passe

- Hachage **argon2id** (P-05) ; paramètres (mémoire, threads, durée) à vérifier à l'implémentation selon les recommandations actuelles.
- Politique : 12 caractères minimum ; vérification contre une liste de mots de passe courants ; pas d'obligation dogmatique majuscule-chiffre-symbole.
- Jamais de mot de passe en log, audit ou message d'erreur.
- Réinitialisation : jeton usage unique, 1 h, révoque toutes les sessions après succès, e-mail de notification « votre mot de passe a été modifié ».

### 15.4 Limitation de débit et anti-énumération

| Surface | Limite proposée (P-07) |
|---|---|
| `/auth/login` par compte | 10 échecs / 15 min → verrou 15 min + notification |
| `/auth/login` par IP | 30 échecs / 15 min |
| `/auth/register` par IP | 5 / h |
| `/auth/forgot-password` par IP et compte | 3 / h |
| Upload-intents par compte | 30 / h |

- Réponses identiques (message et comportement) pour compte inconnu et mot de passe invalide.
- `/auth/forgot-password` répond toujours 200.
- Rate limiting : middleware central ; stockage partagé en production (Redis ou table) — décision ouverte §24.

### 15.5 En-têtes, CORS, limites

| Contrôle | Exigence |
|---|---|
| CORS | Liste blanche d'origines frontend par environnement ; `credentials: true` ; jamais de `*` |
| Helmet (ou équivalent) | `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY` |
| Body limit | 1 Mo JSON (upload binaire hors Express, via URL présignée) |
| HTTPS | Obligatoire en préprod/prod ; redirection 308 depuis HTTP |
| Cookies | `Secure`, `httpOnly`, `SameSite=Lax` (ou `Strict` si compatibilité le permet) |

### 15.6 Injections SQL, IDOR, accès directs

- SQL : **requêtes paramétrées exclusivement** (`$1`, `$2`) ; interdiction de concaténation ; revue de code ciblée sur les `repositories`.
- IDOR : toute lecture/écriture par `id` passe par la policy d'autorisation ; tester chaque route avec un compte non autorisé possédant un UUID valide.
- Pas d'exposition de clés de stockage ; URL présignées courtes, régénérées à la demande.
- Mass assignment : les contrôleurs n'acceptent que des champs whitelistés (validation `zod` par route).

### 15.7 Gestion des secrets et rotation

| Secret | Stockage | Rotation |
|---|---|---|
| `DATABASE_URL` | variable d'environnement / secret manager | à la compromission + revue trimestrielle |
| `SESSION_COOKIE_SECRET` | environnement | trimestrielle ou à la compromission |
| Clés R2 (S3-compatible) | `AWS_ACCESS_KEY_ID` / `SECRET` | trimestrielle |
| Cloudinary | `CLOUDINARY_URL` | trimestrielle |
| Clé API e-mail | environnement | trimestrielle |
| Meilisearch master key | environnement | trimestrielle |

Procédure de révocation : retirer la clé chez le fournisseur, mettre à jour l'environnement, redémarrer, vérifier les jobs outbox. Aucun secret en dépôt Git ; `.env` local ignoré ; secrets de production injectés par la plateforme d'hébergement.

### 15.8 Journalisation sécurisée

- Logs applicatifs : niveau configuré par environnement ; jamais de `password`, `token`, `authorization`, contenu de pièce justificative.
- Audit (`audit_logs`) : actions sensibles uniquement, `details` minimal, filtre central refusant les champs sensibles.

---

## 16. Cycle de vie des fichiers

### 16.1 Rôles des fournisseurs

| Fournisseur | Usage | Accès par défaut |
|---|---|---|
| Cloudflare R2 | PDF, rapports, archives, justificatifs | **Privé** (bucket non public) ; accès par URL présignée |
| Cloudinary | Images, vignettes, logos, avatars | Accès selon `access_class` ; public uniquement si droits le permettent |

### 16.2 Processus d'upload (9 étapes)

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant API as Backend
    participant ST as R2 ou Cloudinary

    U->>API: 1. POST /files/upload-intents
    API->>API: 2. Verifie compte, permissions, quota, format, taille
    API->>API: 3. Cree cle unique + URL signee courte duree
    API-->>U: uploadUrl + fileId + expiresAt
    U->>ST: 4. PUT direct navigateur vers stockage
    U->>API: 5. POST /files/:id/complete
    API->>ST: 6. HeadObject : existe, taille, type
    API->>API: 7. access_class = private ; scan_status = pending
    API->>API: 8. Controles techniques (magic bytes, AV si dispo) + rattachement editorial
    Note over API: 9. Telechargement autorise selon la visibilite validee uniquement
```

### 16.3 Contrôles techniques

| Contrôle | Règle |
|---|---|
| Taille | 25 Mo par défaut (configurable par `purpose`) |
| MIME | Liste blanche configurable ; vérification du **type réel** (magic bytes) au `complete`, pas seulement de l'en-tête |
| Noms dangereux | Sanitisation ; extensions exécutables interdites (`.exe`, `.js`, `.html` ; `.svg` traité avec précaution — à valider) |
| Antivirus | ClamAV ou API externe si disponible ; sinon `scan_status='unavailable'` + revue éditoriale ; `infected` → objet isolé, notification admin, pas de publication |
| SHA-256 | Calculé au `complete` ; preuve d'intégrité ; déduplication possible |
| Quota | Par compte (P-11 : 500 Mo) et par soumission (20 fichiers) |
| CORS stockage | R2 : `PUT` depuis origines autorisées ; lecture via présignature serveur uniquement |

### 16.4 Classes d'accès

| `access_class` | Cas d'usage | Accès |
|---|---|---|
| `public` | Images d'éléments publiés | URL publique ou CDN |
| `private` | Documents d'archives publiés mais contrôlés | Téléchargement si archive visible |
| `restricted` | Documents soumis à restriction | Permissions contextuelles + affectation |
| `confidential` | Justificatifs de vérification, preuves | Uniquement dossier de vérification autorisé ; jamais en index public |

Le `access_class` est confirmé au rattachement ; il ne peut être abaissé (vers public) qu'après validation éditoriale.

### 16.5 Suppression, versions, historique

- Suppression : retrait des rattachements (`archive_item_files`), `files.deleted_at`, objet supprimé du stockage par job (délai de grâce 7 jours proposés).
- Fichier rattaché à un contenu `published` : suppression impossible sans remplacement ou suspension (`FILE_IN_PUBLISHED_CONTENT`).
- `content_versions.payload` conserve les références de fichiers par version ; orphelins purgés par `retention`.
- URL présignées : expiration 15 min proposées ; jamais stockées comme preuve d'accès.

---

## 17. Modération et affectations

### 17.1 Workflow complet

1. **Brouillon** : `archive_items` + première `content_versions`.
2. **Soumission** : `submitted` ; `approval_mode`/`required_approvals` figés (§17.5) ; outbox notifie ; recommandation d'affectation générée.
3. **Affectation** : un admin confirme, corrige (justification) ou refuse ; aucun candidat admissible → dossier en attente + alerte (D-09).
4. **Revue** : `in_review` ; le modérateur décide.
5. **Corrections** : `corrections_requested` ; SLA suspendu ; nouvelle version ; retour en `submitted` (SLA nouvelle politique).
6. **Décision** : approbations selon le mode ; `approved` ; ou `rejected` motivé.
7. **Publication** : droits de diffusion et fichiers vérifiés ; `published` ; indexation recherche.
8. **Signalement / réexamen** : traitement tracé ; suspension possible ; jamais de retrait définitif automatique.
9. **Archivage** : fin de cycle ; conservation selon politique.

### 17.2 Proposition automatique d'affectation

Pondération proposée (défaut, à valider) :

| Facteur | Poids indicatif |
|---|---|
| Compétences / catégorie du dossier vs habilitation | 30 % |
| Région de la structure | 15 % |
| Disponibilité (pas d'absence active) | 20 % |
| Charge (dossiers actifs) — moins de charge = mieux | 20 % |
| Conflit d'intérêts (même organisation que le soumetteur) — pénalité | 15 % |

Règles absolues (D-09) :

- Ne jamais proposer ni confirmer quelqu'un qui ne possède pas **toutes** les permissions requises pour le périmètre du dossier et son niveau de sensibilité.
- Ne jamais proposer le contributeur.
- La confirmation admin revérifie tout ; modification manuelle = `justification` obligatoire, journalisée.

### 17.3 Workflow de l'absence

1. Déclaration (`moderator_availability`) : déclarée, imprévue, longue, retour (`available`).
2. Pour chaque affectation `active` du modérateur absent : proposition de remplaçant (nouvelle recommandation) ; l'admin confirme.
3. Remplacement : nouvelle `review_assignments` (`assignment_kind='replacement'`) ; historique conservé.
4. **Le remplacement ne remet pas le SLA à zéro** ; `sla_due_at` est conservé ; le retard est visible.
5. Sans remplaçant habilité : dossier reste en attente, alertes `deadline`/`escalation`, attente journalisée.

### 17.4 Délais cibles initiaux (P-01 — **à valider**, paramètres)

| Catégorie | Prise en charge | Décision cible |
|---|---|---|
| Archive ordinaire | 3 jours ouvrés | 7 jours ouvrés |
| Fiche structure ou équipement à vérifier | — | 10 jours ouvrés |
| Archive officielle non sensible | — | 5 jours ouvrés |
| Archive sensible (double approbation) | — | 7 jours ouvrés |
| Contribution corrigée | 2 jours ouvrés | 5 jours ouvrés |

- Alertes : 75 % du délai → notification ; échéance → alerte ; +2 jours ouvrés sans traitement → proposition de remplacement + alerte nationale.
- Calcul : jours ouvrés = lun–ven hors `holidays` ; pause en `corrections_requested` tracée (`sla_suspended_at`, `sla_elapsed_ms`) ; reprise tracée.
- **Aucun dépassement ne publie automatiquement** (D-10).

### 17.5 Modes d'approbation par catégorie (D-10)

| Catégorie | `approval_mode` | Contrôles |
|---|---|---|
| Archive ordinaire | `single` | 1 approbation habilitée |
| Archive officielle non sensible | `reinforced` | 1 approbation + contrôle renforcé d'authenticité (`official_source_records`) par personne habilitée |
| Archive sensible (`sensitivity` ∈ {`restricted`,`confidential`}) | `dual` | 2 approbations, personnes distinctes, habilitées au niveau de sensibilité |

Toujours : contributeur ≠ approbateur ; approbations liées à la version ; modification majeure → invalidation.

### 17.6 Alertes liées au SLA

| Événement | Destinataires |
|---|---|
| 75 % du délai | Modérateur affecté + copie file nationale |
| Échéance | Modérateur + admin |
| Remplacement proposé | Admin + remplaçant candidat |
| Aucun candidat | Équipe nationale + admin |
| Retour d'absence | Modérateur (rappel de ses dossiers en retard) |

---

## 18. Vérification des structures

### 18.1 Distinctions (D-17)

| Notion | Objet | Conséquences |
|---|---|---|
| Vérification de structure | Existence/légitimité de l'organisation | `organizations.verification_status` ; droits de représentant |
| Vérification du représentant | Lien personne ↔ structure prouvé | `organization_memberships.is_representative` effectif |
| Authenticité d'une archive | Le contenu est ce qu'il prétend être | Statut officiel + approbations sur la soumission |

### 18.2 Statuts

`draft`, `under_review`, `needs_more_info`, `verified`, `rejected`, `suspended`, `expired` (machine §13.4).

### 18.3 Justificatifs et contrôles

- Pièces privées (`verification_evidence`, `access_class='confidential'`) : statuts, registres, lettres, preuve web, photos.
- Contrôles de sources indépendantes : site officiel, registre public, correspondance e-mail du domaine, appel de confirmation (note dans le dossier).
- Demandes de compléments : `needs_more_info` + suspension du SLA.
- Journalisation intégrale des actions du dossier.
- Réexamen : expiration à `verification_expires_at` (durée proposée P-12 : 24 mois) ; réexamen sur signalement (`suspended`).

### 18.4 Effets de la vérification

- Permet `is_representative=true` actif et les permissions `org.update`/`membership.manage` sur la structure.
- N'accorde **pas** à lui seul l'accès aux archives `restricted`/`confidential` d'autres structures.
- N'équivaut pas à `official_status='validated'` pour les archives.

---

## 19. Recherche et indexation

### 19.1 Principe

PostgreSQL = source de vérité. Le moteur dédié (Meilisearch envisagé, P-04) est un **index secondaire** reconstruisable à tout moment par réingestion depuis la base.

### 19.2 Adaptation

```js
/**
 * Interface SearchAdapter (JSDoc, pas une implémentation)
 * @typedef {Object} SearchAdapter
 * @property {(doc: object) => Promise<void>} upsert
 * @property {(id: string) => Promise<void>} remove
 * @property {(query: object) => Promise<object>} query
 * @property {() => Promise<void>} reindexAll
 * @property {() => Promise<boolean>} health
 */
```

Implémentations : `meilisearch.js`, `postgres-fallback.js`. Le noyau métier ne dépend que de l'interface.

### 19.3 Ce qui est indexé

- `archive_items` publiés : uniquement `visibility='public'` **et** `sensitivity='public'` dans l'index **public**.
- Les contenus `internal` et au-dessus : soit recherche PostgreSQL filtrée par permissions, soit index privé avec filtrage serveur strict — **décision à valider §24**. Règle absolue : **jamais** d'index accessible publiquement contenant `restricted` ou `confidential`.
- Champs : titre/summary/body (langues disponibles), tags, type, région, organisation, dates, `archive_item_id`.
- Les justificatifs de vérification et métadonnées privées ne sont **jamais** indexés.

### 19.4 Synchronisation

- Écriture métier (publication, modification, suspension, archivage, suppression) → INSERT `outbox_events` (`search.upsert` / `search.remove`) **dans la même transaction**.
- Worker : consomme, appelle l'adaptateur, marque `processed` ; réessais backoff exponentiel (1 min, 5 min, 30 min, 2 h, 12 h) puis `dead` + alerte.
- Idempotence : `dedupe_key = search:{archiveItemId}:{contentVersionId}` ; upsert remplace le document.
- Dépublication/suspension/suppression : `search.remove` impératif ; job nocturne de cohérence base ↔ index (compteurs + échantillon).

### 19.5 Filtres, pagination, droits

- Filtres : `type`, `region`, `lang`, `organization`, `category`, `dateFrom`, `dateTo` + plein texte.
- Pagination : offset simple en V1 (volume faible ; cursor à réévaluer).
- **Le filtrage des droits s'applique côté serveur** avant réponse ; recommandation V1 : index public + vérification SQL des IDs retournés selon les droits de l'utilisateur (évite tout fuite d'ID).

### 19.6 Mode dégradé

- Si `health = false` : `/search` bascule sur `postgres-fallback` (`ILIKE` + `tsvector` simple sur les traductions publiées) avec `meta.degraded=true`, ou 503 selon configuration.
- La recherche PostgreSQL de secours est **moins bonne** (pas de tolérance aux fautes, classement simple) : documentée, pas présentée comme équivalente.
- Reconstruction totale : `POST /admin/search/reindex` + CLI ; durée à surveiller.

---

## 20. Journalisation et notifications

### 20.1 Journal d'audit

- Éléments : acteur (`actor_id` ou NULL), action, ressource (`entity_type`, `entity_id`), résultat, horodatage UTC, `request_id`, IP, `details` minimal.
- Actions sensibles obligatoires : login/logout (échec compris), changement de mot de passe, suspension, grant/révocation de rôle, décisions de modération, affectations, transitions de publication, décisions de vérification, opérations superadmin, purges de rétention, téléchargements de fichiers `confidential`.
- Interdits : mots de passe, secrets, jetons, contenus confidentiels complets.
- Lecture : réservée (`audit.read`) ; export admin paginé ; immuabilité (aucun UPDATE/DELETE applicatif).

### 20.2 Notifications

- In-app : table `notifications`.
- E-mail : outbox `email.*` → worker → adaptateur e-mail. Gabarits bilingues selon `preferred_lang` (repli `fr`).
- Types V1 : vérification e-mail, réinitialisation, bienvenue, soumission reçue, affectation modérateur, demande de corrections, décision, publication, suspension, signalement reçu, demande d'info vérification, expiration vérification, alertes SLA.
- Préférences : opt-out possible pour les notifications non critiques ; notifications de sécurité jamais désactivables.

### 20.3 Workers et tâches planifiées

| Worker | Fréquence | Rôle |
|---|---|---|
| `outbox-email` | continue (polling ou LISTEN/NOTIFY) | Envoi e-mails, réessais |
| `outbox-search` | continue | Indexation |
| `sla-ticker` | 15 min | Alertes 75 %/échéance/escalade ; bascule `expired` des vérifications |
| `session-purge` | quotidien | Suppression sessions expirées |
| `file-verify` | continue | Vérification des uploads en attente, isolation des infectés |
| `retention-runner` | quotidien | Purges/anonymisations planifiées |
| `search-consistency` | quotidien | Cohérence base ↔ index |
| `sla-escalation` | horaire | Propositions de remplacement après absence/non-traitement |

Exécution : soit processus worker séparé déployé avec l'API, soit scheduler interne en V1 (à valider §24). Toujours idempotent, journalisé, avec verrouillage (`locked_by`, `locked_at`) pour éviter les doubles exécutions.

### 20.4 Règles outbox

1. Tout événement asynchrone critique est écrit en **même transaction** que la donnée métier.
2. Un worker qui échoue réincrémente `attempts`, calcule `next_attempt_at`, ne bloque jamais le thread principal.
3. Un événement `dead` déclenche une alerte admin ; il n'est jamais abandonné silencieusement.
4. Les payloads ne contiennent que des identifiants et métadonnées nécessaires, jamais de secrets.

---

## 21. Sauvegardes et reprise

### 21.1 Objectifs (P-02 — **à valider**, objectifs du projet, pas des garanties fournisseurs)

| Indicateur | Cible proposée |
|---|---|
| RPO | 24 heures |
| RTO | 24 heures |
| Sauvegarde PostgreSQL | quotidienne, indépendante du service principal |
| Rétention quotidienne | 30 sauvegardes |
| Rétention mensuelle | 12 mois |
| Fichiers (R2/Cloudinary) | copie indépendante des objets et de leurs métadonnées |
| Tests de restauration | périodiques (au moins trimestriels proposés) |

### 21.2 Ce qui doit être sauvegardé

| Composant | Méthode proposée | Fréquence |
|---|---|---|
| PostgreSQL | Dump `pg_dump` (custom format) chiffré, exporté vers un stockage tiers indépendant (autre région/compte que Neon) | quotidienne |
| Métadonnées `files` | Inclus dans le dump ; export CSV de contrôle optionnel | quotidienne |
| Objets R2 | Bucket versionné ou replication/copy vers un second bucket ou autre provider | quotidienne |
| Images Cloudinary | Backup via l'API ou export périodique (limitations du compte à vérifier) | hebdomadaire |
| Index Meilisearch | **Pas** sauvegardé comme source de vérité : reconstruit depuis PostgreSQL | à la demande |
| Configuration / secrets | Procédure documentée de reconstitution ; secrets hors dépôt | à chaque changement |

### 21.3 Procédure de restauration (condensée)

1. **Déclenchement** : constat d'incident → responsable identifié ; estimation du point de reprise (dernier dump + WAL ou fenêtre RPO).
2. **Préparation** : provisionner une instance PostgreSQL propre ; vérifier l'intégrité du dump (`pg_restore --list`, checksum).
3. **Restauration base** : restaurer dans une instance de vérification ; exécuter les contrôles d'intégrité (compteurs par table, contraintes, dernière `audit_logs`).
4. **Restauration fichiers** : restaurer les objets R2 manquants d'après `files` ; vérifier SHA-256.
5. **Restauration index** : lancer `reindexAll` (l'index n'est jamais restauré depuis un dump, il est reconstruit).
6. **Coupure** : basculer l'API vers la base restaurée ; invalider toutes les sessions ; vérifier health-checks.
7. **Vérification post-restore** : parcours critiques (login, lecture publique, soumission, file modération, téléchargement autorisé).
8. **Rapport** : horodatage du point de reprise réel vs RPO, durée vs RTO, écarts constatés.

### 21.4 Indépendance et vérification

- Les sauvegardes **ne doivent pas dépendre uniquement** du service principal (Neon) : export vers un espace externe avec identifiants distincts.
- Intégrité : checksum de chaque fichier de dump ; restauration test dans un environnement éphémère au moins trimestriellement ; journal des tests conservé.
- Chiffrement : en transit (HTTPS/S3 TLS) et au repos.
- Surveillance : alerte si aucune sauvegarde réussie depuis 26 h.

---

## 22. Tests et critères d'acceptation

### 22.1 Stratégie

| Niveau | Objet | Outil indicatif (à valider) |
|---|---|---|
| Unitaires | Services métier purs (calculs SLA, scoring, transitions, permissions pures) | `node:test` ou `vitest` |
| Intégration | Repositories contre PostgreSQL réel | conteneur PostgreSQL (Docker) ou base de test dédiée |
| API | Routes complètes (auth, soumissions, fichiers) | client HTTP + base de test |
| Sécurité | Permissions, IDOR, double approbation, autopréférence | cas de test dédiés rejoués en CI |
| E2E critiques | Workflows métier de bout en bout | scripts automatisés |
| Sauvegarde | Dump + restauration | script de vérification périodique |

### 22.2 Cas de test obligatoires (exigence : chaque critère vérifiable, résultat attendu précis)

| # | Scénario | Résultat attendu |
|---|---|---|
| T-01 | Inscription → e-mail → vérification → login | Compte `active`, session créée, audit lignes présentes |
| T-02 | Login avec mauvais mot de passe ×11 | 11e tentative : 429 ou verrou ; message identique à un email inconnu |
| T-03 | Soumission sans e-mail vérifié | 403 `EMAIL_NOT_VERIFIED` |
| T-04 | Archive `confidential` tentée en `visibility=public` | Rejet contrainte/service ; jamais de ligne créée |
| T-05 | Publication directe `draft → published` | 409 `INVALID_TRANSITION` |
| T-06 | Archive `dual` : une seule approbation | Statut reste `in_review` ; pas de publication |
| T-07 | Archive `dual` : même modérateur approuve deux fois | 409 `DUPLICATE_APPROVER` ; une seule ligne d'approbation |
| T-08 | Contributeur tente d'approuver sa soumission | 403 `SELF_APPROVAL_FORBIDDEN` |
| T-09 | Deux approbateurs distincts habilités approuvent la même version | Bascule `approved` ; historique cohérent |
| T-10 | Modification majeure après approbation | Approbations `invalidated_at` ; compteur à zéro |
| T-11 | Affectation proposée à un candidat sans permission requise | Impossible à confirmer : `CANDIDATE_LACKS_PERMISSION` |
| T-12 | Affectation manuelle sans justification | 400 `VALIDATION_ERROR` |
| T-13 | Absence du modérateur affecté | Proposition de remplaçant ; SLA non remis à zéro |
| T-14 | Aucun remplaçant disponible | Dossier en attente + alerte ; aucune publication |
| T-15 | Upload > 25 Mo | 413 `FILE_TOO_LARGE` |
| T-16 | Upload avec MIME déclaré ≠ type réel | Rejet au `complete` |
| T-17 | Fichier `infected` (si AV dispo) | Isolation ; pas de publication ; notification admin |
| T-18 | Téléchargement d'un fichier `confidential` par non-habilité | 403/404 ; audit `denied` |
| T-19 | Dépublication : item retiré de l'index | `search.remove` exécuté ; `/search` ne le retourne plus |
| T-20 | Moteur de recherche coupé | Mode dégradé ou 503 ; base intacte ; reconstruction possible |
| T-21 | IDOR : GET `/archives/:id` d'une archive `organization` avec compte d'une autre org | 403/404 |
| T-22 | Dépassement de délai SLA | Alertes 75 % puis échéance ; **aucune** publication automatique |
| T-23 | Expérience de session expirée | 401 `UNAUTHENTICATED` ; reconnexion ; aucune donnée corrompue |
| T-24 | Double approbation sous concurrence (deux requêtes simultanées) | Seulement deux approbateurs distincts enregistrés (verrou/contrainte) |
| T-25 | Restauration complète depuis sauvegarde | Jeu de données conforme ; services démarrés ; index reconstruit |
| T-26 | Bilinguisme : archive traduite uniquement en `fr` | Réponse `Accept-Language: en` : repli `fr` sans erreur 500 |
| T-27 | Suspension d'un utilisateur avec affectations actives | Sessions révoquées ; affectations gelées ; file mise à jour |
| T-28 | Réinitialisation mot de passe | Toutes les sessions révoquées ; ancien mot de passe refusé |

### 22.3 Bloquants de mise en production

Les défauts suivants **bloquent** la mise en production :

- Tout défaut d'accès non autorisé (lecture/écriture hors permissions).
- Publication sans validation (contournement du workflow).
- Contournement de la double approbation (y compris autopréférence).
- Fuite de données confidentielles (réponses, logs, index, URL).
- Absence de restauration vérifiée (test de restore documenté et réussi).

Aucun résultat de test déjà exécuté n'est affirmé dans ce document : les critères sont **à vérifier** à l'implémentation.

---

## 23. Déploiement et maintenance

### 23.1 Environnements

| Environnement | Usage | Base | Stockage | E-mail | Recherche |
|---|---|---|---|---|---|
| Local | Développement | PostgreSQL local/Docker | MinIO ou faux adaptateur | Faux emailer (fichier/console) | Meilisearch local ou faux |
| Test/intégration | CI, recette continue | Instance dédiée | Comptes de test | Compte de test (domaine de test) | Instance dédiée |
| Préproduction | Validation finale, restauration test | Copie anonymisée | Comptes préprod | Compte préprod | Instance préprod |
| Production | Service réel | Neon (ou autre) | R2 + Cloudinary | Fournisseur transactionnel | Meilisearch managé ou auto-hébergé |

Règles :

- Aucune donnée personnelle de production en local/test.
- Migrations appliquées avant déploiement d'une version applicative (ordre : backup → migrate → deploy → smoke tests).
- Rollback applicatif possible ; rollback de migration seulement si non destructive (sinon migration corrective).

### 23.2 Variables d'environnement (exemples, noms stables)

| Variable | Rôle |
|---|---|
| `NODE_ENV` | `development` / `test` / `production` |
| `PORT` | Port HTTP |
| `DATABASE_URL` | PostgreSQL |
| `SESSION_COOKIE_SECRET` | Signature/rotation cookie |
| `CORS_ORIGINS` | Liste blanche |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Documents |
| `CLOUDINARY_URL` | Images |
| `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM` | E-mails |
| `SEARCH_PROVIDER`, `SEARCH_URL`, `SEARCH_MASTER_KEY` | Moteur |
| `MAX_UPLOAD_BYTES` | Taille max (défaut 26214400) |
| `LOG_LEVEL` | Niveau journalisation |
| `BACKUP_*` | Accès espace de sauvegarde externe |

Validation au démarrage : le serveur **refuse de démarrer** si une variable critique manque (configuration zéro-dérive).

### 23.3 Déploiement et retour arrière

1. CI : lint → tests unitaires → tests intégration (PG) → build.
2. Sauvegarde automatique pré-déploiement en production.
3. Migration puis déploiement (rolling ou stop-the-world court en V1).
4. Smoke tests : `/health`, login admin, lecture publique.
5. Retour arrière : redéployer la version précédente ; conserver la compatibilité des migrations N/N-1 quand c'est possible ; sinon restauration depuis la sauvegarde pré-déploiement.

### 23.4 Supervision

- `/health` (DB, outbox lag, search health) et `/ready`.
- Métriques : latence p95 par route, taux d'erreur 5xx, taille file outbox, âge du plus ancien événement `pending`, échecs worker, sauvegarde la plus récente.
- Alertes : outbox > 100 en attente > 15 min ; aucun dump réussi > 26 h ; taux 5xx > 1 % sur 15 min ; disque/saturation.

### 23.5 Coûts (estimations séparées, **à produire à l'implémentation**)

Aucun service payant n'est présenté comme gratuit indéfiniment. Rubriques à budgéter séparément : hébergement API (processus persistant + workers), Neon (plan adapté charge), R2, Cloudinary, Meilisearch managé, fournisseur e-mail, espace de sauvegarde externe, éventuel Redis pour rate limiting. Les offres gratuites (si utilisées en préprod) ne doivent pas être considérées comme garanties en production.

---

## 24. Risques, dépendances et décisions ouvertes

### 24.1 Dépendances externes

| Dépendance | Risque | Atténuation |
|---|---|---|
| Neon / PostgreSQL | Indisponibilité, changement de conditions | Adaptateur SQL standard ; sauvegardes externes ; fournisseur interchangeable (D-03) |
| Cloudflare R2 | Indisponibilité, limitations CORS | Adaptateur storage ; file d'attente des uploads ; second plan de stockage à évaluer |
| Cloudinary | Quotas, coûts images | Adaptateur ; contrôle des transformations ; quotas monitorés |
| Fournisseur e-mail | Délivrabilité | Adaptateur interchangeable ; outbox avec réessais ; surveillance bounce |
| Meilisearch | Coût ou complexité d'exploitation | Repli PostgreSQL ; option auto-hébergée |
| API GitHub/ registres tiers | Non applicable en V1 | — |

### 24.2 Risques métier/techniques

| Risque | Impact | Atténuation |
|---|---|---|
| Contournement de modération | Élevé | Garde-fous serveur + tests T-04 à T-10, T-24 |
| Fuite de confidentiel via index ou logs | Élevé | Filtre logs, index public restreint, tests T-18, T-19 |
| Absence de modérateurs disponibles | Moyen | Alertes, remplaçants, SLA visibles, équipe nationale |
| Dérive des coûts (images, e-mail, search) | Moyen | Quotas, monitoring, estimation de coûts séparée |
| Non-conformité données personnelles / hébergement | Élevé | §16 du prompt : vérifier le droit togolais et l'autorité compétente **avant production** ; aucune conclusion juridique n'est formulée ici |
| Perte de données | Critique | Sauvegardes indépendantes + restauration testée (§21) |

### 24.3 Décisions ouvertes (hypothèses explicites)

| ID | Sujet | Hypothèse/proposition actuelle | Décision attendue |
|---|---|---|---|
| O-01 | Délais SLA (§17.4) | Valeurs proposées P-01 | Validation par l'équipe éditoriale |
| O-02 | RPO/RTO et rétentions (§21) | 24 h / 24 h ; 30+jours / 12 mois | Validation |
| O-03 | Sessions vs JWT (§15.2) | Cookie + table `sessions` | Validation formelle |
| O-04 | Moteur de recherche | Meilisearch derrière adaptateur | Choix final + hébergement |
| O-05 | Indexation des contenus `internal` | Repli PostgreSQL en V1 | Valider ou prévoir index privé |
| O-06 | Rate limiting storage | Redis ou table PostgreSQL | Choix |
| O-07 | Signalements anonymes | Compte requis en V1 | Accepter ou non l'anonymat |
| O-08 | Commentaires utilisateurs | Hors V1 | Confirmer |
| O-09 | Conflit d'intérêts « même organisation » | Pénalité au scoring + revue admin | Règle formelle |
| O-10 | Durée vérification structure | 24 mois (P-12) | Validation |
| O-11 | Workers : process séparé vs scheduler in-process | Process séparé recommandé | Validation déploiement |
| O-12 | Exposition 404 vs 403 pour archives interdites | 403 `FORBIDDEN_ARCHIVE` par défaut | Règle par ressource sensible |
| O-13 | Hébergement de l'API Node | Service avec processus persistant (ex. Fly.io, Render, VPS) | Choix + budget |
| O-14 | Conformité données / autorité togolais | Vérification obligatoire avant production | Désignation d'un responsable |

---

## 25. Checklist avant mise en production

- [ ] Toutes les décisions « à valider » (§6, §24) sont tranchées et datées.
- [ ] Migrations appliquées et rejouables sur une base vierge.
- [ ] Tests T-01 à T-28 exécutés et verts en CI sur l'environnement de recette.
- [ ] Aucun défaut bloquant (§22.3) ouvert.
- [ ] Double approbation vérifiée en conditions réelles (deux comptes distincts).
- [ ] Autopréférence d'approbation impossible, y compris pour superadmin.
- [ ] Aucune archive `restricted`/`confidential` accessible via `/search` public ou index.
- [ ] URL présignées : durée testée, refus après expiration, bucket R2 non public.
- [ ] CORS en liste blanche ; cookies `Secure`/`httpOnly` ; HTTPS forcé.
- [ ] Secrets hors Git ; rotation testée.
- [ ] Journal d'audit renseigné sur les actions sensibles ; aucun secret dans les logs.
- [ ] Sauvegarde de production configurée ; **au moins une restauration complète testée et documentée**.
- [ ] Healthchecks, alertes outbox et alertes sauvegarde actives.
- [ ] Estimation de coûts produite et validée.
- [ ] Vérification de conformité données personnelles / hébergement engagée (droit togolais, autorité compétente).
- [ ] Procédure d'incident et de rollback écrite ; contacts d'astreinte identifiés.
- [ ] Documentation API (`/api/v1`) à jour du code réel.

---

## 26. Glossaire technique

| Terme | Définition |
|---|---|
| **Archive (`archive_items`)** | Élément générique du catalogue (projet, document, équipement, événement, ressource) |
| **Sousmission (`submissions`)** | Enveloppe de travail d'une contribution soumise à modération |
| **Version (`content_versions`)** | Instantané versionné du contenu ; support des approbations |
| **Approbation** | Décision `approve` d'un modérateur sur une version précise |
| **Double approbation** | Deux approbations distinctes exigées pour les archives sensibles (`dual`) |
| **Affectation** | Lien actif entre un modérateur et un dossier (`review_assignments`) |
| **Recommandation** | Proposition automatique d'affectation (`assignment_recommendations`), non contraignante |
| **SLA de modération** | Délai cible de prise en charge/décision, calculé en jours ouvrés |
| **Jour ouvré** | Lun–ven hors `holidays` ; fuseau d'affichage `Africa/Lome`, stockage UTC |
| **Sensibilité** | Niveau de confidentialité intrinsèque : `public`, `internal`, `restricted`, `confidential` |
| **Visibilité** | Périmètre de lecture : `public`, `authenticated`, `organization`, `explicit_permissions` |
| **Statut éditorial** | Position dans le workflow de modération (machine à états §13.1) |
| **Statut officiel** | Degré de contrôle d'authenticité vis-à-vis d'une source officielle (§13.3) |
| **Vérification de structure** | Contrôle de l'existence/légitimité d'une organisation (§13.4) |
| **Outbox** | Table transactionnelle `outbox_events` alimentant les traitements asynchrones |
| **URL présignée** | URL d'upload/téléchargement temporaire générée par le backend ; jamais une autorisation permanente |
| **`access_class`** | Classe d'accès d'un fichier : `public`, `private`, `restricted`, `confidential` |
| **Repli (fallback)** | Mode dégradé (ex. recherche PostgreSQL quand le moteur est indisponible) |
| **IDOR** | Insecure Direct Object Reference : accès à une ressource par ID sans autorisation |
| **RPO / RTO** | Perte de données maximale admissible / délai de reprise cible |
| **Monolithe modulaire** | Application unique structurée en modules aux frontières strictes |

---

*Fin du document CDC-BACKEND-V1.0. Ce cahier des charges est une proposition destinée à la validation ; il ne doit pas démarrer l'implémentation tant que les décisions ouvertes (§24.3) et les propositions (§6) ne sont pas tranchées.*
