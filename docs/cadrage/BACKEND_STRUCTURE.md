# STRUCTURE TECHNIQUE BACKEND — V1

## Projet : Archives des FabLabs au Togo

| Métadonnée | Valeur |
|---|---|
| Référence | `BACKEND-STRUCTURE-V1.0` |
| Statut | Proposition technique — à valider avant implémentation |
| Date | 23 octobre 2026 |
| Documents sources | `CDC-BACKEND-V1.0`, `API-CONTRACT-V1.0`, `REVUE_COHERENCE_BACKEND_FRONTEND.md` |
| Stack cible | Node.js LTS, Express, JavaScript ESM, PostgreSQL, `pg` |
| Style | Monolithe modulaire, sans TypeScript |
| Langue du document | Français |

> Ce document décrit l'organisation du code, les frontières entre modules et l'ordre de construction du backend. Il ne contient pas de code applicatif. Il applique le contrat `API-CONTRACT-V1.0` et ne modifie pas les cahiers des charges source.

---

## 1. Principes directeurs

1. **Monolithe modulaire** : un seul processus HTTP et des workers séparés, mais des modules aux frontières explicites.
2. **JavaScript ESM uniquement** : pas de TypeScript ; les contrats sont documentés en JSDoc et vérifiés par `zod`.
3. **Dépendances à sens unique** : `routes → controllers → services → repositories/adapters`. Un repository ne connaît pas HTTP ; un service n'importe pas Express.
4. **SQL centralisé** : seuls les repositories exécutent des requêtes SQL, avec requêtes paramétrées.
5. **Autorisation centralisée** : les services appellent le module `permissions` ; aucune règle de permission n'est dupliquée dans les contrôleurs.
6. **Transactions explicites** : chaque cas d'usage en écriture ouvre une transaction PostgreSQL et y inclut les changements métier, l'audit et l'événement outbox.
7. **Source de vérité unique** : PostgreSQL. La recherche, les e-mails et les notifications sont des projections asynchrones.
8. **Erreurs typées** : le registre du contrat API est la seule source des codes d'erreur exposés.
9. **Configuration fail-fast** : le serveur refuse de démarrer si une variable critique manque ou est invalide.
10. **Contrat avant code** : une route n'est implémentée que si son DTO, ses erreurs, ses permissions et ses tests de contrat sont définis.

---

## 2. Arborescence cible

```text
src/
  app.js
  server.js

  config/
    env.js
    constants.js
    security.js

  db/
    pool.js
    transaction.js
    migrator.js
    seed.js
    migrations/
      0001_extensions_and_types.sql
      0002_identity.sql
      0003_sessions_and_tokens.sql
      0004_organizations.sql
      0005_catalog.sql
      0006_submissions.sql
      0007_moderation.sql
      0008_official_and_publication.sql
      0009_reports_and_reexaminations.sql
      0010_notifications_outbox_audit.sql
      0011_retention.sql
      0012_technical_security_tables.sql

  http/
    routes/
      v1/
        index.js
        auth.routes.js
        me.routes.js
        organizations.routes.js
        verification.routes.js
        archives.routes.js
        submissions.routes.js
        moderation.routes.js
        files.routes.js
        search.routes.js
        notifications.routes.js
        reports.routes.js
        admin.routes.js
        health.routes.js
    controllers/
    middlewares/
      requestId.js
      logger.js
      securityHeaders.js
      cors.js
      bodyLimit.js
      session.js
      csrf.js
      rateLimit.js
      idempotency.js
      validate.js
      errorHandler.js
      notFound.js
    validators/
    serializers/

  modules/
    auth/
    users/
    organizations/
    verification/
    archives/
      specializations/
        projects/
        documents/
        equipment/
        events/
    submissions/
    moderation/
    permissions/
    files/
    search/
    notifications/
    reports/
    audit/
    outbox/
    retention/
    stats/
    admin/

  adapters/
    storage/
      r2-storage.adapter.js
    images/
      cloudinary.adapter.js
    email/
      email.adapter.js
    search/
      meilisearch.adapter.js
      postgres-search.adapter.js

  workers/
    outbox-dispatcher.js
    email.worker.js
    search.worker.js
    assignment-recommender.worker.js
    sla-ticker.worker.js
    session-purge.worker.js
    file-verify.worker.js
    retention.worker.js
    search-consistency.worker.js

  shared/
    errors/
      app-error.js
      error-registry.js
    utils/
      dates.js
      pagination.js
      ids.js
      redaction.js
    policies/
      visibility.js
      sensitivity.js
    events/
      event-types.js

tests/
  unit/
  integration/
  contract/
  security/
  fixtures/
```

