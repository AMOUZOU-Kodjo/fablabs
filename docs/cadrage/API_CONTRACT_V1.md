# CONTRAT API REST — V1

## Projet : Archives des FabLabs au Togo

| Métadonnée | Valeur |
|---|---|
| Référence | `API-CONTRACT-V1.0` |
| Statut | Contrat V1 — 8 décisions V1 retenues ; autres propositions à valider |
| Date | 23 octobre 2026 |
| Documents sources | `CDC-BACKEND-V1.0`, `CDC-FRONTEND-V1.0`, `REVUE_COHERENCE_BACKEND_FRONTEND.md` |
| Stack cible | Node.js, Express, JavaScript ESM, PostgreSQL, React |
| Base d'URL | `/api/v1` |
| Langue du document | Français |

> Ce document ne contient pas de code applicatif. Il fixe le contrat d'interface entre le backend et le frontend. Les décisions **D-V1-01 à D-V1-08** sont retenues pour la V1 ; les autres points marqués **« décision proposée »** restent à confirmer avant implémentation complète. Les documents source ne sont pas modifiés par ce fichier.

---

## 1. Conventions générales

### 1.1 Base, versionnement et format

- Base : `/api/v1`.
- Toutes les routes du catalogue sont relatives à cette base.
- Sauf mention contraire : `Content-Type: application/json; charset=utf-8`.
- Les identifiants exposés sont des UUID.
- Les noms de champs JSON sont en `camelCase`. Les colonnes PostgreSQL restent en `snake_case` et sont mappées dans les repositories.
- Les dates et instants sont échangés en **ISO 8601 UTC** (`2026-10-23T12:00:00Z`). L'affichage métier se fait en `Africa/Lome`.
- Les montants utilisent un champ `amount` et un champ `currency` ISO 4217.

### 1.2 Enveloppe de succès

```json
{
  "data": {},
  "meta": {
    "requestId": "0b7a9c4e-...",
    "page": 1,
    "pageSize": 25,
    "total": 130,
    "totalPages": 6
  }
}
```

- `meta` est facultatif pour les réponses unitaires.
- `meta.requestId` est toujours présent.
- `204 No Content` ne comporte pas de corps.
- `201 Created` retourne la ressource créée et, si applicable, l'en-tête `Location`.