### Règles d'arborescence

- Un module expose son API interne via `index.js` ; les autres modules n'importent jamais ses fichiers profonds.
- Les fichiers `*.routes.js` ne contiennent que le câblage route → middlewares → contrôleur.
- Les `serializers` transforment les objets métier en DTO ; ils ne contiennent pas de règle d'accès.
- Les `validators` décrivent les schémas `zod` des corps, query strings et paramètres.
- Les tests de contrat reprennent les cas du §9 de `API-CONTRACT-V1.0`.

---

## 3. Rôle des couches

| Couche | Responsabilité | Interdictions |
|---|---|---|
| Route | Déclarer la méthode, le chemin et la chaîne de middlewares | Logique métier, SQL |
| Middleware | Contexte de requête, session, CSRF, rate limit, validation, idempotence | Décision métier complexe |
| Contrôleur | Appeler un cas d'usage, choisir le statut HTTP, sérialiser | SQL, règles de permission |
| Service | Orchestrer le cas d'usage, la transaction, les autorisations et les événements | Accès direct à `req`/`res` |
| Policy | Vérifier les règles contextuelles (visibilité, sensibilité, affectation, conflit) | Accès SQL direct |
| Repository | Lire/écrire PostgreSQL, mapper `snake_case` → `camelCase` | Décision métier, HTTP |
| Adaptateur | Isoler R2, Cloudinary, e-mail, Meilisearch | Règles métier |
| Worker | Consommer l'outbox ou exécuter une tâche planifiée | Réponse HTTP synchrone |

### Frontière d'un module

Chaque module contient, selon son besoin :

```text
modules/<module>/
  <module>.service.js        # cas d'usage
  <module>.repository.js     # SQL
  <module>.policy.js         # règles contextuelles du module
  <module>.schemas.js        # validation zod, si la validation est locale
  <module>.errors.js         # erreurs métier internes, mappées vers le registre
  <module>.events.js         # types d'événements outbox émis
  index.js                   # exports publics du module
```

---

## 4. Pipeline d'une requête

Ordre recommandé des middlewares :

1. `requestId` : génère ou reprend `X-Request-Id`, l'attache à `req` et à la réponse.
2. `logger` : journal JSON corrélé au `requestId`.
3. `securityHeaders` et `cors` : en-têtes de sécurité, liste blanche d'origines.
4. `bodyLimit` : limite de taille JSON et multipart selon la route.
5. `session` : lecture du cookie opaque, chargement de la session et de l'utilisateur.
6. `csrf` : pour `POST`, `PATCH`, `PUT`, `DELETE`, vérification du double-submit.
7. `rateLimit` : limite par route et par identité (IP ou compte).
8. `authorizeRoute` : permission candidate de la route, avant validation coûteuse.
9. `validate` : validation `zod` du corps, de la query et des paramètres.
10. `idempotency` : sur les routes concernées, rejeu ou réservation de clé.
11. Contrôleur → service → transaction → repository/adaptateur.
12. `serializer` : enveloppe `{ data, meta }`.
13. `errorHandler` : enveloppe `{ error }`, journalisation, aucun détail interne.

Les routes publiques sautent les étapes 5, 6, 8 et 10 lorsque non applicables. Le service refait toujours les contrôles contextuels : le middleware ne remplace pas l'autorisation métier.

---

## 5. Authentification, session et CSRF

### 5.1 Sessions

- Session côté serveur, identifiant opaque aléatoire ; seul un hachage est stocké dans `sessions`.
- Cookie `httpOnly; Secure; SameSite=Lax; Path=/`, jamais lisible par JavaScript.
- Rotation de l'identifiant à la connexion, à la déconnexion et après changement de mot de passe.
- Révocation individuelle et globale ; les sessions expirées sont purgées par un worker.
- Aucun JWT en V1.

### 5.2 DTO de session

`GET /auth/session` est construit par un service dédié :

```text
SessionService.getSession(sessionId)
  → UserService.getIdentity(userId)
  → AuthorizationService.getEffectivePermissions(userId, now)
  → OrganizationService.getMemberships(userId)
  → CsrfService.issueToken(sessionId)
```

Les permissions retournées sont effectives, filtrées par portée et validité temporelle. Le frontend ne les dérive jamais des rôles.

### 5.3 CSRF

- `GET /auth/csrf` émet un jeton lié à la session et pose un cookie `csrf` non `httpOnly`.
- Toute mutation exige `X-CSRF-Token`.
- Le service compare le jeton d'en-tête, le cookie et la valeur de session.
- Un échec retourne `403 CSRF_INVALID`.

### 5.4 Mots de passe et jetons

- Hachage `argon2id`.
- Jetons de vérification e-mail et de réinitialisation stockés hachés dans `auth_tokens`, à usage unique et expirables.
- Réponses génériques pour éviter l'énumération des comptes.

---

## 6. Autorisation

Le module `permissions` expose une interface unique :

```text
AuthorizationService.can(actor, permissionCode, context) → boolean
AuthorizationService.assert(actor, permissionCode, context) → void | AppError
AuthorizationService.getEffectivePermissions(actor, now) → PermissionGrant[]
AuthorizationService.getVisibilityScope(actor, resource) → scope
```

### Contexte minimal

```text
{
  resourceType,
  resourceId,
  sensitivity,
  visibility,
  editorialStatus,
  organizationId,
  assignmentId,
  submitterId,
  contributorIds,
  officialStatus
}
```

### Règles

- `can` combine rôle candidat, portée, appartenance, affectation, sensibilité, visibilité, statut et conflit d'intérêts.
- Une absence de permission sur une ressource sensible produit `404 NOT_FOUND` lorsque la politique anti-oracle l'exige.
- Chaque refus sur une opération sensible écrit une ligne `audit_logs` avec `result = 'denied'`.
- Les permissions de publication, d'audit et d'administration critique sont explicites, jamais déduites d'un rôle générique.

---

## 7. Transactions, concurrence et idempotence

### 7.1 Transaction par cas d'usage

Une transaction est ouverte par les services en écriture, jamais par un contrôleur. Elle inclut :

1. lecture et verrouillage de la ressource ;
2. vérification de la transition et des permissions ;
3. écriture métier ;
4. écriture de l'historique et de l'audit ;
5. insertion de l'événement outbox ;
6. consommation de la clé d'idempotence, si applicable ;
7. validation et commit.

### 7.2 Verrouillage

- Décisions et publication : `SELECT ... FOR UPDATE` sur la soumission et la version courante.
- Approbations : contrainte unique sur `(submission_id, content_version_id, approver_id)` et contrôle de version avant insertion.
- Affectations : contrainte d'unicité sur une affectation active par dossier et par modérateur.
- Idempotence : contrainte unique sur `(scope, key_hash, actor_id)`.

### 7.3 Idempotence

Le contrat API impose `Idempotency-Key` sur plusieurs routes. Le CDC ne liste pas de table dédiée : la structure ajoute **`idempotency_keys`** comme table technique.

Colonnes minimales :

```text
id, scope, key_hash, actor_id, request_hash,
status ('in_progress' | 'completed'), response_status,
response_body, created_at, expires_at
```

- Réservation atomique avant traitement.
- Rejeu de la réponse si même clé, même acteur, même empreinte de requête.
- `409 IDEMPOTENCY_CONFLICT` si l'empreinte diffère.
- Purge après 24 heures par le worker de rétention ou un job dédié.