### 1.3 Enveloppe d'erreur

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Les données envoyées sont invalides.",
    "details": [
      { "field": "email", "issue": "invalid_format" }
    ],
    "requestId": "0b7a9c4e-..."
  }
}
```

- `message` est un message utilisateur sûr, localisé si `Accept-Language` est supporté.
- `details` ne contient jamais de secret, de SQL, de stack trace ni de contenu confidentiel.
- `requestId` permet la corrélation avec `audit_logs`.
- Pour `429`, ajouter l'en-tête `Retry-After` (secondes).
- Pour les erreurs d'idempotence, ajouter `details[].issue = "idempotency_conflict"`.

### 1.4 Pagination

- Paramètres : `page` (défaut `1`, minimum `1`) et `pageSize` (défaut `25`, maximum `100`).
- `meta` contient `page`, `pageSize`, `total`, `totalPages`.
- Les listes sans pagination explicite (ex. résultats de carte) le précisent dans leur section.
- Le tri par défaut est documenté par route.

### 1.5 Tri et filtres

- Tri : `sort=field:asc|desc`. Un seul champ de tri en V1.
- Les champs triables et filtrables sont **liste blanche par route** ; tout autre champ produit `VALIDATION_ERROR`.
- Les filtres sont passés en query string et documentés par route.
- Les filtres de recherche sont combinables avec `page` et `pageSize`.

### 1.6 Idempotence

- En-tête : `Idempotency-Key` (UUID ou chaîne opaque de 16 à 128 caractères).
- Routes concernées : `POST /submissions`, `POST /submissions/:id/decisions`, `POST /submissions/:id/assignments`, `POST /submissions/:id/publish`, `POST /verification-cases/:id/decision`, `POST /files/upload-intents`, `POST /content-reports`.
- Conservation de la clé : 24 heures.
- Même clé + même corps + même utilisateur → rejeu de la réponse initiale.
- Même clé + corps différent → `409 IDEMPOTENCY_CONFLICT`.
- Clé absente sur une route concernée → `400 VALIDATION_ERROR`.

### 1.7 Langue

- En-tête : `Accept-Language: fr` ou `en` (défaut `fr`).
- Les contenus traduits appliquent le repli : langue demandée → `fr` → première traduction disponible.
- Les réponses de contenu exposent `meta.resolvedLang` et `meta.translationFallback` (`true`/`false`).
- Les messages d'erreur sont localisés côté serveur ou traduits côté client à partir du code. **Décision proposée** : le code est la source de vérité ; le frontend traduit les codes connus et n'affiche `message` qu'en dernier recours.
- Les e-mails utilisent la langue `preferredLang` du compte, avec repli `fr`.

### 1.8 Sécurité des échanges

**Décision V1 — domaines et cookies (D-V1-01) :**

- Frontend et API partagent le même domaine enregistrable en production et en recette (ex. `archives.example.tg` et `api.archives.example.tg`).
- Le cookie de session est `httpOnly; Secure; SameSite=Lax; Path=/`, sans attribut `Domain` (cookie host-only sur l'API). Il n'est jamais lu par JavaScript.
- Durée de session : 7 jours glissants avec rafraîchissement, expiration absolue 30 jours.
- CORS : liste blanche d'origines exactes par environnement, `credentials: true`, jamais `*`.
- **CSRF** : double-submit.
  - `GET /auth/csrf` et `GET /auth/session` retournent `csrfToken` dans le JSON et posent un cookie `csrf` non `httpOnly`.
  - Le frontend utilise le jeton reçu en JSON, y compris lorsque le cookie d'API est sur un sous-domaine non lisible par JavaScript.
  - Toute requête `POST`, `PATCH`, `PUT`, `DELETE` doit envoyer `X-CSRF-Token` égal au cookie `csrf`.
  - En cas d'absence ou d'incohérence : `403 CSRF_INVALID`.
- **Preview Deployments** : proxy same-origin `/api/*` vers l'API via une Pages Function, ou domaine preview personnalisé ajouté à la liste CORS. `SameSite=None` est interdit en V1.
- En-têtes de sécurité : CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`.
- Toute réponse porte `X-Request-Id`.

**Décision V1 — rate limiting (D-V1-02) :**

| Surface | Limite |
|---|---|
| `POST /auth/login` par compte | 10 échecs / 15 min, puis verrou 15 min + notification |
| `POST /auth/login` par IP | 30 échecs / 15 min |
| `POST /auth/register` par IP | 5 / h |
| `POST /auth/forgot-password` par IP et par compte | 3 / h |
| `POST /files/upload-intents` par compte | 30 / h |

- Stockage V1 : table PostgreSQL `rate_limit_counters` (mémoire uniquement en test et développement).
- Réponses `429 RATE_LIMITED` avec `Retry-After`.
- Les compteurs sont purgés 24 h après la fin de leur fenêtre.

### 1.9 Règle d'accès et de divulgation (décision proposée)

| Situation | Réponse |
|---|---|
| Session absente sur route protégée | `401 UNAUTHENTICATED` |
| E-mail non vérifié sur écriture | `403 AUTH_EMAIL_NOT_VERIFIED` |
| Compte suspendu | `403 ACCOUNT_SUSPENDED` |
| Permission insuffisante sur ressource dont l'existence est publique | `403 PERMISSION_DENIED` ou `403 FORBIDDEN_ARCHIVE` selon la route |
| Archive `restricted` ou `confidential` non accessible | `404 NOT_FOUND` (anti-oracle) |
| Fichier privé/confidentiel non accessible | `404 NOT_FOUND` |
| Dossier de vérification ou justificatif non accessible | `404 NOT_FOUND` |
| Route d'administration non autorisée | `403 PERMISSION_DENIED` |
| Ressource inexistante | `404 NOT_FOUND` |

Les tests d'énumération doivent vérifier qu'un UUID valide mais non autorisé ne révèle pas l'existence d'une archive sensible.

---

## 2. Rôles, permissions et session

### 2.1 Rôles

| Code | Description |
|---|---|
| `member` | Membre/contributeur avec e-mail vérifié |
| `org_representative` | Représentant d'une structure vérifiée, portée `organization` |
| `moderator_specialized` | Modérateur affecté, périmètre régions/catégories/sensibilité |
| `national_team` | Équipe nationale principale, périmètre défini par habilitation |
| `national_replacement` | Remplaçant national, uniquement le périmètre explicitement accordé |
| `admin` | Administration technique/éditoriale, pas d'accès automatique au confidentiel |
| `superadmin` | Opérations critiques, systématiquement auditées |

Le rôle `visitor` n'est pas stocké : c'est l'absence d'authentification.

### 2.2 Registre des permissions

| Code | Portée | Rôles principaux | Notes |
|---|---|---|---|
| `profile.read:own` | propre compte | tous | |
| `profile.update:own` | propre compte | tous | |
| `profile.read:any_public` | profils publics | tous | |
| `session.revoke:own` | propre compte | tous | Remplace l'usage de `profile.read:own` pour la révocation |
| `notification.read:own` | propre compte | tous | Nouveau |
| `notification.preferences:manage:own` | propre compte | tous | Nouveau |
| `user.read:any_private` | admin | admin limité, superadmin | |
| `user.suspend` | admin | admin habilité, superadmin | Audit obligatoire |
| `org.create` | global | member, org_rep, admin, superadmin | |
| `org.read:any` | contextuel | tous selon publication/affectation | |
| `org.update` | organisation | org_rep de la structure, admin | |
| `org.verify.decide` | contextuel | modérateur affecté, national habilité, admin, superadmin | |
| `membership.manage` | organisation | org_rep de la structure, admin, superadmin | |
| `archive.read:public` | public | tous | |
| `archive.read:authenticated` | authentifié | member et plus | |
| `archive.read:organization` | organisation | membres actifs, org_rep, modérateur affecté, national habilité | |
| `archive.read:explicit` | explicite | superadmin audité ; admin interdit sauf accord | D-12 |
| `archive.create_draft` | global | member et plus | |
| `archive.update:own_draft` | propre brouillon | member et plus | |
| `submission.create` | global | member et plus | E-mail vérifié requis |
| `submission.read:own` | propre soumission | member et plus | |
| `submission.read:assigned` | affectation | modérateur, national, remplaçant, admin habilité | |
| `submission.read:detail` | contextuel | soumetteur, affecté, admin habilité, superadmin | Nouveau |
| `submission.decide` | affectation + périmètre | modérateur affecté, national habilité, superadmin | Jamais soi-même |
| `submission.publish` | workflow | admin, national habilité, superadmin, modérateur si accordé | Nouveau, remplace l'ambiguïté `submission.decide ou admin` |
| `submission.approve:dual_second` | affectation | second approbateur habilité | |
| `moderation.recommend` | admin | admin, superadmin ; déclenchement système automatique | |
| `moderation.assign.confirm` | admin | admin, national habilité, superadmin | |
| `moderation.assign.override` | admin | admin, superadmin | Justification obligatoire |
| `moderation.availability.manage:own` | propre compte | modérateur, national, remplaçant, admin, superadmin | |
| `report.create` | global | authentifié | |
| `report.handle` | contextuel | modérateur, national, admin, superadmin | |
| `reexamination.request` | global | authentifié | |
| `reexamination.decide` | contextuel | modérateur, national, admin, superadmin | |
| `file.upload:intention` | global | authentifié | |
| `file.download` | contextuel | selon `accessClass` et visibilité du parent | Audit si confidentiel |
| `search.query` | contextuel | tous, résultats filtrés | |
| `stats.read:public` | public | tous | |
| `stats.read:admin` | admin | admin, superadmin | |
| `audit.read` | admin | superadmin ; admin sur habilitation explicite | D-V1-06 |
| `system.retention.run` | critique | superadmin | Audit |
| `system.role.grant` | critique | superadmin | Audit |
| `system.backup.restore` | critique | superadmin | Procédure dédiée |
| `system.search.reindex` | critique | admin habilité, superadmin | Nouveau code explicite |
| `system.backup.read` | admin | admin habilité, superadmin | Nouveau, pour `/admin/backups/status` |

### 2.3 Règles contextuelles minimales

Pour chaque opération sensible, le serveur vérifie dans l'ordre :

1. Session valide et compte `active`.
2. E-mail vérifié pour toute écriture de contenu.
3. Permission candidate selon le rôle.
4. Portée (`scopeType`/`scopeId`, `moderatorAssignments.scope`, validité temporelle).
5. Appartenance active à l'organisation si requise.
6. Affectation active pour une décision de modération.
7. Sensibilité de la ressource vs `sensitivityMax` du modérateur.
8. Visibilité requise vs visibilité de la ressource.
9. Statut éditorial autorisant l'action.
10. Conflit d'intérêts : approbateur non contributeur.
11. Double approbation : approbations valides sur la version courante.
12. Absence de suspension/révocation.

### 2.4 DTO de session — contrat canonique

`GET /auth/session` retourne ce DTO si la session est valide ; sinon `401 UNAUTHENTICATED`.

```json
{
  "data": {
    "authenticated": true,
    "user": {
      "id": "uuid",
      "email": "membre@example.tg",
      "emailVerified": true,
      "status": "active",
      "preferredLang": "fr",
      "profile": {
        "displayName": "Awa",
        "bio": null,
        "avatarUrl": "https://...",
        "locale": "fr",
        "publicProfile": true
      }
    },
    "roles": [
      {
        "code": "moderator_specialized",
        "scopeType": "region",
        "scopeId": "uuid-region",
        "validFrom": "2026-01-01T00:00:00Z",
        "validTo": "2026-12-31T23:59:59Z"
      }
    ],
    "permissions": [
      {
        "code": "submission.read:assigned",
        "scopeType": "region",
        "scopeId": "uuid-region"
      },
      {
        "code": "submission.decide",
        "scopeType": "region",
        "scopeId": "uuid-region"
      }
    ],
    "organizations": [
      {
        "id": "uuid-org",
        "name": "FabLab Lomé",
        "membershipRole": "owner",
        "isRepresentative": true,
        "verificationStatus": "verified"
      }
    ],
    "csrfToken": "jeton-csrf"
  }
}
```

**Décision proposée :** les permissions renvoyées sont les permissions **effectives** au moment de la requête, déjà filtrées par portée et validité temporelle. Le frontend ne dérive jamais les permissions à partir des seuls rôles.

---

## 3. Énumérations et règles métier

### 3.1 Statut éditorial

`draft`, `submitted`, `in_review`, `corrections_requested`, `approved`, `published`, `suspended`, `archived`, `rejected`.

### 3.2 Sensibilité

`public`, `internal`, `restricted`, `confidential`.

### 3.3 Visibilité

`public`, `authenticated`, `organization`, `explicit_permissions`.

Contraintes : `visibility = public` impose `sensitivity = public`. Une archive `confidential` ne peut jamais être `visibility = public`.

### 3.4 Statut officiel

`none`, `claimed`, `validated`, `contested`.

### 3.5 Contributeur et auto-approbation

**Décision proposée :** est considéré « contributeur » d'une soumission :

- le `submitterId` ;
- tout utilisateur listé dans `projectContributors` du projet lié ;
- tout utilisateur ayant créé une `contentVersion` de la soumission ;
- l'auteur d'un fichier rattaché à la version courante.

Un contributeur ne peut jamais approuver ni publier sa propre contribution. L'appartenance à la même organisation que le soumetteur est un **conflit d'intérêts** : le dossier est signalé, et une affectation à un membre de la même organisation nécessite une justification admin.

### 3.6 Langues

**Décision proposée :**

- Une traduction française est obligatoire pour soumettre une archive et pour la publier.
- La traduction anglaise est facultative.
- L'interface affiche un avertissement si `fr` manque.
- Le repli serveur reste : langue demandée → `fr` → première traduction.

### 3.7 Modes d'approbation

| Sensibilité / catégorie | `approvalMode` | `requiredApprovals` |
|---|---|---|
| Archive ordinaire | `single` | 1 |
| Archive officielle non sensible | `reinforced` | 1 + contrôle d'authenticité (`officialSourceRecords`) |
| Archive `restricted` ou `confidential` | `dual` | 2 personnes distinctes |

Le mode est calculé et figé par le serveur à la soumission.

### 3.8 Statuts de vérification de structure

`draft`, `under_review`, `needs_more_info`, `verified`, `rejected`, `suspended`, `expired`.

### 3.9 Statuts de fichier

- `scanStatus` : `pending`, `clean`, `infected`, `unavailable`.
- `accessClass` : `public`, `private`, `restricted`, `confidential`.

### 3.10 Statuts de signalement et de réexamen

- Signalement : `open`, `triaged`, `actioned`, `dismissed`.
- Réexamen : `open`, `accepted`, `refused`.

### 3.11 Changement majeur de version (D-V1-07)

Le serveur calcule `isMajorChange` par comparaison canonique de la version courante avec la version précédente. Le client ne peut pas l'imposer.

**Champs toujours majeurs :**

- `sensitivity`, `visibility` ;
- `itemType`, `organizationId`, `regionId`, `category` ;
- `officialStatus`, sources officielles ;
- droits de diffusion et autorisations de publication ;
- traduction FR : `title`, `summary`, `body` ;
- ensemble des fichiers : ajout, retrait ou remplacement ;
- champs spécialisés critiques : dates, budget et statut d'un projet ; type, date et référence d'un document ; catégorie et fabricant d'un modèle d'équipement ; dates, lieu et statut d'un événement.

**Seuls champs non majeurs :**

- `tags` ;
- traduction EN ;
- métadonnées de présentation sans effet sur le contenu approuvé.

Tout champ non explicitement listé comme non majeur est traité comme majeur par défaut. Une version majeure invalide les approbations antérieures (`VERSION_APPROVAL_INVALIDATED`).

### 3.12 Signalements et réexamens en V1 (D-V1-03)

- **Signalements** : parcours V1 complet — bouton sur une archive publiée, file de traitement modération/admin, statuts `open` → `triaged` → `actioned` ou `dismissed`.
- **Réexamens** : backend V1 disponible, mais aucune page utilisateur dédiée. Un réexamen est ouvert par l'administration depuis un signalement ou une suspension. L'interface utilisateur est reportée à une version ultérieure.

### 3.13 Rétention V1 (D-V1-08)

| Donnée | Durée / règle |
|---|---|
| Sessions expirées | purge quotidienne |
| Sessions révoquées | 90 jours |
| Jetons d'authentification expirés/consommés | 30 jours |
| Clés d'idempotence | 24 h |
| Compteurs de rate limiting | 24 h après la fenêtre |
| Événements outbox traités ou morts | 30 jours |
| Journaux d'audit | 5 ans |
| Justificatifs de vérification | 12 mois après clôture du dossier |
| Notifications | 12 mois |
| Signalements et réexamens clos | 5 ans |
| Archives, soumissions, décisions et historique | conservation permanente en V1 ; purge uniquement par politique validée |
| Fichiers orphelins | 30 jours après upload non rattaché |
| Fichiers liés à un contenu publié | conservés avec l'archive |
| Sauvegardes | 30 quotidiennes + 12 mensuelles ; RPO/RTO 24 h |
| Comptes supprimés | anonymisation après 30 jours ; audit conservé 5 ans |

Les durées sont paramétrées par `retention_policies`. Toute purge est exécutée par un job audité. La conformité au droit togolais et à l'autorité compétente reste à vérifier avant production.

---

## 4. Catalogue des endpoints

Légende « Statut » : **E** = existe dans le CDC backend, **P** = à préciser, **N** = nouveau, à ajouter au CDC backend.

### 4.1 Authentification

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs principales |
|---|---|---|---|---|---|---|
| GET | `/auth/csrf` | Non | N | — | `{ csrfToken }` + cookie `csrf` | — |
| POST | `/auth/register` | Non | E | `RegisterInput` | 201 `{ user, emailVerificationSent }` | `VALIDATION_ERROR`, `EMAIL_TAKEN`, `RATE_LIMITED` |
| POST | `/auth/verify-email` | Non | E | `{ token }` | 200 `{ verified: true }` | `TOKEN_INVALID`, `TOKEN_EXPIRED` |
| POST | `/auth/resend-verification` | Non | E | `{ email }` | 200 `{ message }` générique | `RATE_LIMITED` |
| POST | `/auth/login` | Non | E | `{ email, password }` | 200 `SessionDTO` + cookie session + `csrfToken` | `AUTH_INVALID_CREDENTIALS`, `AUTH_EMAIL_NOT_VERIFIED`, `ACCOUNT_SUSPENDED`, `RATE_LIMITED` |
| POST | `/auth/logout` | Oui | E | — | 204 | `UNAUTHENTICATED` |
| POST | `/auth/logout-all` | Oui | E | `{ password }` | 204 | `AUTH_INVALID_CREDENTIALS` |
| POST | `/auth/forgot-password` | Non | E | `{ email }` | 200 générique | `RATE_LIMITED` |
| POST | `/auth/reset-password` | Non | E | `{ token, newPassword }` | 200 `{ message }` | `TOKEN_INVALID`, `TOKEN_EXPIRED`, `VALIDATION_ERROR` |
| GET | `/auth/session` | Oui | E/P | — | 200 `SessionDTO` | `UNAUTHENTICATED` |

**Liens e-mail (décision proposée) :**

- Vérification : `{FRONTEND_URL}/verification-email?token=...`
- Réinitialisation : `{FRONTEND_URL}/reinitialisation?token=...`

Les chemins sont configurés par variable d'environnement et partagés avec le frontend.

### 4.2 Compte et profil

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/me` | Oui | E | — | `UserProfile` | `UNAUTHENTICATED` |
| PATCH | `/me` | Oui | E | `UpdateProfileInput` | `UserProfile` | `VALIDATION_ERROR` |
| PATCH | `/me/lang` | Oui | N | `{ lang: "fr"|"en" }` | `{ preferredLang }` | `VALIDATION_ERROR` |
| PATCH | `/me/password` | Oui | E | `{ currentPassword, newPassword }` | 200 `{ message }` | `AUTH_INVALID_CREDENTIALS`, `VALIDATION_ERROR` |
| GET | `/me/sessions` | Oui | E | — | `SessionInfo[]` | — |
| DELETE | `/me/sessions/:id` | Oui | E/P | — | 204 | `NOT_FOUND`, `PERMISSION_DENIED` |
| GET | `/me/notification-preferences` | Oui | N | — | `NotificationPreferences` | — |
| PATCH | `/me/notification-preferences` | Oui | N | `NotificationPreferencesInput` | `NotificationPreferences` | `VALIDATION_ERROR` |
| GET | `/users/:id` | Non | E | — | `PublicUserProfile` | `NOT_FOUND` |

### 4.3 Organisations et annuaire

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/organizations` | Non | E | `type`, `region`, `verificationStatus`, `q`, `lang`, `page`, `pageSize`, `sort` | `Page<OrganizationSummary>` | `VALIDATION_ERROR` |
| GET | `/organizations/:id` | Non | E | `lang` | `OrganizationDetail` | `NOT_FOUND` |
| POST | `/organizations` | Oui | E/P | `OrganizationCreateInput` | 201 `OrganizationDetail` | `VALIDATION_ERROR`, `PERMISSION_DENIED` |
| PATCH | `/organizations/:id` | Oui | E/P | `OrganizationUpdateInput` | `OrganizationDetail` | `PERMISSION_DENIED`, `NOT_FOUND` |
| GET | `/me/organizations` | Oui | N | — | `MyOrganization[]` | `UNAUTHENTICATED` |
| POST | `/organizations/:id/translations` | Oui | E | `{ lang, name, description? }` | 201 `OrganizationTranslation` | `TRANSLATION_EXISTS`, `PERMISSION_DENIED` |
| PATCH | `/organizations/:id/translations/:lang` | Oui | N | `{ name?, description? }` | `OrganizationTranslation` | `NOT_FOUND`, `PERMISSION_DENIED` |
| DELETE | `/organizations/:id/translations/:lang` | Oui | N | — | 204 | `NOT_FOUND`, `PERMISSION_DENIED` |
| GET | `/organizations/:id/members` | Oui | E | `page`, `pageSize`, `status` | `Page<OrganizationMember>` | `PERMISSION_DENIED` |
| POST | `/organizations/:id/members` | Oui | E/P | `{ userId? email?, memberRole, isRepresentative? }` | 201 `OrganizationMember` | `VALIDATION_ERROR`, `CONFLICT` |
| PATCH | `/organizations/:id/members/:membershipId` | Oui | E/P | `{ memberRole?, isRepresentative?, status? }` | `OrganizationMember` | `PERMISSION_DENIED`, `NOT_FOUND` |
| DELETE | `/organizations/:id/members/:membershipId` | Oui | E | — | 204 | `PERMISSION_DENIED`, `NOT_FOUND` |
| GET | `/map/points` | Non | E/P | `region`, `type` | `MapPoint[]` | — |

**Décision proposée :** `/map/organizations` est supprimé ou déprécié au profit de `/map/points`.

### 4.4 Vérification des structures

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/organizations/:id/verification-cases` | Oui | N | `status`, `page`, `pageSize` | `Page<VerificationCaseSummary>` | `PERMISSION_DENIED`, `NOT_FOUND` |
| POST | `/organizations/:id/verification-cases` | Oui | E | `{ note? }` | 201 `VerificationCaseDetail` | `CASE_ALREADY_OPEN`, `PERMISSION_DENIED` |
| GET | `/verification-cases/:id` | Oui | E | — | `VerificationCaseDetail` | `NOT_FOUND` |
| GET | `/verification-cases/:id/evidence` | Oui | N | — | `VerificationEvidence[]` | `NOT_FOUND`, `PERMISSION_DENIED` |
| POST | `/verification-cases/:id/evidence` | Oui | E | `{ fileId, evidenceType, note? }` | 201 `VerificationEvidence` | `FILE_NOT_VERIFIED`, `VALIDATION_ERROR` |
| POST | `/verification-cases/:id/submit` | Oui | E | — | `VerificationCaseDetail` | `INVALID_TRANSITION`, `VALIDATION_ERROR` |
| POST | `/verification-cases/:id/request-info` | Oui | E | `{ reason }` | `VerificationCaseDetail` | `INVALID_TRANSITION`, `PERMISSION_DENIED` |
| POST | `/verification-cases/:id/decision` | Oui | E | `{ decision: "verified"|"rejected", reason, expiresAt? }` | `VerificationCaseDetail` | `SELF_APPROVAL_FORBIDDEN`, `INVALID_TRANSITION`, `PERMISSION_DENIED` |

Le dossier actif est résolu côté serveur : `GET /organizations/:id/verification-cases?status=active` retourne au plus un dossier `under_review` ou `needs_more_info`.

### 4.5 Archives, projets, documents, équipements, événements

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/archives` | Non | E/P | `type`, `region`, `organization`, `category`, `lang`, `dateFrom`, `dateTo`, `q`, `page`, `pageSize`, `sort` | `Page<ArchiveSummary>` | `VALIDATION_ERROR` |
| GET | `/archives/:id` | Non | E/P | `lang` | `ArchiveDetail` | `NOT_FOUND` |
| POST | `/archives` | Oui | E/P | `ArchiveDraftInput` | 201 `ArchiveDraft` | `VALIDATION_ERROR`, `AUTH_EMAIL_NOT_VERIFIED` |
| PATCH | `/archives/:id` | Oui | E/P | `ArchiveDraftUpdateInput` | `ArchiveDraft` | `INVALID_TRANSITION`, `PERMISSION_DENIED` |
| POST | `/archives/:id/translations` | Oui | E | `{ lang, title, summary?, body?, tags? }` | 201 `ArchiveTranslation` | `TRANSLATION_EXISTS`, `PERMISSION_DENIED` |
| PATCH | `/archives/:id/translations/:lang` | Oui | N | `{ title?, summary?, body?, tags? }` | `ArchiveTranslation` | `NOT_FOUND`, `PERMISSION_DENIED` |
| DELETE | `/archives/:id/translations/:lang` | Oui | N | — | 204 | `NOT_FOUND`, `PERMISSION_DENIED` |
| GET | `/projects/:archiveItemId` | Non | E | `lang` | `ProjectDetail` | `NOT_FOUND` |
| GET | `/documents/:archiveItemId` | Non | E | `lang` | `DocumentDetail` | `NOT_FOUND` |
| GET | `/equipment/models` | Non | E | `category`, `organization`, `lang`, `page`, `pageSize` | `Page<EquipmentModelSummary>` | `VALIDATION_ERROR` |
| GET | `/equipment/models/:archiveItemId` | Non | E | `lang` | `EquipmentModelDetail` | `NOT_FOUND` |
| GET | `/equipment/units` | Non | E | `organization`, `category`, `page`, `pageSize` | `Page<EquipmentUnit>` | `VALIDATION_ERROR` |
| GET | `/events` | Non | E | `period=upcoming|past`, `region`, `organization`, `lang`, `page`, `pageSize` | `Page<EventSummary>` | `VALIDATION_ERROR` |
| GET | `/events/:archiveItemId` | Non | E | `lang` | `EventDetail` | `NOT_FOUND` |

**Décision proposée :** `PATCH /archives/:id` n'est autorisé que sur un brouillon ou une soumission en correction. Il ne permet pas de modifier une archive publiée ; une nouvelle version passe par le parcours de soumission.

### 4.6 Soumissions, modération, affectations

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| POST | `/submissions` | Oui | E/P | `SubmissionCreateInput` | 201 `SubmissionDetail` | `AUTH_EMAIL_NOT_VERIFIED`, `VALIDATION_ERROR`, `INVALID_TRANSITION` |
| GET | `/submissions` | Oui | E/P | `scope=mine|assigned`, `status`, `archiveItemId`, `page`, `pageSize`, `sort` | `Page<SubmissionSummary>` | `PERMISSION_DENIED` |
| GET | `/submissions/:id` | Oui | E/P | — | `SubmissionDetail` | `NOT_FOUND`, `PERMISSION_DENIED` |
| GET | `/submissions/:id/history` | Oui | N | `page`, `pageSize` | `Page<SubmissionHistoryEntry>` | `NOT_FOUND`, `PERMISSION_DENIED` |
| GET | `/submissions/:id/decisions` | Oui | N | — | `SubmissionDecision[]` | `NOT_FOUND`, `PERMISSION_DENIED` |
| POST | `/submissions/:id/corrections` | Oui | E/P | `SubmissionCorrectionInput` | 201 `SubmissionDetail` | `INVALID_TRANSITION`, `VALIDATION_ERROR` |
| GET | `/submissions/:id/assignments/recommendations` | Oui | N | — | `AssignmentRecommendation[]` | `NOT_FOUND`, `PERMISSION_DENIED` |
| POST | `/submissions/:id/assignments/recommendations` | Oui | E | `{ force?: boolean }` | 200 `AssignmentRecommendation[]` | `PERMISSION_DENIED` |
| GET | `/submissions/:id/assignments` | Oui | N | — | `ReviewAssignment[]` | `NOT_FOUND`, `PERMISSION_DENIED` |
| POST | `/submissions/:id/assignments` | Oui | E/P | `AssignmentCreateInput` | 201 `ReviewAssignment` | `CANDIDATE_LACKS_PERMISSION`, `VALIDATION_ERROR` |
| DELETE | `/submissions/:id/assignments/:assignmentId` | Oui | E/P | `{ reason }` | 204 | `PERMISSION_DENIED`, `NOT_FOUND` |
| POST | `/submissions/:id/decisions` | Oui | E/P | `DecisionCreateInput` | 201 `SubmissionDecision` | `SELF_APPROVAL_FORBIDDEN`, `DUPLICATE_APPROVER`, `VERSION_APPROVAL_INVALIDATED`, `INVALID_TRANSITION` |
| POST | `/submissions/:id/publish` | Oui | E/P | `{ reason? }` | `SubmissionDetail` | `RIGHTS_NOT_GRANTED`, `FILE_NOT_CLEAN`, `INVALID_TRANSITION`, `PERMISSION_DENIED` |
| POST | `/submissions/:id/suspend` | Oui | E/P | `{ reason }` | `SubmissionDetail` | `INVALID_TRANSITION`, `PERMISSION_DENIED` |
| POST | `/submissions/:id/restore` | Oui | E/P | `{ reason }` | `SubmissionDetail` | `INVALID_TRANSITION`, `PERMISSION_DENIED` |
| POST | `/submissions/:id/archive` | Oui | E/P | `{ reason }` | `SubmissionDetail` | `INVALID_TRANSITION`, `PERMISSION_DENIED` |
| GET | `/moderation/queue` | Oui | E/P | `assignment=assigned|unassigned|all`, `status`, `type`, `region`, `slaState`, `page`, `pageSize`, `sort` | `Page<ModerationQueueItem>` | `PERMISSION_DENIED`, `VALIDATION_ERROR` |
| GET | `/moderators/eligible` | Oui | N | `submissionId`, `sensitivityMax?`, `region?`, `category?` | `EligibleModerator[]` | `PERMISSION_DENIED`, `VALIDATION_ERROR` |

**Décisions proposées :**

- La génération de recommandations est **automatique à la soumission** (événement outbox `assignment.recommend`) **et** peut être relancée manuellement par un admin via `POST`.
- `GET /moderation/queue?assignment=unassigned` est réservé aux admins/équipe nationale ; `assigned` est la vue du modérateur.
- `POST /submissions/:id/assignments` exige `justification` si le candidat diffère de la première recommandation.
- Un contributeur ne peut jamais être proposé ni confirmé.
- `GET /submissions/:id` inclut les décisions, les affectations actives et la progression d'approbation ; l'historique complet reste paginé via `/history`.

### 4.7 Disponibilités et absences

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/moderation/availability` | Oui | E/P | `userId?`, `from`, `to` | `ModeratorAvailability[]` | `PERMISSION_DENIED` |
| POST | `/moderation/availability` | Oui | E | `{ kind, startsAt, endsAt, reason? }` | 201 `ModeratorAvailability` | `VALIDATION_ERROR` |
| PATCH | `/moderation/availability/:id` | Oui | N | `{ kind?, startsAt?, endsAt?, reason? }` | `ModeratorAvailability` | `VALIDATION_ERROR`, `PERMISSION_DENIED` |
| DELETE | `/moderation/availability/:id` | Oui | N | — | 204 | `PERMISSION_DENIED`, `NOT_FOUND` |
| GET | `/moderation/availability/:id/replacement-proposals` | Oui | N | — | `AssignmentRecommendation[]` | `PERMISSION_DENIED`, `NOT_FOUND` |

### 4.8 Signalements et réexamens

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| POST | `/content-reports` | Oui | E | `{ archiveItemId, reasonCode, riskLevel, description? }` | 201 `ContentReport` | `VALIDATION_ERROR` |
| GET | `/content-reports` | Oui | E | `status`, `riskLevel`, `page`, `pageSize` | `Page<ContentReport>` | `PERMISSION_DENIED` |
| GET | `/content-reports/:id` | Oui | N | — | `ContentReport` | `NOT_FOUND`, `PERMISSION_DENIED` |
| PATCH | `/content-reports/:id` | Oui | E | `{ status, resolutionNote }` | `ContentReport` | `VALIDATION_ERROR`, `PERMISSION_DENIED` |
| POST | `/reexaminations` | Oui | E | `{ archiveItemId, grounds }` | 201 `ReexaminationRequest` | `VALIDATION_ERROR` |
| GET | `/reexaminations` | Oui | N | `status`, `page`, `pageSize` | `Page<ReexaminationRequest>` | `PERMISSION_DENIED` |
| PATCH | `/reexaminations/:id` | Oui | E | `{ status, decisionNote }` | `ReexaminationRequest` | `VALIDATION_ERROR`, `PERMISSION_DENIED` |

**Décision V1 (D-V1-03) :** les signalements disposent d'un parcours frontend complet. Les réexamens restent accessibles côté API et sont ouverts par l'administration depuis un signalement ou une suspension ; aucune page utilisateur dédiée n'est livrée en V1.

### 4.9 Fichiers

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| POST | `/files/upload-intents` | Oui | E/P | `UploadIntentInput` | 201 `UploadIntent` | `FILE_TOO_LARGE`, `MIME_NOT_ALLOWED`, `QUOTA_EXCEEDED`, `RATE_LIMITED` |
| POST | `/files/:id/complete` | Oui | E/P | `{ providerPayload? }` | 200 `FileObject` | `OBJECT_MISSING`, `SIZE_MISMATCH`, `SCAN_INFECTED`, `MIME_NOT_ALLOWED` |
| GET | `/files/:id` | Oui | E | — | `FileObject` | `NOT_FOUND`, `PERMISSION_DENIED` |
| GET | `/files/:id/download` | Selon classe | E | — | 302 URL signée ou 200 flux | `NOT_FOUND`, `PERMISSION_DENIED` |
| DELETE | `/files/:id` | Oui | E | — | 204 | `FILE_IN_PUBLISHED_CONTENT`, `PERMISSION_DENIED` |

#### 4.9.1 Contrat R2

```json
{
  "fileId": "uuid",
  "provider": "r2",
  "method": "PUT",
  "uploadUrl": "https://...",
  "headers": { "Content-Type": "application/pdf" },
  "expiresAt": "2026-10-23T12:15:00Z",
  "storageKey": "archives/2026/uuid.pdf",
  "maxBytes": 26214400
}
```

- Upload direct navigateur → R2 par `PUT`.
- `POST /files/:id/complete` sans corps obligatoire ; le serveur vérifie l'objet, la taille, le type réel et le SHA-256.

#### 4.9.2 Contrat Cloudinary (décision V1 : upload signé)

```json
{
  "fileId": "uuid",
  "provider": "cloudinary",
  "method": "POST",
  "uploadUrl": "https://api.cloudinary.com/v1_1/{cloud}/image/upload",
  "fields": {
    "api_key": "...",
    "timestamp": 1760000000,
    "signature": "...",
    "public_id": "archives/2026/uuid",
    "folder": "archives/2026"
  },
  "expiresAt": "2026-10-23T12:15:00Z",
  "storageKey": "archives/2026/uuid",
  "maxBytes": 10485760
}
```

- Upload `multipart/form-data` avec les champs fournis.
- `POST /files/:id/complete` reçoit `{ providerPayload: { publicId, version, secureUrl } }` ; le serveur revalide via l'API Cloudinary, ne fait jamais confiance au client.
- Les images de contenus non publics ne sont **jamais** exposées par une URL publique ; le téléchargement passe par `GET /files/:id/download` (proxy ou URL signée courte).
- `accessClass` et `purpose` sont décidés par le serveur selon le contexte, jamais librement par le client.
- **Décision V1 (D-V1-05)** : upload signé uniquement. Aucun preset unsigned n'est autorisé en production. La signature est générée côté serveur et la validation finale passe par l'API Cloudinary.

### 4.10 Recherche, carte, statistiques

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/search` | Non | E/P | `q`, `type`, `region`, `lang`, `organization`, `category`, `dateFrom`, `dateTo`, `page`, `pageSize`, `sort` | `SearchResponse` | `SEARCH_UNAVAILABLE`, `VALIDATION_ERROR` |
| GET | `/search/suggest` | Non | E/P | `q`, `limit` (max 20) | `{ suggestions: string[] }` | `SEARCH_UNAVAILABLE` |
| GET | `/map/points` | Non | E/P | `region`, `type` | `MapPoint[]` | — |
| GET | `/stats/public` | Non | E | — | `PublicStats` | — |
| GET | `/stats/admin` | Oui | E | — | `AdminStats` | `PERMISSION_DENIED` |

`SearchResponse.meta` contient :

```json
{
  "requestId": "uuid",
  "page": 1,
  "pageSize": 25,
  "total": 42,
  "totalPages": 2,
  "degraded": false,
  "searchMode": "meilisearch",
  "resolvedLang": "fr",
  "translationFallback": false
}
```

En mode dégradé, `degraded = true`, `searchMode = "postgres"`, et le serveur peut retourner 200 ou 503 selon la configuration. **Décision proposée :** retourner 200 avec `degraded = true` si le repli PostgreSQL est disponible, sinon 503.

### 4.11 Notifications

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/notifications` | Oui | N | `unread=true|false`, `type`, `page`, `pageSize` | `Page<Notification>` | — |
| GET | `/notifications/unread-count` | Oui | N | — | `{ count }` | — |
| PATCH | `/notifications/:id/read` | Oui | N | — | 200 `Notification` | `NOT_FOUND` |
| POST | `/notifications/read-all` | Oui | N | — | 200 `{ updated: number }` | — |
| GET | `/me/notification-preferences` | Oui | N | — | `NotificationPreferences` | — |
| PATCH | `/me/notification-preferences` | Oui | N | `NotificationPreferencesInput` | `NotificationPreferences` | `VALIDATION_ERROR` |

**Décision V1 (D-V1-04) :**

- Les notifications in-app `security`, `account`, `submissionUpdates`, `moderationAlerts` et `organizationUpdates` restent toujours actives.
- Les préférences portent uniquement sur le canal e-mail pour `submissionUpdates`, `moderationAlerts` et `organizationUpdates`.
- `security` et `account` restent toujours actifs par e-mail et ne peuvent pas être désactivés.
- Aucun e-mail marketing n'est envoyé en V1.
- Tenter de désactiver `security` ou `account` retourne `400 VALIDATION_ERROR`.

### 4.12 Administration et santé

| Méthode | Chemin | Auth | Statut | Corps / Query | Réponse | Erreurs |
|---|---|---|---|---|---|---|
| GET | `/admin/users` | Oui | E | `q`, `status`, `role`, `page`, `pageSize` | `Page<AdminUser>` | `PERMISSION_DENIED` |
| GET | `/admin/users/:id` | Oui | N | — | `AdminUserDetail` | `NOT_FOUND`, `PERMISSION_DENIED` |
| POST | `/admin/users/:id/suspend` | Oui | E | `{ reason }` | `AdminUserDetail` | `PERMISSION_DENIED` |
| POST | `/admin/users/:id/roles` | Oui | E/P | `{ roleCode, scopeType?, scopeId?, validFrom?, validTo?, reason }` | 201 `UserRole` | `PERMISSION_DENIED`, `VALIDATION_ERROR` |
| DELETE | `/admin/users/:id/roles/:userRoleId` | Oui | N | `{ reason }` | 204 | `PERMISSION_DENIED`, `NOT_FOUND` |
| GET | `/admin/audit-logs` | Oui | E | `actor`, `action`, `entity`, `dateFrom`, `dateTo`, `page`, `pageSize` | `Page<AuditLog>` | `PERMISSION_DENIED` |
| POST | `/admin/retention/jobs` | Oui | E | `{ policyId?, dryRun? }` | 202 `{ jobId }` | `PERMISSION_DENIED` |
| GET | `/admin/outbox` | Oui | E | — | `OutboxHealth` | `PERMISSION_DENIED` |
| POST | `/admin/search/reindex` | Oui | E/P | `{ full?: boolean }` | 202 `{ jobId }` | `PERMISSION_DENIED` |
| GET | `/admin/backups/status` | Oui | N | — | `BackupStatus` | `PERMISSION_DENIED` |
| GET | `/health` | Non | E | — | `{ status, checks }` | — |
| GET | `/ready` | Non | E | — | `{ status }` | — |

`/health` et `/ready` sont hors `/api/v1`, sans authentification, et ne divulguent aucun secret.

---

## 5. DTO de référence

Les types ci-dessous sont des contrats, pas du code applicatif. Les champs marqués `?` sont facultatifs. Les champs `id` sont des UUID.

### 5.1 Pagination

```text
Page<T> = {
  data: T[],
  meta: {
    requestId: string,
    page: number,
    pageSize: number,
    total: number,
    totalPages: number
  }
}
```

### 5.2 Authentification et compte

```text
RegisterInput = {
  email: string,
  password: string,          // min. 12 caractères
  displayName: string,
  lang?: "fr" | "en"
}

UserProfile = {
  id: string,
  email: string,
  emailVerified: boolean,
  status: "pending_verification" | "active" | "suspended" | "deleted",
  preferredLang: "fr" | "en",
  profile: {
    displayName: string | null,
    bio: string | null,
    avatarUrl: string | null,
    locale: "fr" | "en",
    publicProfile: boolean
  }
}

UpdateProfileInput = {
  displayName?: string,
  bio?: string | null,
  avatarFileId?: string | null,
  locale?: "fr" | "en",
  publicProfile?: boolean
}

SessionInfo = {
  id: string,
  ip: string | null,
  userAgent: string | null,
  createdAt: string,
  lastSeenAt: string,
  expiresAt: string,
  current: boolean
}

PublicUserProfile = {
  id: string,
  displayName: string | null,
  bio: string | null,
  avatarUrl: string | null,
  publicProfile: boolean
}
```

### 5.3 Session

Voir le DTO canonique §2.4. Champs additionnels possibles : `csrfToken` (obligatoire pour les écritures), `organizations` (liste des appartenances actives).

### 5.4 Organisations

```text
OrganizationSummary = {
  id: string,
  slug: string,
  name: string,
  orgType: "fablab" | "school" | "training" | "ngo" | "company" | "public_institution" | "other",
  region: { id: string, code: string, name: string } | null,
  logoUrl: string | null,
  verificationStatus: string,
  isPublished: boolean
}

OrganizationDetail = OrganizationSummary & {
  description: string | null,
  website: string | null,
  emailPublic: string | null,
  phonePublic: string | null,
  location: {
    addressLine: string | null,
    city: string | null,
    postalCode: string | null,
    latitude: number | null,
    longitude: number | null
  } | null,
  translations: OrganizationTranslation[],
  verificationExpiresAt: string | null,
  memberCount?: number
}

OrganizationTranslation = {
  lang: "fr" | "en",
  name: string,
  description: string | null
}

OrganizationCreateInput = {
  orgType: string,
  slug?: string,
  translations: { lang: "fr" | "en", name: string, description?: string }[],
  location?: {
    regionId: string,
    addressLine?: string,
    city?: string,
    postalCode?: string,
    latitude?: number,
    longitude?: number
  },
  website?: string,
  emailPublic?: string,
  phonePublic?: string
}

OrganizationUpdateInput = Partial<OrganizationCreateInput> & {
  logoFileId?: string | null
}

OrganizationMember = {
  id: string,
  userId: string,
  displayName: string | null,
  memberRole: "owner" | "staff" | "contributor",
  isRepresentative: boolean,
  status: "pending" | "active" | "revoked",
  joinedAt: string | null
}

MyOrganization = OrganizationSummary & {
  membershipRole: "owner" | "staff" | "contributor",
  isRepresentative: boolean,
  canManage: boolean
}
```

### 5.5 Vérification des structures

```text
VerificationCaseSummary = {
  id: string,
  organizationId: string,
  status: "draft" | "under_review" | "needs_more_info" | "verified" | "rejected" | "suspended" | "expired",
  submittedAt: string | null,
  decidedAt: string | null,
  expiresAt: string | null,
  assignedTo: string | null
}

VerificationCaseDetail = VerificationCaseSummary & {
  submittedBy: string,
  decidedBy: string | null,
  decisionReason: string | null,
  evidence: VerificationEvidence[],
  history: VerificationHistoryEntry[]
}

VerificationEvidence = {
  id: string,
  fileId: string,
  evidenceType: "statute" | "registration" | "letter" | "website_proof" | "photo" | "other",
  note: string | null,
  addedBy: string,
  addedAt: string
}

VerificationHistoryEntry = {
  fromStatus: string | null,
  toStatus: string,
  actorId: string | null,
  reason: string | null,
  createdAt: string
}
```

### 5.6 Archives

```text
ArchiveSummary = {
  id: string,
  itemType: "project" | "document" | "equipment" | "event" | "resource",
  title: string,
  summary: string | null,
  sensitivity: "public" | "internal" | "restricted" | "confidential",
  visibility: "public" | "authenticated" | "organization" | "explicit_permissions",
  editorialStatus: string,
  officialStatus: "none" | "claimed" | "validated" | "contested",
  publicationDate: string | null,
  organization: { id: string, name: string, slug: string } | null,
  region: { id: string, code: string, name: string } | null,
  thumbnailUrl: string | null,
  resolvedLang: "fr" | "en",
  translationFallback: boolean
}

ArchiveDetail = ArchiveSummary & {
  translations: ArchiveTranslation[],
  files: ArchiveFile[],
  publicationAuthorization: PublicationAuthorization | null,
  specialized: ProjectDetail | DocumentDetail | EquipmentModelDetail | EventDetail | null,
  currentVersionId: string | null,
  createdAt: string,
  updatedAt: string
}

ArchiveTranslation = {
  lang: "fr" | "en",
  title: string,
  summary: string | null,
  body: string | null,
  tags: string[]
}

ArchiveFile = {
  id: string,
  role: "main" | "attachment" | "thumbnail",
  originalFilename: string,
  mimeType: string,
  byteSize: number,
  scanStatus: "pending" | "clean" | "infected" | "unavailable",
  downloadUrl: string | null
}

ArchiveDraftInput = {
  itemType: "project" | "document" | "equipment" | "event" | "resource",
  organizationId?: string,
  locationId?: string,
  sensitivity: "public" | "internal" | "restricted" | "confidential",
  visibility: "public" | "authenticated" | "organization" | "explicit_permissions",
  translations: ArchiveTranslation[],          // au moins une traduction fr
  specialized?: object,
  fileIds?: string[],
  licenseCode?: string,
  attributionText?: string,
  reuseAllowed?: boolean
}

ArchiveDraftUpdateInput = Partial<ArchiveDraftInput>

ArchiveDraft = {
  id: string,
  editorialStatus: "draft",
  currentVersionId: string,
  translations: ArchiveTranslation[],
  files: ArchiveFile[],
  updatedAt: string
}

PublicationAuthorization = {
  licenseCode: string | null,
  attributionText: string | null,
  reuseAllowed: boolean,
  validFrom: string | null,
  validTo: string | null
}
```

Les DTO spécialisés (`ProjectDetail`, `DocumentDetail`, `EquipmentModelDetail`, `EventDetail`) reprennent les champs du CDC backend §11.19 à §11.24 et incluent `archiveItemId`.

### 5.7 Soumissions et modération

```text
SubmissionCreateInput = {
  archiveItemId: string,
  submissionKind?: "new" | "update" | "correction" | "verification_related",
  note?: string
}

SubmissionSummary = {
  id: string,
  archiveItemId: string,
  archiveTitle: string,
  submitterId: string,
  submissionKind: string,
  editorialStatus: string,
  approvalMode: "single" | "reinforced" | "dual",
  requiredApprovals: 1 | 2,
  approvedCount: number,
  currentVersionId: string,
  assignedModeratorId: string | null,
  sensitivity: string,
  slaDueAt: string | null,
  slaRemainingSeconds: number | null,
  slaStatus: "on_track" | "at_risk" | "overdue" | "suspended" | null,
  submittedAt: string,
  closedAt: string | null
}

SubmissionDetail = SubmissionSummary & {
  archive: ArchiveDetail,
  currentVersion: {
    id: string,
    versionNumber: number,
    isMajorChange: boolean,
    createdAt: string
  },
  approvalProgress: {
    required: 1 | 2,
    approved: number,
    approvers: { moderatorId: string, approvalIndex: 1 | 2, decidedAt: string }[],
    canApprove: boolean,
    reasonCannotApprove: string | null
  },
  assignments: ReviewAssignment[],
  decisions: SubmissionDecision[],
  latestHistory: SubmissionHistoryEntry[]
}

SubmissionDecision = {
  id: string,
  submissionId: string,
  contentVersionId: string,
  moderatorId: string,
  decision: "approve" | "request_changes" | "reject",
  approvalIndex: 1 | 2 | null,
  comment: string | null,
  invalidatedAt: string | null,
  createdAt: string
}

SubmissionHistoryEntry = {
  id: string,
  fromStatus: string | null,
  toStatus: string,
  actorId: string | null,
  reason: string | null,
  slaAction: string | null,
  createdAt: string
}

DecisionCreateInput = {
  decision: "approve" | "request_changes" | "reject",
  contentVersionId: string,
  comment?: string
}

SubmissionCorrectionInput = {
  translations: ArchiveTranslation[],
  specialized?: object,
  fileIds?: string[],
  changeSummary: string,
  isMajorChange?: boolean
}

ReviewAssignment = {
  id: string,
  submissionId: string,
  moderatorId: string,
  assignedBy: string,
  assignmentKind: "manual" | "replacement",
  justification: string | null,
  status: "active" | "completed" | "released",
  assignedAt: string,
  releasedAt: string | null
}

AssignmentCreateInput = {
  moderatorId: string,
  assignmentKind?: "manual" | "replacement",
  justification?: string,
  recommendationId?: string
}

AssignmentRecommendation = {
  id: string,
  submissionId: string,
  candidateUserId: string,
  candidateDisplayName: string,
  score: number,
  factors: {
    skills: number,
    region: number,
    availability: number,
    workload: number,
    conflict: number
  },
  rank: number,
  status: "proposed" | "accepted" | "rejected" | "superseded",
  hasConflictOfInterest: boolean,
  eligible: boolean
}

EligibleModerator = {
  userId: string,
  displayName: string,
  assignmentType: "specialized" | "national_main" | "national_replacement",
  scopes: object,
  sensitivityMax: string,
  activeAssignments: number,
  available: boolean
}

ModerationQueueItem = SubmissionSummary & {
  archive: { id: string, title: string, itemType: string, sensitivity: string },
  organization: { id: string, name: string } | null,
  assignmentStatus: "assigned" | "unassigned" | "replacement_proposed"
}
```

**Décisions proposées :**

- `approvedCount` et `canApprove` sont calculés côté serveur ; le frontend les affiche sans les recalculer.
- `reasonCannotApprove` peut valoir `self_contributor`, `already_approved`, `not_assigned`, `sensitivity_exceeded`, `version_invalidated`.
- `isMajorChange` est déterminé par le serveur selon la règle §3.11 ; si le client le propose, le serveur l'ignore.
- `latestHistory` est limité aux 20 derniers événements ; l'historique complet est paginé.

### 5.8 Fichiers

```text
FileObject = {
  id: string,
  storageProvider: "r2" | "cloudinary",
  purpose: "archive_document" | "archive_image" | "verification_evidence" | "avatar" | "organization_logo",
  originalFilename: string,
  mimeType: string,
  byteSize: number,
  sha256: string,
  scanStatus: "pending" | "clean" | "infected" | "unavailable",
  accessClass: "public" | "private" | "restricted" | "confidential",
  uploadedBy: string,
  verifiedAt: string | null,
  createdAt: string
}

UploadIntentInput = {
  purpose: "archive_document" | "archive_image" | "verification_evidence" | "avatar" | "organization_logo",
  filename: string,
  mimeType: string,
  byteSize: number,
  archiveItemId?: string
}

UploadIntent = {
  fileId: string,
  provider: "r2" | "cloudinary",
  method: "PUT" | "POST",
  uploadUrl: string,
  headers?: Record<string, string>,
  fields?: Record<string, string>,
  expiresAt: string,
  storageKey: string,
  maxBytes: number
}
```

### 5.9 Notifications

```text
Notification = {
  id: string,
  type: string,
  title: string,
  body: string,
  payload: {
    submissionId?: string,
    archiveItemId?: string,
    organizationId?: string,
    verificationCaseId?: string
  },
  readAt: string | null,
  createdAt: string
}

NotificationPreferences = {
  email: {
    submissionUpdates: boolean,
    moderationAlerts: boolean,
    organizationUpdates: boolean,
    security: true
  },
  inApp: {
    submissionUpdates: true,
    moderationAlerts: true,
    organizationUpdates: true,
    security: true
  }
}

NotificationPreferencesInput = {
  email?: {
    submissionUpdates?: boolean,
    moderationAlerts?: boolean,
    organizationUpdates?: boolean,
    security?: true
  }
}
```

Les notifications `security` et `account` sont toujours activées. Les notifications in-app ne sont pas désactivables en V1 ; seule la livraison e-mail des catégories non critiques est configurable.

### 5.10 Recherche, carte, statistiques

```text
SearchResultItem = {
  archiveItemId: string,
  title: string,
  summary: string | null,
  itemType: string,
  region: { id: string, code: string, name: string } | null,
  organization: { id: string, name: string } | null,
  tags: string[],
  publicationDate: string | null,
  resolvedLang: "fr" | "en",
  translationFallback: boolean
}

SearchResponse = Page<SearchResultItem> & {
  meta: {
    degraded: boolean,
    searchMode: "meilisearch" | "postgres",
    resolvedLang: "fr" | "en",
    translationFallback: boolean
  }
}

MapPoint = {
  id: string,
  type: "organization" | "archive",
  name: string,
  orgType?: string,
  region: { id: string, code: string, name: string } | null,
  latitude: number,
  longitude: number
}

PublicStats = {
  archiveCount: number,
  organizationCount: number,
  fablabCount: number,
  eventCount: number,
  lastPublishedAt: string | null
}

AdminStats = PublicStats & {
  pendingSubmissions: number,
  overdueSubmissions: number,
  activeModerators: number,
  openReports: number,
  unreadNotifications: number
}
```

### 5.11 Administration et exploitation

```text
AdminUser = {
  id: string,
  email: string,
  displayName: string | null,
  status: string,
  emailVerified: boolean,
  roles: { code: string, scopeType: string | null, scopeId: string | null }[],
  createdAt: string,
  lastLoginAt: string | null
}

AdminUserDetail = AdminUser & {
  sessions: SessionInfo[],
  organizations: MyOrganization[],
  recentAudit: AuditLog[]
}

AuditLog = {
  id: string,
  actorId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  result: "success" | "failure" | "denied",
  requestId: string,
  ip: string | null,
  details: object | null,
  createdAt: string
}

OutboxHealth = {
  pending: number,
  processing: number,
  failed: number,
  dead: number,
  oldestPendingAgeSeconds: number | null,
  lastProcessedAt: string | null
}

BackupStatus = {
  lastBackupAt: string | null,
  lastBackupStatus: "success" | "failed" | "unknown",
  lastRestoreTestAt: string | null,
  lastRestoreTestStatus: "success" | "failed" | "unknown",
  rpoTargetHours: number,
  rtoTargetHours: number
}
```

---

## 6. Registre des erreurs

| Code | HTTP | Signification | Détails attendus |
|---|---|---|---|
| `VALIDATION_ERROR` | 400 | Validation échouée | `[{ field, issue }]` |
| `MALFORMED_REQUEST` | 400 | JSON invalide | — |
| `IDEMPOTENCY_CONFLICT` | 409 | Même clé, corps différent | — |
| `UNAUTHENTICATED` | 401 | Session absente ou expirée | — |
| `AUTH_INVALID_CREDENTIALS` | 401 | Identifiants invalides | Message unique |
| `AUTH_EMAIL_NOT_VERIFIED` | 403 | E-mail non vérifié | — |
| `ACCOUNT_SUSPENDED` | 403 | Compte suspendu | — |
| `PERMISSION_DENIED` | 403 | Permission ou contexte insuffisant | — |
| `CSRF_INVALID` | 403 | Jeton CSRF absent/invalide | — |
| `SELF_APPROVAL_FORBIDDEN` | 403 | Auto-approbation tentée | — |
| `FORBIDDEN_ARCHIVE` | 403 | Archive connue mais accès refusé (existence publique) | — |
| `NOT_FOUND` | 404 | Ressource inexistante ou masquée | — |
| `METHOD_NOT_ALLOWED` | 405 | Méthode non supportée | — |
| `CONFLICT` | 409 | Conflit générique | — |
| `INVALID_TRANSITION` | 409 | Transition de statut interdite | `{ from, to }` |
| `DUPLICATE_APPROVER` | 409 | Même approbateur déjà enregistré | — |
| `VERSION_APPROVAL_INVALIDATED` | 409 | Approbations caduques | `{ currentVersionId }` |
| `CASE_ALREADY_OPEN` | 409 | Dossier de vérification déjà ouvert | `{ caseId }` |
| `FILE_IN_PUBLISHED_CONTENT` | 409 | Fichier lié à du contenu publié | — |
| `CANDIDATE_LACKS_PERMISSION` | 409 | Candidat sans permission requise | `{ missingPermissions[] }` |
| `CANDIDATE_NOT_ELIGIBLE` | 409 | Candidat en conflit ou indisponible | `{ reason }` |
| `TRANSLATION_EXISTS` | 409 | Traduction déjà existante | `{ lang }` |
| `EMAIL_TAKEN` | 409 | E-mail déjà utilisé | — |
| `FILE_NOT_VERIFIED` | 409 | Fichier non vérifié | — |
| `SLA_SUSPENDED` | 409 | Action impossible pendant suspension SLA | — |
| `OBJECT_MISSING` | 409 | Objet absent du stockage | — |
| `SIZE_MISMATCH` | 409 | Taille déclarée ≠ taille réelle | — |
| `SCAN_INFECTED` | 409 | Fichier infecté | — |
| `RIGHTS_NOT_GRANTED` | 409 | Droits de diffusion absents | — |
| `FILE_NOT_CLEAN` | 409 | Fichier non propre pour publication | — |
| `FILE_TOO_LARGE` | 413 | Fichier trop volumineux | `{ maxBytes }` |
| `QUOTA_EXCEEDED` | 413 | Quota de stockage dépassé | `{ quotaBytes }` |
| `MIME_NOT_ALLOWED` | 415 | Type de fichier interdit | `{ mimeType }` |
| `TOKEN_EXPIRED` | 410 | Jeton expiré | — |
| `TOKEN_INVALID` | 400 | Jeton invalide ou consommé | — |
| `RATE_LIMITED` | 429 | Trop de requêtes | `retryAfter` |
| `INTERNAL_ERROR` | 500 | Erreur interne | `requestId` |
| `SEARCH_UNAVAILABLE` | 503 | Moteur indisponible | — |
| `SERVICE_UNAVAILABLE` | 503 | Maintenance | — |

**Codes supprimés / dépréciés :**

- `EMAIL_NOT_VERIFIED` → utiliser `AUTH_EMAIL_NOT_VERIFIED`.
- `INVALID_STATUS` → utiliser `INVALID_TRANSITION`.
- `NO_CANDIDATE` → ne pas utiliser comme erreur ; retourner 200 avec une liste vide.

---

## 7. Découpage backend attendu (modules, services, classes)

Cette section traduit le contrat en structure d'implémentation. Elle ne contient pas de code.

### 7.1 Modules

| Module | Responsabilité | Dépend de |
|---|---|---|
| `auth` | inscription, vérification, connexion, sessions, CSRF, mots de passe | users, audit, notifications, outbox |
| `users` / `profiles` | profils, préférences, rôles utilisateur | auth, permissions |
| `organizations` | annuaire, memberships, traductions, géolocalisation | verification, permissions |
| `verification` | dossiers, justificatifs, décisions | organizations, files, permissions |
| `archives` | catalogue, traductions, visibilité/sensibilité, spécialisations | files, search, permissions |
| `submissions` | machine à états, versions, décisions, publication | moderation, archives, audit, notifications |
| `moderation` | recommandations, affectations, disponibilités, SLA | permissions, audit, notifications |
| `permissions` | rôles, permissions, policies contextuelles | users, organizations |
| `files` | intentions, URLs signées, vérification, quarantaine | adapters storage, audit |
| `search` | indexation, requêtes, repli PostgreSQL | outbox, archives |
| `notifications` | notifications in-app, préférences, e-mails | outbox, emailer |
| `reports` / `reexaminations` | signalements, réexamens | archives, permissions, audit |
| `audit` | journal d'audit | pg |
| `outbox` | file transactionnelle, workers, idempotence | pg, adapters |
| `retention` | politiques, purges, anonymisation | archives, files, audit |
| `stats` | agrégats publics et admin | pg |
| `admin` | orchestration des opérations d'administration | tous les modules concernés |

### 7.2 Services principaux

```text
AuthService
SessionService
CsrfService
AuthorizationService
UserService
OrganizationService
VerificationService
ArchiveService
SubmissionService
ModerationService
AssignmentService
AvailabilityService
DecisionService
PublicationService
FileService
UploadIntentService
SearchService
NotificationService
ReportService
ReexaminationService
AuditService
OutboxService
RetentionService
StatsService
```

### 7.3 Repositories principaux

```text
UserRepository
SessionRepository
AuthTokenRepository
OrganizationRepository
MembershipRepository
VerificationCaseRepository
ArchiveRepository
ArchiveTranslationRepository
ArchiveFileRepository
SubmissionRepository
ContentVersionRepository
ReviewDecisionRepository
ReviewAssignmentRepository
AssignmentRecommendationRepository
ModeratorAssignmentRepository
ModeratorAvailabilityRepository
FileRepository
NotificationRepository
OutboxRepository
AuditLogRepository
RetentionRepository
```

### 7.4 Adaptateurs

```text
StorageAdapter        // R2 : URL présignée PUT, HeadObject, suppression
ImageAdapter          // Cloudinary : signature, upload, vérification, suppression
EmailAdapter          // fournisseur transactionnel
SearchAdapter         // Meilisearch + fallback PostgreSQL
```

### 7.5 Workers

- `outbox-email`
- `outbox-search`
- `assignment-recommender` (nouveau, déclenché à la soumission)
- `sla-ticker`
- `sla-escalation`
- `session-purge`
- `file-verify`
- `retention-runner`
- `search-consistency`

---

## 8. Décisions contractuelles

| Réf. | Sujet | Décision retenue ou proposée | Section |
|---|---|---|---|
| C-01 | Session et permissions | Exposer rôles, portées et permissions effectives | §2.4 |
| C-02 | Notifications | Ajouter les routes de notification et préférences | §4.11 |
| C-03 | DTO des routes | DTO de référence pour les écrans structurants | §5 |
| C-04 | Codes d'erreur | Registre unique ; supprimer les alias | §6 |
| C-05 | Contributeur | Inclure soumetteur, project contributors et auteurs de versions | §3.5 |
| C-06 | Affectation automatique | Recommandation automatique à la soumission + régénération admin | §4.6 |
| C-07 | File « non affecté » | Filtre `assignment=unassigned` réservé admin/national | §4.6 |
| C-08 | Traduction FR | FR obligatoire à la soumission et à la publication | §3.6 |
| C-09 | Cloudinary | Upload signé multipart + `complete` avec revalidation serveur | §4.9.2 |
| C-10 | Vérification | `GET /organizations/:id/verification-cases` + résolution serveur | §4.4 |
| C-11 | Mes organisations | `GET /me/organizations` | §4.3 |
| C-12 | Langue du profil | `PATCH /me/lang` | §4.2 |
| C-13 | Liens e-mail | `/verification-email` et `/reinitialisation`, via configuration | §4.1 |
| C-14 / D-V1-07 | Versions/corrections | **Décision V1** : changement majeur calculé par liste de champs | §3.11/§4.5/§4.6 |
| C-15 | Affectations | Routes de lecture des affectations, recommandations, éligibles | §4.6 |
| C-16 | Rôles admin | POST grant + DELETE revoke, page frontend | §4.12 |
| C-17 | CSRF | Double-submit + `X-CSRF-Token` | §1.8 |
| C-18 | Cookies/CORS | Même domaine enregistrable recommandé ; preview via proxy/domaines | §1.8 |
| C-19 | 403/404 | 404 pour les contenus sensibles non accessibles | §1.9 |
| C-20 | Publication | Permission `submission.publish` | §2.2 |
| C-21 | Cloudinary sensible | Pas d'URL publique ; proxy ou URL signée | §4.9.2 |
| C-22 | Erreurs localisées | Code source de vérité, messages localisés côté serveur | §1.3/§6 |
| C-23 | `NO_CANDIDATE` | 200 avec liste vide, pas de code d'erreur | §4.6 |
| C-24 / D-V1-02 | Rate limiting | **Décision V1** : 30 échecs / 15 min / IP et 10 échecs / 15 min / compte | §1.8 |
| C-25 | Filtre catégorie | `category` ajouté à `GET /archives` | §4.5 |
| C-26 | Carte | Un seul `/map/points` | §4.3/§4.10 |
| C-27 | Repli linguistique | `meta.resolvedLang` et `meta.translationFallback` | §1.7 |
| C-28 | Mode renforcé | `approvalMode`, `officialStatus`, sources dans le détail soumission | §5.7 |
| C-29 / D-V1-03 | Signalements/réexamens | **Décision V1** : signalements complets ; réexamens admin sans page utilisateur | §3.12/§4.8 |
| C-30 | Idempotence | Routes marquées et comportement défini | §1.6 |
| C-31 | Tris/filtres | Listes blanches par route | §1.5 |
| C-32 | SLA | `slaRemainingSeconds`, `slaStatus` | §5.7 |
| C-33 | Détail soumission | Permission `submission.read:detail` | §2.2 |
| C-34 | Critères d'acceptation | Tests de contrat déterministes | §9 |
| C-35 | Absences | PATCH/DELETE + propositions de remplacement | §4.7 |
| C-36 | Traductions | PATCH/DELETE | §4.3/§4.5 |
| C-37 / D-V1-04 | Préférences notifications | **Décision V1** : in-app toujours actif, opt-out e-mail partiel | §3.12/§4.11/§5.9 |
| C-38 | Révocation session | `session.revoke:own` | §2.2 |
| C-39 / D-V1-06 | Audit admin | **Décision V1** : habilitation explicite, accès audité | §2.2/§4.12 |
| C-40 | Santé/sauvegardes | `/health`, `/ready`, `/admin/backups/status` | §4.12 |
| C-41 | Routes orphelines | Matrice de couverture à valider | §4 |
| C-42 | Détail soumission | Inclure décisions, affectations, historique récent | §5.7 |

---

## 9. Tests de contrat minimaux

Ces tests doivent être exécutés côté backend et côté frontend (mocks ou recette) avant de considérer le contrat stable.

- [ ] `GET /auth/session` retourne `roles`, `permissions`, `organizations` et `csrfToken` conformes au DTO.
- [ ] Une route protégée sans session retourne `401 UNAUTHENTICATED`.
- [ ] Une écriture sans `X-CSRF-Token` retourne `403 CSRF_INVALID`.
- [ ] `POST /auth/register` puis `verify-email` puis `login` fonctionne de bout en bout.
- [ ] Les liens e-mail pointent vers `/verification-email` et `/reinitialisation`.
- [ ] `GET /me/organizations` retourne les structures non publiées du représentant.
- [ ] `PATCH /me/lang` met à jour la langue et les e-mails suivants.
- [ ] `GET /archives` accepte les filtres documentés, dont `category`.
- [ ] Un brouillon sans traduction FR peut exister ; `POST /submissions` refuse une soumission sans traduction FR.
- [ ] `POST /submissions` calcule `approvalMode` et `requiredApprovals` côté serveur.
- [ ] Un contributeur ne peut pas approuver sa soumission (`SELF_APPROVAL_FORBIDDEN`).
- [ ] Deux approbateurs distincts font passer une archive `dual` à `approved`.
- [ ] Le même approbateur deux fois retourne `DUPLICATE_APPROVER`.
- [ ] Une modification majeure invalide les approbations (`VERSION_APPROVAL_INVALIDATED`).
- [ ] Une modification de la traduction FR marque `isMajorChange=true` ; une modification de `tags` ou de la traduction EN ne le marque pas.
- [ ] `PATCH /me/notification-preferences` refuse la désactivation de `security` et ignore toute tentative sur les notifications in-app.
- [ ] Le rate limiting de connexion applique 10 échecs par compte et 30 par IP sur 15 minutes, avec `Retry-After`.
- [ ] `GET /moderation/queue?assignment=unassigned` est refusé à un modérateur non admin.
- [ ] `GET /submissions/:id` contient `approvalProgress`, `assignments`, `decisions`.
- [ ] `GET /submissions/:id/assignments/recommendations` retourne une liste vide avec 200 si aucun candidat.
- [ ] `POST /files/upload-intents` retourne le contrat R2 ou Cloudinary attendu.
- [ ] `POST /files/:id/complete` rejette un `SIZE_MISMATCH` et un `SCAN_INFECTED`.
- [ ] Un fichier confidentiel n'est pas accessible par un non-habilité (404).
- [ ] `GET /search` retourne `meta.degraded` et `meta.resolvedLang`.
- [ ] `GET /notifications`, `unread-count` et marquage lu fonctionnent.
- [ ] `POST /submissions/:id/publish` exige `submission.publish` et les conditions de publication.
- [ ] `POST /admin/users/:id/roles` et `DELETE /admin/users/:id/roles/:userRoleId` sont audités.
- [ ] `GET /admin/backups/status` retourne les états sans secret.
- [ ] Une erreur inconnue retourne `INTERNAL_ERROR` avec `requestId` et sans stack trace.

---

## 10. Décisions V1 retenues

Les huit points ouverts ont été tranchés pour la V1. Ils restent modifiables par avenant explicite.

| Réf. | Sujet | Décision V1 |
|---|---|---|
| D-V1-01 | Domaines et cookies | Même domaine enregistrable ; cookie host-only sur l'API ; CSRF par jeton JSON + cookie ; preview via proxy same-origin ou domaine dédié ; `SameSite=None` interdit |
| D-V1-02 | Rate limiting | 10 échecs/15 min par compte, 30/15 min par IP, stockage PostgreSQL, `Retry-After` |
| D-V1-03 | Signalements/réexamens | Signalements complets en V1 ; réexamens backend et admin uniquement, sans page utilisateur |
| D-V1-04 | Préférences de notification | In-app toujours actif ; opt-out e-mail limité aux catégories non critiques ; sécurité et compte non désactivables |
| D-V1-05 | Cloudinary | Upload signé uniquement ; revalidation serveur ; aucune URL publique pour le non-public |
| D-V1-06 | `audit.read` admin | Pas d'accès automatique ; habilitation explicite par superadmin ; accès audité |
| D-V1-07 | `isMajorChange` | Calcul serveur par liste de champs majeurs ; tout champ non listé est majeur par défaut |
| D-V1-08 | Rétention | Matrice §3.13 ; conservation permanente des archives et du workflow de modération en V1 |

### Points résiduels hors contrat API

1. **Conformité légale togolaise** : vérifier les durées de conservation, l'anonymisation et l'autorité compétente avant production.
2. **Hébergement et sauvegardes** : confirmer le fournisseur, le RPO/RTO et la procédure de restauration.
3. **Droits de diffusion** : valider le modèle juridique des autorisations de publication.
4. **SLA** : valider les délais cibles et les jours fériés.

---

## 11. Journal des versions

| Version | Date | Nature |
|---|---|---|
| 0.1 | 23/10/2026 | Création du contrat API V1 à partir des deux CDC et du rapport de cohérence |
| 0.2 | 23/10/2026 | Clarification du test de traduction FR : brouillon autorisé, soumission refusée sans FR |
| 0.3 | 23/10/2026 | Décisions V1 sur domaines/cookies, rate limiting, signalements/réexamens, préférences, Cloudinary, audit, changement majeur et rétention ; mise à jour du statut du contrat |

---

*Fin du contrat `API-CONTRACT-V1.0`. Les documents source ne sont pas modifiés. Toute correction doit être validée puis reportée dans `CAHIER_DES_CHARGES_BACKEND.md` et `CAHIER_DES_CHARGES_FRONTEND.md`.*