### 7.4 Rate limiting

Décision V1 : stockage partagé en PostgreSQL, mémoire uniquement en test et développement.

La table technique **`rate_limit_counters`** contient au minimum :

```text
id, scope ('ip' | 'account' | 'route'), key_hash,
window_start, window_end, counter, locked_until, updated_at
```

- Incrément atomique avec `INSERT ... ON CONFLICT ... DO UPDATE`.
- Fenêtre glissante ou fixe selon la surface, documentée par route.
- Purge 24 heures après `window_end`.
- Les seuils sont définis dans `config/security.js` et surchargeables par environnement.
- `429 RATE_LIMITED` avec `Retry-After`.

### 7.5 Outbox

- Écriture dans `outbox_events` au sein de la même transaction que le changement métier.
- Un dispatcher réclame les événements avec `FOR UPDATE SKIP LOCKED`.
- Les handlers sont idempotents ; les échecs sont réessayés avec backoff et compteur d'échecs.
- Les événements ne contiennent jamais de secret ni de donnée confidentielle en clair.

---

## 8. Modèle de données et migrations

### 8.1 Conventions

- UUID via `gen_random_uuid()` pour les entités métier ; `bigserial` pour `audit_logs`.
- `timestamptz` en UTC ; `created_at`, `updated_at`.
- `snake_case` en base ; mapping `camelCase` dans les repositories.
- `CHECK` pour les statuts et énumérations évolutives ; type `lang_code` pour `fr`/`en`.
- Suppression logique par `deleted_at` ou statut d'archivage ; pas de suppression physique hors rétention.
- Clés étrangères en `RESTRICT` par défaut ; pas de `CASCADE` sur les entités auditables.
- Index sur toutes les clés étrangères, les files de travail, les filtres publics et les recherches paginées.

### 8.2 Ordre des migrations

| Migration | Contenu |
|---|---|
| `0001_extensions_and_types.sql` | `pgcrypto`, types `lang_code`, helpers `updated_at` |
| `0002_identity.sql` | `users`, `profiles`, `roles`, `permissions`, `user_roles`, `role_permissions` |
| `0003_sessions_and_tokens.sql` | `sessions`, `auth_tokens` |
| `0004_organizations.sql` | `regions`, `locations`, `organizations`, `organization_translations`, `organization_memberships`, `organization_verification_cases`, `verification_evidence` |
| `0005_catalog.sql` | `archive_items`, traductions, `files`, `archive_item_files`, `projects`, `project_contributors`, `documents`, `equipment_models`, `equipment_units`, `events` |
| `0006_submissions.sql` | `submissions`, `content_versions`, `review_decisions`, `submission_state_history` |
| `0007_moderation.sql` | `review_assignments`, `assignment_recommendations`, `moderator_assignments`, `moderator_availability`, `moderation_sla_policies`, `holidays` |
| `0008_official_and_publication.sql` | `official_source_records`, `publication_authorizations` |
| `0009_reports_and_reexaminations.sql` | `content_reports`, `reexamination_requests` |
| `0010_notifications_outbox_audit.sql` | `notifications`, `notification_preferences`, `outbox_events`, `audit_logs` |
| `0011_retention.sql` | `retention_policies`, `retention_jobs` |
| `0012_technical_security_tables.sql` | `idempotency_keys`, `rate_limit_counters` |

### 8.3 Données de référence

- Rôles et permissions du contrat.
- Régions du Togo.
- Politiques SLA initiales et jours fériés.
- Politiques de rétention validées.
- Types de signalement et de justificatif.

Les données de référence sont insérées par migration ou par un seed idempotent, jamais par l'application au démarrage en production.

### 8.4 Index critiques

- `sessions(token_hash)`, `sessions(user_id, revoked_at)`.
- `auth_tokens(token_hash, purpose, expires_at)`.
- `organizations(slug)`, `organization_memberships(organization_id, user_id)`.
- `archive_items(editorial_status, visibility, sensitivity, type)`.
- `archive_item_translations(archive_item_id, lang)`.
- `submissions(status, submitted_at)`, `review_assignments(moderator_id, status)`.
- `outbox_events(status, available_at)`.
- `notifications(user_id, read_at, created_at)`.
- `idempotency_keys(expires_at)`.
- `rate_limit_counters(window_end)` et clé unique `(scope, key_hash)`.

---

## 9. Modules et responsabilités

| Module | Services | Repositories | Événements émis |
|---|---|---|---|
| `auth` | `AuthService`, `SessionService`, `CsrfService`, `PasswordService` | `UserRepository`, `SessionRepository`, `AuthTokenRepository` | `email.verification`, `email.reset`, `notification.security` |
| `users` | `UserService`, `ProfileService`, `NotificationPreferenceService` | `UserRepository`, `ProfileRepository` | `user.updated` |
| `organizations` | `OrganizationService`, `MembershipService`, `LocationService` | `OrganizationRepository`, `MembershipRepository`, `LocationRepository` | `organization.updated`, `membership.changed` |
| `verification` | `VerificationService`, `EvidenceService` | `VerificationCaseRepository`, `VerificationEvidenceRepository` | `verification.decided`, `notification.verification` |
| `archives` | `ArchiveService`, `TranslationService`, `VisibilityService` | `ArchiveRepository`, `ArchiveTranslationRepository`, `ArchiveFileRepository` | `archive.updated`, `search.reindex` |
| `submissions` | `SubmissionService`, `VersionService`, `DecisionService`, `PublicationService` | `SubmissionRepository`, `ContentVersionRepository`, `ReviewDecisionRepository`, `StateHistoryRepository` | `assignment.recommend`, `submission.state_changed`, `notification.submission` |
| `moderation` | `AssignmentService`, `AssignmentRecommender`, `AvailabilityService`, `SlaService` | `ReviewAssignmentRepository`, `AssignmentRecommendationRepository`, `ModeratorAssignmentRepository`, `ModeratorAvailabilityRepository` | `notification.assignment`, `sla.alert` |
| `permissions` | `AuthorizationService`, `RoleService`, `PermissionCatalogService` | `RoleRepository`, `UserRoleRepository`, `PermissionRepository` | `audit.permission_changed` |
| `files` | `FileService`, `UploadIntentService`, `FileVerificationService` | `FileRepository` | `file.scan_requested`, `file.verified`, `notification.file` |
| `search` | `SearchService`, `IndexService` | `SearchRepository` (lecture de repli) | `search.reindex`, `search.consistency_check` |
| `notifications` | `NotificationService`, `EmailService` | `NotificationRepository` | `email.send` |
| `reports` | `ReportService`, `ReexaminationService` | `ReportRepository`, `ReexaminationRepository` | `notification.report`, `notification.reexamination` |
| `audit` | `AuditService` | `AuditLogRepository` | — |
| `outbox` | `OutboxService`, `OutboxDispatcher` | `OutboxRepository` | — |
| `retention` | `RetentionService` | `RetentionPolicyRepository`, `RetentionJobRepository` | `retention.completed` |
| `stats` | `PublicStatsService`, `AdminStatsService` | `StatsRepository` | — |
| `admin` | `AdminUserService`, `AdminOpsService` | réutilise les repositories concernés | `audit.admin_operation` |

### Dépendances autorisées

- `auth` → `users`, `audit`, `outbox`, `notifications`.
- `organizations` → `verification`, `permissions`, `audit`.
- `submissions` → `archives`, `moderation`, `permissions`, `audit`, `outbox`.
- `moderation` → `permissions`, `users`, `audit`, `outbox`.
- `files` → `adapters/storage`, `adapters/images`, `audit`, `outbox`.
- `admin` → services publics des modules concernés, jamais leurs repositories.

Aucune dépendance circulaire. En cas de besoin croisé, passer par un événement outbox ou par une interface de service exposée par `index.js`.

---

## 10. Catalogue de routes et découpage

| Préfixe | Module | Contrôleur principal |
|---|---|---|
| `/auth` | `auth` | `AuthController`, `SessionController` |
| `/me` | `users` | `MeController`, `PreferencesController` |
| `/users` | `users` | `PublicUserController` |
| `/organizations` | `organizations` | `OrganizationController`, `MembershipController` |
| `/verification-cases` | `verification` | `VerificationController` |
| `/archives`, `/projects`, `/documents`, `/equipment`, `/events` | `archives` | `CatalogController` et contrôleurs de spécialisation |
| `/submissions` | `submissions` | `SubmissionController`, `DecisionController`, `PublicationController` |
| `/moderation`, `/moderators` | `moderation` | `QueueController`, `AssignmentController`, `AvailabilityController` |
| `/files` | `files` | `FileController`, `DownloadController` |
| `/search`, `/map`, `/stats` | `search`, `archives`, `stats` | `SearchController`, `MapController`, `StatsController` |
| `/notifications` | `notifications` | `NotificationController` |
| `/content-reports`, `/reexaminations` | `reports` | `ReportController`, `ReexaminationController` |
| `/admin` | `admin` | `AdminUsersController`, `AdminAuditController`, `AdminOpsController` |
| `/health`, `/ready` | `admin` | `HealthController` |

Les routes sont montées sous `/api/v1` sauf `/health` et `/ready`.

---

## 11. Fichiers et stockage

### 11.1 Séparation des responsabilités

- `UploadIntentService` décide du fournisseur, de la classe d'accès et du type autorisé.
- `StorageAdapter` gère R2 : URL présignée `PUT`, `HeadObject`, suppression.
- `ImageAdapter` gère Cloudinary : signature, validation de l'upload, suppression.
- `FileVerificationService` vérifie taille, type réel, SHA-256, statut de scan.
- Le client ne choisit jamais `accessClass`, `purpose` ni `provider`.

### 11.2 Publication

Un fichier est publiable si :

- `scanStatus = 'clean'` ;
- `accessClass` compatible avec la visibilité de l'archive ;
- droits de diffusion présents ;
- version approuvée.

Les fichiers non publics ne sont jamais servis par une URL Cloudinary publique.

### 11.3 Téléchargement

- `GET /files/:id/download` vérifie la permission et la classe d'accès.
- Retourne une URL signée courte ou un flux proxy.
- Un refus sur un fichier sensible retourne `404 NOT_FOUND`.
- Téléchargement confidentiel audité.

---

## 12. Notifications et e-mails

- Les notifications in-app sont écrites en base et exposées par `/notifications`.
- Les e-mails passent par l'outbox ; jamais d'envoi SMTP synchrone depuis un contrôleur.
- Langue : `preferredLang` du compte, repli `fr`.
- Les notifications `security` et `account` ne peuvent pas être désactivées.
- Les notifications in-app sont toujours actives ; les préférences portent sur le canal e-mail des catégories non critiques.
- Les préférences sont stockées dans `notification_preferences`.
- Chaque envoi est idempotent grâce à une clé d'événement et à un historique de livraison.

---

## 13. Recherche

- Meilisearch est un index secondaire ; PostgreSQL reste la source de vérité.
- L'indexation est alimentée par l'outbox (`search.reindex`).
- Le mode dégradé utilise l'adaptateur PostgreSQL.
- Les résultats sont filtrés selon la visibilité et la sensibilité avant sérialisation.
- Les champs indexés et les filtres autorisés sont définis par une liste blanche.
- La réindexation complète est une opération admin auditée.

---

## 14. Audit et journalisation

### 14.1 Audit métier

`audit_logs` enregistre au minimum :

```text
actor_id, action, entity_type, entity_id,
result ('success' | 'denied' | 'failure'),
request_id, ip, user_agent,
details (minimal, sans secret), created_at
```

Sont audités : connexions sensibles, décisions, publications, suspensions, affectations, changements de rôles, accès explicites à des contenus confidentiels, opérations de rétention, restaurations et refus sensibles.

### 14.2 Journalisation technique

- `pino` en JSON.
- `requestId` dans chaque ligne.
- Redaction des cookies, jetons, mots de passe, clés et données personnelles sensibles.
- Aucun corps de requête complet en production.
- Niveaux : `debug` en développement, `info` en production, `error` pour les 5xx.

### 14.3 Santé

- `/health` : processus, PostgreSQL, outbox lag, état recherche.
- `/ready` : capacité à servir le trafic.
- Aucun secret ni détail d'infrastructure dans les réponses.
- `/admin/backups/status` ne retourne que des états et des horodatages.

---

## 15. Workers et tâches planifiées

| Worker | Déclenchement | Responsabilité |
|---|---|---|
| `outbox-dispatcher` | continu | réclamer et router les événements |
| `email.worker` | événement | envoyer les e-mails et tracer les livraisons |
| `search.worker` | événement | indexer ou désindexer |
| `assignment-recommender` | soumission | calculer les recommandations d'affectation |
| `sla-ticker` | planifié | calculer les échéances et états SLA |
| `session-purge` | planifié | supprimer les sessions expirées |
| `file-verify` | événement | vérifier les objets et lancer les scans |
| `retention.worker` | planifié | purger, anonymiser, archiver selon politique |
| `search-consistency` | planifié | détecter les écarts index/base |

Règles :

- Un worker doit être idempotent et reprenable.
- Les tâches planifiées utilisent un verrou PostgreSQL pour éviter les exécutions concurrentes.
- Les échecs sont journalisés avec `eventId`, `attempt`, `nextAttemptAt`.
- Un événement définitivement en échec reste visible dans `/admin/outbox`.

---

## 16. Validation et erreurs

### 16.1 Validation

- `zod` pour les corps, query strings et paramètres.
- Les schémas sont colocalisés dans les modules ou dans `http/validators`.
- Les erreurs sont converties en `VALIDATION_ERROR` avec `details[].field` et `details[].issue`.
- Les champs inconnus sont refusés par défaut sur les écritures.
- Les listes blanches de tri et de filtres sont explicites par route.

### 16.2 Erreurs

- `AppError` porte `code`, `status`, `message`, `details`, `expose`.
- `error-registry.js` reprend exactement les codes du contrat API.
- Le gestionnaire global ne renvoie jamais de stack trace, de SQL ni de secret.
- Les erreurs inconnues deviennent `INTERNAL_ERROR` avec `requestId`.
- Les erreurs métier sont journalisées sans données sensibles ; les 5xx sont journalisées avec la stack côté serveur uniquement.

---

## 17. Tests

### 17.1 Niveaux

| Niveau | Contenu | Dépendances |
|---|---|---|
| Unitaire | services, policies, machines à états, calculs SLA, mapping d'erreurs | repositories et adaptateurs simulés |
| Intégration | repositories, transactions, contraintes SQL, migrations | PostgreSQL de test |
| Contrat | routes, DTO, statuts HTTP, enveloppes, codes d'erreur | application réelle + base de test |
| Sécurité | CSRF, sessions, IDOR, 403/404, auto-approbation, double approbation | application réelle |
| Workers | idempotence, reprise, verrouillage, backoff | base de test |

### 17.2 Règles

- Chaque route du contrat a au moins un test de succès et un test d'erreur.
- Les tests de contrat reprennent la checklist du §9 de `API-CONTRACT-V1.0`.
- Les tests de migration partent d'une base vide et appliquent toutes les migrations.
- Les tests de concurrence couvrent les décisions simultanées et les doubles approbations.
- L'horloge est injectable pour les tests de session, de jeton et de SLA.
- Les fixtures ne contiennent jamais de données personnelles réelles.

### 17.3 Commandes cibles

```text
npm run lint
npm run test:unit
npm run test:integration
npm run test:contract
npm run test:security
npm run test
```

Les noms exacts seront fixés lors de l'initialisation du projet.

---

## 18. Ordre d'implémentation

### Tranche 0 — Socle

- Initialisation Node.js ESM, Express, ESLint, Prettier.
- Configuration `env`, pool PostgreSQL, migrator, `/health` et `/ready`.
- `requestId`, journalisation, gestionnaire d'erreurs, enveloppes.
- Première migration et base de test.

### Tranche 1 — Identité et session

- `users`, `profiles`, `roles`, `permissions`.
- Inscription, vérification e-mail, connexion, déconnexion, mot de passe.
- Sessions, CSRF, `GET /auth/session`, `GET /auth/csrf`.
- Audit de connexion et rate limiting de base.

### Tranche 2 — Organisations et vérification

- Annuaire public, traductions, memberships.
- Dossiers de vérification, justificatifs, décisions.
- `GET /me/organizations`.

### Tranche 3 — Catalogue public

- Archives et spécialisations, traductions.
- Recherche, carte, statistiques publiques.
- Upload R2 et lecture publique.

### Tranche 4 — Contribution et modération

- Brouillons, soumissions, versions, corrections.
- Machine à états, décisions, double approbation, publication.
- Affectations, recommandations, file de modération, SLA.

### Tranche 5 — Fonctions transverses

- Notifications, préférences, e-mails.
- Signalements et réexamens.
- Fichiers Cloudinary, quarantaine et téléchargements sensibles.

### Tranche 6 — Administration et exploitation

- Rôles, audit, outbox, sauvegardes.
- Rétention, réindexation, supervision.
- Tests de sécurité et de contrat complets.

Chaque tranche se termine par : lint, tests unitaires, tests d'intégration, tests de contrat des routes livrées et mise à jour du journal de versions.

---

## 19. Décisions V1 et impacts structurels

| Décision | Impact dans cette structure |
|---|---|
| D-V1-01 Domaines et cookies | `securityHeaders`, `cors`, cookie host-only, jeton CSRF JSON + cookie |
| D-V1-02 Rate limiting | table `rate_limit_counters`, middleware `rateLimit`, purge dédiée |
| D-V1-03 Signalements/réexamens | module `reports` complet ; pages réexamen hors V1 frontend |
| D-V1-04 Préférences de notification | table `notification_preferences`, DTO e-mail uniquement |
| D-V1-05 Cloudinary signé | `ImageAdapter` signe et revalide ; aucun preset unsigned |
| D-V1-06 `audit.read` admin | habilitation explicite, contrôle dans `permissions`, audit des accès |
| D-V1-07 `isMajorChange` | service de diff canonique dans `submissions`, invalidation des approbations |
| D-V1-08 Rétention | migrations, `retention_policies`, worker et jobs audités |

### Tables techniques ajoutées au CDC

1. **`idempotency_keys`** : nécessaire au contrat d'idempotence.
2. **`rate_limit_counters`** : nécessaire au rate limiting partagé.
3. **`notification_preferences`** : nécessaire aux préférences de notification.

Ces trois tables sont des ajouts structurels explicites au dictionnaire du CDC backend.

---

## 20. Définition de « prêt à implémenter »

Une route est prête lorsque :

- son DTO de requête et de réponse est dans le contrat ;
- ses permissions et règles contextuelles sont écrites ;
- ses codes d'erreur sont dans le registre ;
- sa transaction et ses effets outbox sont identifiés ;
- ses tests de contrat et de sécurité sont listés ;
- les décisions ouvertes qui la concernent sont tranchées.

---

## 21. Journal des versions

| Version | Date | Nature |
|---|---|---|
| 0.1 | 23/10/2026 | Création de la structure backend à partir du CDC, du contrat API et de la revue de cohérence |
| 0.2 | 23/10/2026 | Intégration des décisions V1 et des tables techniques `idempotency_keys`, `rate_limit_counters`, `notification_preferences` |

---

*Fin du document `BACKEND-STRUCTURE-V1.0`. Toute modification de structure doit rester compatible avec `API-CONTRACT-V1.0` ou donner lieu à une nouvelle version du contrat.*
