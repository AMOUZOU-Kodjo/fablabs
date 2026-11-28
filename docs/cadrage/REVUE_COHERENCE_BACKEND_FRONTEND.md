# REVUE DE COHÉRENCE — BACKEND / FRONTEND

## Projet : Archives des FabLabs au Togo

| Métadonnée | Valeur |
|---|---|
| Objet | Audit de cohérence des cahiers des charges Backend et Frontend |
| Documents audités | `CAHIER_DES_CHARGES_BACKEND.md` (`CDC-BACKEND-V1.0`) et `CAHIER_DES_CHARGES_FRONTEND.md` (`CDC-FRONTEND-V1.0`) |
| Date de la revue | 23 octobre 2026 |
| Rôle | Auditeur technique senior |
| Statut | Rapport de revue — aucune modification des documents source |
| Portée | Analyse documentaire uniquement ; aucun code applicatif produit ou modifié |

> Ce rapport ne modifie pas silencieusement les deux cahiers des charges. Les corrections proposées doivent être appliquées après instruction explicite. Les références `§` renvoient aux sections des documents source.

---

## 1. Synthèse exécutive

Les deux documents sont matures, structurés et globalement alignés sur les principes du projet : API REST versionnée, sessions par cookie `httpOnly`, RBAC contextuel, double approbation, affectation proposée puis confirmée, bilingue FR/EN, stockage R2/Cloudinary et absence de TypeScript.

Cependant, la revue relève **des écarts de contrat API qui empêchent une implémentation frontend sereine**, notamment :

- le payload exact de `GET /auth/session` ne contient pas de liste de permissions exploitable par `usePermission` ;
- plusieurs écrans frontend reposent sur des routes absentes du catalogue backend : notifications, « mes organisations », `PATCH /me/lang`, listing des affectations/propositions, résolution des dossiers de vérification ;
- plusieurs routes existent mais sans schéma de requête/réponse (archives, soumissions, dossier de modération), ce qui rend les critères d'acceptation non testables ;
- la nomenclature des codes d'erreur est incomplète et contient des divergences de nommage (`EMAIL_NOT_VERIFIED` vs `AUTH_EMAIL_NOT_VERIFIED`) ;
- la génération « automatique » des propositions d'affectation est contredite par une route réservée aux administrateurs ;
- la définition du « contributeur » protégé contre l'auto-approbation est plus étroite côté backend que l'exigence fonctionnelle ;
- le flux Cloudinary n'est pas contractualisé (PUT ou POST, signé ou non) ;
- le caractère obligatoire d'une traduction FR pour publier contredit l'affichage frontend « FR et/ou EN ».

**Décompte des constatations :**

| Catégorie | Nombre |
|---|---:|
| Bloquant pour commencer l'implémentation | 16 |
| Bloquant pour la mise en production | 6 |
| Important | 20 |
| Amélioration facultative | 8 |

**Verdict global :** les deux cahiers ne sont **pas prêts pour un démarrage d'implémentation complet**. Ils permettent de démarrer les fondations (authentification, lecture publique, modèle de données), mais les contrats B1 doivent être tranchés avant de développer les espaces membre, modération, vérification, notifications et fichiers. La mise en production est conditionnée à la levée des points B2.

---

## 2. Méthode et limites

- Lecture intégrale des deux documents (2 237 lignes backend, 757 lignes frontend).
- Vérification croisée des routes, méthodes, paramètres, statuts, rôles, permissions, erreurs, critères d'acceptation et décisions ouvertes.
- Aucun test d'exécution n'a été réalisé : les documents ne contiennent pas de code.
- Les divergences internes au backend sont signalées lorsqu'elles impactent le frontend ou la testabilité.
- Les propositions de correction sont formulées dans ce rapport ; **les documents source restent inchangés**.

---

## 3. Verdict par point de contrôle

| # | Point de contrôle | Statut | Constatations principales |
|---|---|---|---|
| 1 | Concordance des routes, méthodes, paramètres et réponses | **Non conforme** | Routes absentes ou ambiguës, DTO non spécifiés, codes d'erreur divergents (C-01 à C-16, C-23 à C-26, C-30, C-40). |
| 2 | Statuts d'archives, transitions et messages | **Partiellement conforme** | Libellés FR/EN alignés ; contradiction FR obligatoire vs FR/EN (C-08) ; versionnement et changement majeur non contractualisés (C-14). |
| 3 | Rôles, permissions, périmètres et actions | **Partiellement conforme** | Matrice backend cohérente ; exposition des permissions absente (C-01), publication sans permission dédiée (C-20), listing des affectations absent (C-15). |
| 4 | Protection des archives sensibles | **Partiellement conforme** | Règles fortes côté backend ; politique 403/404 non tranchée (C-19), risque Cloudinary (C-21), signal de repli absent (C-27). |
| 5 | Double approbation par deux personnes distinctes | **Conforme sur le principe** | Contraintes SQL et contrôles applicatifs cohérents ; à préciser sur la notion de « contributeur » (C-05). |
| 6 | Impossibilité pour un contributeur d'approuver sa soumission | **Partiellement conforme** | Seul `submitter_id` est exclu ; les autres contributeurs déclarés ne le sont pas (C-05). |
| 7 | Affectation proposée automatiquement puis confirmée/corrigée | **Non conforme / ambigu** | Génération automatique annoncée mais route réservée aux admins ; pas de listing des propositions/éligibles (C-06, C-15). |
| 8 | Absences et remplaçants habilités | **Partiellement conforme** | Routes de déclaration présentes ; édition/annulation et propositions de remplacement non exposées (C-35). |
| 9 | Upload R2 et intégration Cloudinary | **Partiellement conforme** | R2 correctement décrit ; Cloudinary non contractualisé (C-09, C-21). |
| 10 | Recherche, pagination, filtres, accès aux résultats | **Partiellement conforme** | Pagination alignée ; filtre `category` absent de `/archives` (C-25), signal `degraded` à préciser (C-27), carte redondante (C-26). |
| 11 | Bilinguisme et traductions manquantes | **Partiellement conforme** | Repli FR prévu ; signal de repli absent côté API (C-27), `PATCH /me/lang` absent (C-12), FR obligatoire à la publication (C-08). |
| 12 | Notifications, erreurs réseau, sessions, chargements | **Partiellement conforme** | Sessions et erreurs réseau bien traitées ; API notifications absente (C-02), localisation des erreurs non tranchée (C-22). |
| 13 | Critères d'acceptation et testabilité | **Partiellement conforme** | Critères nombreux mais plusieurs ambiguïtés et une couverture incomplète des contrats (C-34). |
| 14 | Hypothèses, dépendances, décisions non validées, risques | **Conforme** | Bien documentés ; à consolider avec les décisions issues de ce rapport. |
| 15 | Stack React, Node.js, Express, PostgreSQL, JavaScript sans TypeScript | **Conforme** | Aucune trace de TypeScript ; backend et frontend alignés sur JavaScript ESM (D-01, FD-01). |

---

## 4. Constatations bloquantes pour commencer l'implémentation

### C-01 — `GET /auth/session` n'expose pas les permissions nécessaires à `usePermission`

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.3 (`GET /auth/session` renvoie « Profil + rôles actifs + périmètres ») et §12.3 (matrice de permissions) ↔ Frontend §14.1 (`usePermission(code, context)`) et FO-02 (liste `permissions[]` à confirmer).
- **Constat** : le frontend fonde l'affichage conditionnel sur des codes de permission contextuels, mais le backend ne précise ni la liste exacte des permissions renvoyées, ni leur format, ni leur caractère effectif ou candidat. Les périmètres sont mentionnés sans schéma.
- **Risque concret** : chaque développeur frontend interprétera différemment les rôles ; des boutons seront affichés à tort ou masqués inutilement. Le frontend pourrait être tenté de réimplémenter la matrice d'autorisation, ce qui viole FD-07.
- **Résolution recommandée** : définir dans le backend un DTO de session explicite, par exemple `{ user, roles: [{ code, scopeType, scopeId, validTo }], permissions: [{ code, scope, context }], organizations: [...] }`. À défaut, documenter une fonction de dérivation officielle côté backend. Ajouter un test de contrat frontend/backend.

### C-02 — API de notifications absente du catalogue REST

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §20.2 et §11.42 (table `notifications`, types V1) ↔ Frontend §16.5 (cloche, liste, marquage lu) et §3.1 objectif 9.
- **Constat** : le backend décrit la persistance et les e-mails, mais aucune route `GET /notifications`, `PATCH /notifications/:id/read`, ni compteur de non-lues n'est définie. Les préférences de notification sont mentionnées sans table ni route.
- **Risque concret** : l'écran de notifications ne peut pas être implémenté ; le marquage « lu » et les préférences resteront non spécifiés, avec risque d'incohérence entre notifications in-app et e-mails.
- **Résolution recommandée** : ajouter au catalogue : `GET /notifications` (pagination, filtre `unread`), `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `GET /notifications/unread-count`, et les routes de préférences si l'opt-out est conservé en V1.

### C-03 — Schémas de requête/réponse absents pour les routes structurantes

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14 (catalogue REST) ↔ Frontend §9.2 à §9.4, §16.2, §17.4 (écrans dépendant de champs précis).
- **Constat** : seules quelques routes (upload-intents, erreurs, pagination) ont un exemple de payload. Les routes `POST /archives`, `PATCH /archives/:id`, `GET /archives/:id`, `GET /submissions/:id`, `POST /submissions`, `POST /submissions/:id/corrections`, `GET /organizations/:id` et `GET /moderation/queue` n'indiquent ni les champs attendus, ni les champs retournés.
- **Risque concret** : le frontend ne peut pas savoir comment afficher le mode d'approbation, la progression 1/2, l'historique, les fichiers, les droits de diffusion ou la sensibilité. Les critères d'acceptation ne sont pas vérifiables.
- **Résolution recommandée** : ajouter un dictionnaire de DTO par route (requête, réponse 2xx, erreurs), avec exemples JSON. Priorité : dossier de modération, détail d'archive, création/soumission, détail d'organisation, file de modération.

### C-04 — Nomenclature des codes d'erreur incomplète et divergente

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.3 à §14.10 (codes utilisés) et §14.11 (nomenclature) ↔ Frontend §12.1 (mapping explicite des erreurs).
- **Constat** : plusieurs codes utilisés dans les tableaux de routes ne figurent pas dans la nomenclature, ou portent un nom différent. Exemples : `EMAIL_NOT_VERIFIED` (T-03, §14.8) vs `AUTH_EMAIL_NOT_VERIFIED` (§14.11, frontend) ; `EMAIL_TAKEN`, `TRANSLATION_EXISTS`, `FILE_NOT_VERIFIED`, `SLA_SUSPENDED`, `INVALID_STATUS`, `OBJECT_MISSING`, `SIZE_MISMATCH`, `SCAN_INFECTED`, `RIGHTS_NOT_GRANTED`, `FILE_NOT_CLEAN`, `NO_CANDIDATE` ne sont pas tous définis au §14.11 ; plusieurs ne sont pas gérés par le frontend §12.1.
- **Risque concret** : messages génériques, tests d'acceptation impossibles, comportements divergents entre écrans, et risque de divulguer des détails internes si le frontend se rabat sur `error.message`.
- **Résolution recommandée** : créer un registre unique (code, statut HTTP, message FR, message EN, champs `details`, écran frontend associé). Aligner les tests backend et le mapping frontend sur ce registre.

### C-05 — La protection contre l'auto-approbation ne couvre que le soumetteur

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend D-10, §11.29 et §12.4 (« `moderator_id <> submissions.submitter_id` ») ↔ Frontend §14.2, §16.2 et F-11 (« contributeur sur sa soumission »).
- **Constat** : la règle SQL et applicative ne compare que l'approbateur au `submitter_id`. Un utilisateur déclaré dans `project_contributors`, ou membre de la même organisation que le soumetteur, pourrait approuver la contribution. L'exigence D-10 parle plus largement de « contributeur ».
- **Risque concret** : contournement fonctionnel de la double approbation pour des contributions collectives ; conflit d'intérêts non détecté, alors que la revue le présente comme bloquant en production (§22.3).
- **Résolution recommandée** : définir formellement « contributeur » (soumetteur, `project_contributors`, membres de l'organisation, auteurs de versions) et implémenter la vérification dans une policy unique. Ajouter des tests dédiés aux contributions collectives et à la même organisation.

### C-06 — « Affectation proposée automatiquement » contredite par une route réservée aux administrateurs

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend D-09, §17.1 étape 2 et §17.2 (proposition automatique générée à la soumission) ↔ Backend §12.3 (`moderation.recommend` réservé aux admins) et §14.8 (`POST .../recommendations`) ; Frontend §16.3 (bouton « Générer des propositions »).
- **Constat** : le workflow décrit une génération automatique à la soumission, mais le seul mécanisme exposé est une route manuelle réservée aux admins, et aucun worker/outbox dédié n'est prévu. Le frontend propose également une génération manuelle.
- **Risque concret** : soit les dossiers ne sont jamais proposés automatiquement, soit le frontend et le backend divergent sur le moment de la proposition. La garantie D-09 « sans candidat, dossier en attente + alerte » devient difficile à vérifier.
- **Résolution recommandée** : trancher explicitement : génération automatique à la soumission (événement outbox + worker) **et** route de régénération admin, ou génération uniquement manuelle. Mettre à jour D-09, §17.1, la matrice §12.3 et l'écran §16.3 en conséquence.

### C-07 — La file de modération frontend promet un filtre « non affecté » incompatible avec `read:assigned`

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.8 (`GET /moderation/queue` avec `submission.read:assigned`) et §12.3 ↔ Frontend §16.1 (filtres « type, région, statut, non affecté »).
- **Constat** : la file backend est une file de dossiers **assignés** à l'utilisateur. Le frontend propose un filtre des dossiers **non affectés**, qui relève d'un autre périmètre (admin/équipe nationale), sans route ni permission dédiée.
- **Risque concret** : filtre impossible à alimenter ; les dossiers sans candidat ou sans affectation resteront invisibles, alors que D-09 exige une alerte et un suivi.
- **Résolution recommandée** : soit ajouter une route `GET /moderation/queue?assignment=unassigned` avec permission adaptée (admin/équipe nationale), soit retirer le filtre du frontend et documenter l'écran d'alerte côté admin.

### C-08 — Traduction FR obligatoire à la publication vs saisie « FR et/ou EN »

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §13.1 (transition `approved → published` : « au moins une traduction `fr` ») et §10.1 (aucune contrainte des deux langues) ↔ Frontend §18 (« le contributeur saisit FR et/ou EN ») et F-17.
- **Constat** : le backend interdit la publication sans traduction française ; le frontend laisse entendre qu'une contribution peut être saisie uniquement en anglais.
- **Risque concret** : contenus approuvés mais impossibles à publier ; incompréhension des contributeurs anglophones ; critère F-17 silencieusement faux.
- **Résolution recommandée** : rendre la traduction FR obligatoire dès la soumission et l'indiquer dans le formulaire frontend, ou modifier la règle de publication pour accepter EN avec repli. Ajouter un test de contrat et un message d'erreur dédié.

### C-09 — Contrat Cloudinary non spécifié

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.9 (`upload-intents`, `provider: r2|cloudinary`), §16.2 (PUT direct) et §16.3 ↔ Frontend §15.2 (PUT ou POST selon configuration, unsigned ou signature, FO-05).
- **Constat** : le backend ne décrit que le flux PUT d'une URL présignée de type R2. Pour Cloudinary, ni la méthode, ni le mode de signature, ni le format multipart, ni le comportement de `POST /files/:id/complete` ne sont définis.
- **Risque concret** : l'upload d'images, logos, avatars et vignettes ne peut pas être implémenté sans décision arbitraire ; risque de configuration Cloudinary publique par erreur.
- **Résolution recommandée** : documenter deux contrats distincts (`r2` et `cloudinary`) : méthode, endpoint, champs, signature, expiration, taille, types autorisés, vérification au `complete`. Décider signed vs unsigned et l'aligner sur FO-05.

### C-10 — Dossiers de vérification : résolution `organizationId` / `caseId` et listing absent

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.6 (routes par `caseId`, `POST /organizations/:id/verification-cases`) ↔ Frontend §9.4 (`/verifier/:organizationId`, écran « Dossier de vérification »).
- **Constat** : le frontend ouvre un écran à partir d'un identifiant d'organisation, mais la plupart des opérations exigent un identifiant de dossier. Aucune route ne liste les dossiers d'une organisation ni ne résout le dossier actif.
- **Risque concret** : impossible de charger le dossier depuis la page organisation sans appel non documenté ; risque d'ouvrir plusieurs dossiers ou d'afficher le mauvais historique.
- **Résolution recommandée** : ajouter `GET /organizations/:id/verification-cases` (liste + dossier actif) et documenter la résolution `organizationId → caseId` ; ou faire porter les routes par `organizationId` avec résolution serveur du dossier actif.

### C-11 — Absence d'endpoint « mes organisations »

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.5 (`GET /organizations` orienté visiteur, `is_published`) ↔ Frontend §9.3 (`/espace/organisations` : « Mes structures », `GET /organizations` filtré).
- **Constat** : le frontend prévoit un espace listant les structures de l'utilisateur, y compris celles non publiées ou en cours de vérification. Le catalogue public ne permet pas de les obtenir de manière fiable.
- **Risque concret** : un représentant ne voit pas sa structure non publiée ; contournement probable par appels admin ou par filtrage côté client, avec fuite potentielle.
- **Résolution recommandée** : ajouter `GET /me/organizations` (ou `GET /organizations?mine=true`) avec permissions et champs adaptés (rôle, statut de vérification, droits).

### C-12 — `PATCH /me/lang` absent du catalogue backend

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.4 (`PATCH /me` uniquement) et §11.2 (`preferred_lang`) ↔ Frontend §18 (« `lang` persisté (`localStorage` + `PATCH /me/lang` si connecté) »).
- **Constat** : la route référencée par le frontend n'existe pas. Le champ `preferred_lang` existe en base, mais aucun contrat ne précise s'il est modifiable via `PATCH /me`.
- **Risque concret** : la langue préférée du compte ne sera pas mise à jour, ce qui affecte les e-mails et les réponses localisées.
- **Résolution recommandée** : soit ajouter `PATCH /me/lang`, soit documenter que `PATCH /me` accepte `preferredLang` / `lang` et aligner le frontend.

### C-13 — Chemins de liens e-mail incohérents

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §15.1 (lien frontend `/verify-email?token=…`) ↔ Frontend §9.2 et §13.1 (`/verification-email?token=`), ainsi que le lien de réinitialisation non spécifié côté backend.
- **Constat** : les chemins diffèrent (`verify-email` vs `verification-email`). Le chemin du lien de réinitialisation (`/reinitialisation`) n'est pas mentionné dans le backend.
- **Risque concret** : liens de vérification et de réinitialisation cassés en production, avec des comptes bloqués en `pending_verification`.
- **Résolution recommandée** : définir une constante de routes frontend partagée et la référencer dans les gabarits e-mail backend. Ajouter les deux liens aux tests d'acceptation.

### C-14 — Création de version, correction et « changement majeur » non contractualisés

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §13.1, §13.2, §11.28 (`content_versions`, `is_major_change`) et §14.8 (`POST /submissions/:id/corrections`) ↔ Frontend §9.3, §16.2, F-12 (message d'invalidation après modification majeure).
- **Constat** : le backend prévoit des versions et l'invalidation des approbations, mais aucune route ne précise comment une nouvelle version est créée, comment `is_major_change` est déterminé, ni le payload de correction. `PATCH /archives/:id` est décrit comme « modifier brouillon ou proposer version » sans contrat.
- **Risque concret** : impossible d'implémenter le parcours de correction et l'écran F-12 ; risque d'invalider ou de conserver à tort les approbations.
- **Résolution recommandée** : définir le modèle de version côté API : route de création de version, champs modifiables, règle de calcul de `is_major_change`, payload de `corrections`, comportement d'invalidation et réponse associée.

### C-15 — Listing des affectations, propositions et modérateurs éligibles absent

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.8 (routes en écriture `recommendations` et `assignments`) ↔ Frontend §16.3 (tableau des candidats, confirmer/corriger, liste des modérateurs éligibles).
- **Constat** : le frontend a besoin de lire les propositions, les affectations actives et les modérateurs éligibles. Aucune route `GET` correspondante n'est documentée.
- **Risque concret** : l'écran d'affectation ne peut afficher que des données saisies localement ; la correction manuelle et la traçabilité deviennent impossibles.
- **Résolution recommandée** : ajouter `GET /submissions/:id/assignments/recommendations`, `GET /submissions/:id/assignments` et `GET /moderators/eligible?scope=…` (ou inclure ces structures dans `GET /submissions/:id`).

### C-16 — Gestion des rôles administrateur ambiguë et page frontend absente

- **Gravité** : B1 — Bloquant pour commencer l'implémentation.
- **Exigences concernées** : Backend §14.10 (`POST /admin/users/:id/roles` « Accorder/retirer un rôle ») ↔ Frontend §3.1 objectif 7 (espaces admin « utilisateurs, rôles… ») et §9.4 (pages admin sans page rôles).
- **Constat** : une seule route POST est censée accorder et retirer un rôle, sans payload ni sémantique (action, scope, validité, justification). Aucune page frontend n'est prévue pour les rôles malgré l'objectif.
- **Risque concret** : opérations de rôle non auditables de manière fiable, ou page admin incomplète ; risque de conflit avec `system.role.grant` réservé au superadmin.
- **Résolution recommandée** : définir `POST /admin/users/:id/roles` (grant) et `DELETE /admin/users/:id/roles/:roleId` (revoke), avec scope et justification ; ajouter la page frontend et les critères d'acceptation associés.

---

## 5. Constatations bloquantes pour la mise en production

### C-17 — Protection CSRF non spécifiée pour les sessions cookie

- **Gravité** : B2 — Bloquant pour la mise en production.
- **Exigences concernées** : Backend §15.2 et §15.5 (cookie `httpOnly`, `SameSite=Lax`, CORS avec credentials) ↔ Frontend §12.1 (`fetch` avec `credentials: 'include'`) et §19.3.
- **Constat** : aucun mécanisme CSRF (token, double-submit, vérification d'`Origin`/`Referer`) n'est décrit. `SameSite=Lax` réduit le risque mais ne couvre pas tous les scénarios (sous-domaines, navigateurs, évolutions de configuration).
- **Risque concret** : actions d'écriture (soumission, décision, affectation, publication) déclenchées par un site tiers.
- **Résolution recommandée** : ajouter une protection CSRF explicite (token synchronisé ou double-submit) ou une vérification serveur stricte de l'`Origin`, et un test d'acceptation dédié.

### C-18 — Cookies et CORS inter-domaines non traités pour Pages/API

- **Gravité** : B2 — Bloquant pour la mise en production.
- **Exigences concernées** : Backend §15.5 (`SameSite=Lax`, liste blanche CORS) ↔ Frontend §22 (Preview `*.pages.dev`, staging, production sur domaines distincts).
- **Constat** : si le frontend et l'API ne partagent pas le même domaine enregistrable, un cookie `SameSite=Lax` n'est pas envoyé sur les requêtes `fetch` cross-site. Le cas des Preview Deployments `pages.dev` n'est pas traité.
- **Risque concret** : sessions non transmises en preview/staging, tests E2E impossibles, ou bascule précipitée vers `SameSite=None` sans analyse.
- **Résolution recommandée** : documenter les domaines par environnement, prévoir des domaines personnalisés pour la recette, et trancher `SameSite=Lax` vs `None` avec `Secure` et CSRF. Ajouter un test d'intégration navigateur.

### C-19 — Politique 403 vs 404 non tranchée

- **Gravité** : B2 — Bloquant pour la mise en production.
- **Exigences concernées** : Backend §12.4, §14.11 et O-12 (403 par défaut, 404 pour masquer l'existence) ↔ Frontend §12.1, F-05 et §17.4 (ne pas révéler l'existence d'un contenu sensible).
- **Constat** : la décision reste ouverte ; les routes mélangent `PERMISSION_DENIED`, `FORBIDDEN_ARCHIVE` et `NOT_FOUND`, et le frontend accepte « 403/404 ».
- **Risque concret** : oracle d'existence permettant d'énumérer des archives sensibles ; comportement frontend incohérent selon les ressources.
- **Résolution recommandée** : définir une règle par ressource (404 pour les archives `restricted`/`confidential`, 403 pour les ressources dont l'existence est publique) et l'appliquer à tous les endpoints, avec tests d'énumération.

### C-20 — Permission de publication absente et incohérente

- **Gravité** : B2 — Bloquant pour la mise en production.
- **Exigences concernées** : Backend §13.1 (`approved → published` par admin ou modérateur habilité), §14.8 (`POST /submissions/:id/publish` : `submission.decide` ou admin) et §12.3 (matrice sans `submission.publish`) ↔ Frontend §19.4 (aucune action de publication affichée sans droit).
- **Constat** : la matrice ne contient pas de permission de publication dédiée ; `submission.decide` est refusé à l'admin sauf affectation explicite, alors que la route autorise « ou admin ». Les conditions exactes diffèrent entre §13.1, §14.8 et §12.3.
- **Risque concret** : publication refusée à tort ou autorisée à tort ; impossible de tester proprement le workflow.
- **Résolution recommandée** : créer `submission.publish` (ou `archive.publish`) avec une matrice explicite par rôle, aligner §12.3, §13.1 et §14.8, et ajouter un test d'autorisation.

### C-21 — Risque de fuite d'images via URLs Cloudinary publiques

- **Gravité** : B2 — Bloquant pour la mise en production.
- **Exigences concernées** : Backend §16.1, §16.4 et §19.3 (accès selon `access_class`, jamais d'index public pour `restricted`/`confidential`) ↔ Frontend §15.2 et §17.4 (vignettes optimisées, pas de lien global vers le confidentiel).
- **Constat** : le document autorise des URLs Cloudinary publiques pour les images, sans préciser comment les images rattachées à une archive sensible sont protégées. Une URL CDN publique peut contourner les policies.
- **Risque concret** : fuite d'images ou de preuves visuelles malgré un contrôle d'accès correct sur l'API.
- **Résolution recommandée** : interdire les médias publics pour tout contenu non public ; utiliser des URLs signées/expirantes ou un proxy serveur pour les images sensibles ; documenter les transformations autorisées et les tests de fuite.

### C-22 — Localisation des messages d'erreur non tranchée

- **Gravité** : B2 — Bloquant pour la mise en production.
- **Exigences concernées** : Backend §9.3 (messages sûrs FR/EN) et §14.1 (`Accept-Language` pour « contenus traduits ») ↔ Frontend FO-03 et §18 (afficher `error.message` serveur ou traduire par code).
- **Constat** : le backend ne garantit pas explicitement que `error.message` est localisé selon `Accept-Language`. Le frontend n'a pas de stratégie arrêtée.
- **Risque concret** : erreurs en français dans l'interface anglaise, ou messages techniques exposés si le frontend affiche le serveur sans filtre.
- **Résolution recommandée** : décider que les codes d'erreur sont la source de vérité et que le frontend traduit par code, ou garantir `message` localisé côté serveur. Documenter la matrice code → message FR/EN.

---

## 6. Constatations importantes

### C-23 — `NO_CANDIDATE` : code d'erreur sur une réponse 200

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.8 (« `NO_CANDIDATE` (200 avec liste vide + alerte) ») et §14.11 (nomenclature) ↔ Frontend F-14 (état vide sans candidat).
- **Constat** : présenter `NO_CANDIDATE` comme une erreur alors que la réponse est 200 est ambigu ; le code n'est pas défini dans la nomenclature.
- **Risque concret** : le frontend peut traiter la réponse comme une erreur et masquer l'état vide.
- **Résolution recommandée** : retourner 200 avec `data: { candidates: [], alertCreated: true }` et éventuellement `meta.reason`, sans code d'erreur.

### C-24 — Contradiction sur la limite de connexion par IP

- **Gravité** : I — Important.
- **Exigences concernées** : Backend P-07 (« 10 tentatives / 15 min / compte et / IP ») ↔ Backend §15.4 (« par IP : 30 échecs / 15 min ») et T-02.
- **Constat** : deux valeurs différentes pour la même limite.
- **Risque concret** : paramétrage et test d'acceptation incohérents.
- **Résolution recommandée** : aligner P-07 et §15.4 sur une valeur unique, documenter la fenêtre et le comportement de verrouillage.

### C-25 — Filtre `category` absent de `GET /archives`

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.7 (`GET /archives` : type, region, organization, lang, dates) ↔ Frontend §17.1 (filtres « type, région, langue, structure, catégorie, plage de dates »).
- **Constat** : le catalogue frontend propose un filtre par catégorie que l'endpoint catalogue n'accepte pas explicitement.
- **Risque concret** : filtre silencieusement ignoré ou nécessitant `/search`, avec comportement différent.
- **Résolution recommandée** : ajouter `category` (et éventuellement `q`) à `GET /archives`, ou retirer le filtre du catalogue et rediriger vers `/search`.

### C-26 — Deux endpoints de carte redondants

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.5 (`GET /map/organizations`) et §14.10 (`GET /map/points`) ↔ Frontend §9.2 et §17.3 (`GET /map/points`).
- **Constat** : deux routes couvrent la carte, avec des schémas différents (l'une décrit id, nom, type, lat/lng, région ; l'autre est non documentée).
- **Risque concret** : implémentation dupliquée, réponses divergentes, maintenance confuse.
- **Résolution recommandée** : conserver une seule route `/map/points`, y intégrer les filtres région/type et documenter le schéma ; supprimer ou déprécier `/map/organizations`.

### C-27 — Signal de repli linguistique absent

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §10.1 et §14.1 (repli FR) ↔ Frontend §18 et F-17 (bandeau « traduction en cours ; version française affichée »).
- **Constat** : le backend applique le repli sans indiquer la langue réellement servie. Le frontend ne peut pas savoir qu'il affiche du FR en réponse à une demande EN.
- **Risque concret** : bandeau impossible à déclencher, critère F-17 non testable.
- **Résolution recommandée** : ajouter `meta.resolvedLang` ou `meta.translationFallback` dans les réponses de contenu, et le documenter dans les DTO.

### C-28 — Mode `reinforced`, `official_status` et sources officielles absents de l'interface

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §13.3, §17.5, §11.37 (`official_source_records`) ↔ Frontend §16.2 (en-tête du dossier : mode d'approbation) et §3.1 (modération).
- **Constat** : le frontend ne décrit ni l'affichage du mode `reinforced`, ni le statut officiel, ni la consultation des sources officielles. Aucune route n'est prévue pour gérer ces sources.
- **Risque concret** : l'approbation renforcée n'est pas distinguable de l'approbation simple ; le contrôle d'authenticité n'est pas opérationnel.
- **Résolution recommandée** : ajouter au dossier de modération les champs `approvalMode`, `officialStatus`, `officialSourceRecords` et une UI dédiée ; définir les routes de création/lecture des sources.

### C-29 — Signalements et réexamens sans parcours frontend

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.8 (`/content-reports`, `/reexaminations`) et §13.6 ↔ Frontend §3.1 (objectifs) et §9 (aucune page dédiée).
- **Constat** : les fonctionnalités backend de signalement et de réexamen n'ont pas d'écran associé (création, file de traitement, décision).
- **Risque concret** : fonctionnalités V1 inutilisables ; D-18 reste théorique.
- **Résolution recommandée** : ajouter les pages (public/membre pour signaler, modération pour traiter) et les critères d'acceptation, ou déclarer explicitement ces fonctions hors V1 frontend.

### C-30 — `Idempotency-Key` non spécifié par route

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.1 (routes marquées) et §14.3 à §14.10 (aucune route marquée) ↔ Frontend §12.3 (clé générée sur soumissions et décisions).
- **Constat** : le frontend prévoit l'en-tête, mais le backend ne liste pas les routes concernées ni le comportement en cas de doublon (réponse rejouée, conflit, expiration).
- **Risque concret** : double soumission ou double décision en cas de retry réseau.
- **Résolution recommandée** : marquer les routes concernées, définir la durée de conservation des clés, la réponse en doublon et les tests.

### C-31 — Listes blanches de tri et de filtres non définies

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.1 (`sort=field:asc|desc`) ↔ Frontend §10.3 et §16.1 (tri par SLA, filtres).
- **Constat** : aucune route ne précise les champs triables/filtrables. Le tri par `sla_due_at` est cité sans contrat.
- **Risque concret** : erreurs 400 imprévues, tri non sécurisé ou incohérent.
- **Résolution recommandée** : documenter par route les champs triables, les filtres autorisés et la valeur par défaut ; refuser explicitement le reste.

### C-32 — Champs calculés serveur manquants pour le SLA

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §17.4 et §11.27 (`sla_due_at`, `sla_elapsed_ms`) ↔ Frontend §16.1 (« délai restant calculé côté serveur si fourni ; sinon local à titre indicatif »).
- **Constat** : le backend ne précise pas s'il renvoie le temps restant ou l'échéance. Le frontend prévoit un calcul local de secours, avec risque de divergence.
- **Risque concret** : couleurs et priorités différentes entre serveur et client.
- **Résolution recommandée** : ajouter `slaRemainingSeconds`, `slaStatus` et `slaDueAt` au DTO de file et de dossier.

### C-33 — Permissions de `GET /submissions/:id` trop vagues

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.8 (« Détail — selon rôle ») et §12.3 ↔ Frontend §9.3, §9.4 et §16.2 (accès soumetteur, modérateur, admin).
- **Constat** : la permission n'est pas nommée ; on ne sait pas qui peut voir les décisions, l'historique, les pièces ou les commentaires.
- **Risque concret** : fuite d'informations ou impossibilité d'afficher le dossier selon le persona.
- **Résolution recommandée** : définir une permission (`submission.read:detail`) avec règles contextuelles explicites et champs retournés par rôle.

### C-34 — Critères d'acceptation ambigus ou incomplets

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §22.2 (T-01 à T-28) et §22.3 ↔ Frontend §21.2 (F-01 à F-22).
- **Constat** : certains critères admettent plusieurs résultats (« 403/404 », « mode dégradé ou 503 », « rejet contrainte/service »), d'autres sont conditionnels (« si AV dispo »), ou dépendent de champs non contractualisés (progression 1/2, bandeau de repli, notifications). La couverture n'inclut pas les notifications, la carte, les rôles, Cloudinary et les réexamens.
- **Risque concret** : critères non reproductibles en CI, recette subjective.
- **Résolution recommandée** : rendre chaque critère déterministe (statut HTTP, code, champ attendu), ajouter les scénarios manquants et les tests de contrat.

### C-35 — Absences : édition/annulation et propositions de remplacement non exposées

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §17.3 et §14.8 (GET/POST `/moderation/availability`) ↔ Frontend §16.4 (calendrier, dossiers affectés, proposition de remplaçant).
- **Constat** : aucune route pour modifier ou annuler une absence ; aucune route pour lire les propositions de remplacement liées à une absence.
- **Risque concret** : absence erronée non corrigeable, remplacement non pilotable depuis l'UI.
- **Résolution recommandée** : ajouter `PATCH/DELETE /moderation/availability/:id` et `GET /moderation/availability/:id/replacement-proposals`, ou intégrer les propositions dans la réponse.

### C-36 — Traductions : seulement création, pas de mise à jour/suppression

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.5 et §14.7 (`POST .../translations`, `TRANSLATION_EXISTS`) ↔ Frontend §9.3 (éditeur de brouillon, traductions) et §18.
- **Constat** : le frontend doit éditer les traductions d'un brouillon, mais seules les créations sont documentées.
- **Risque concret** : impossible de corriger une faute ou une traduction erronée après création.
- **Résolution recommandée** : ajouter `PATCH /archives/:id/translations/:lang` et `DELETE`, ou documenter que `PATCH /archives/:id` remplace les traductions.

### C-37 — Préférences de notification non spécifiées

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §20.2 (opt-out possible, notifications de sécurité non désactivables) ↔ Frontend §16.5 (notifications) et §3.1.
- **Constat** : aucune table, route ou champ ne porte les préférences.
- **Risque concret** : promesse d'opt-out non implémentable ; risque d'envoyer des e-mails non désirés.
- **Résolution recommandée** : ajouter une table `notification_preferences` et les routes associées, ou retirer l'opt-out de la V1.

### C-38 — Révocation de session protégée par `profile.read:own`

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.4 (`DELETE /me/sessions/:id` avec `profile.read:own`) ↔ Frontend §19.3 (bouton révoquer par session).
- **Constat** : une action d'écriture est protégée par une permission de lecture. Le nom de la permission ne correspond pas à l'effet.
- **Risque concret** : incohérence d'audit et de matrice ; difficulté à vérifier les droits.
- **Résolution recommandée** : introduire `profile.session.revoke:own` (ou équivalent) et l'ajouter à la matrice.

### C-39 — `audit.read` admin conditionnel vs pages frontend supposées accessibles

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §12.3 (`audit.read` : admin ◻️ si habilité) et §14.10 ↔ Frontend §9.4 (`/admin/audit` et `/admin/sante` avec `audit.read`).
- **Constat** : le frontend suppose que l'admin dispose d'`audit.read`, alors que la matrice le rend conditionnel.
- **Risque concret** : écrans admin en 403 inattendus ou navigation incohérente.
- **Résolution recommandée** : préciser l'habilitation requise et gérer le 403 dans l'UI ; ou accorder `audit.read` à l'admin avec audit systématique.

### C-40 — Santé et sauvegardes : routes hors catalogue API

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §23.4 (`/health`, `/ready`) et §21 (sauvegardes) ↔ Frontend §9.4 (`/admin/sante` : outbox, search, sauvegardes) et §22.
- **Constat** : les routes de santé ne sont pas dans le catalogue `/api/v1`, et aucune route n'expose l'état des sauvegardes ou la dernière restauration testée.
- **Risque concret** : la page « santé » ne peut pas afficher l'état des sauvegardes ; supervision partielle.
- **Résolution recommandée** : documenter `/health` et `/ready` hors `/api/v1` (ou les inclure), et ajouter `GET /admin/backups/status` si la page doit afficher les sauvegardes.

### C-41 — Routes backend non mappées côté frontend

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.3 à §14.10 (routes existantes) ↔ Frontend §9 (pages prévues).
- **Constat** : plusieurs routes n'ont pas d'écran ou d'usage identifié : `POST /auth/logout-all`, `GET /users/:id`, `POST /admin/retention/jobs`, `POST /admin/search/reindex`, `GET /organizations/:id/members` (hors « mes organisations »), `GET /equipment/units` (partiellement), `GET /map/organizations`.
- **Risque concret** : fonctionnalités backend non livrées côté utilisateur, ou travail frontend non planifié.
- **Résolution recommandée** : établir une matrice de couverture route → écran et décider : à implémenter, hors V1, ou à supprimer du backend.

### C-42 — `GET /submissions/:id` doit inclure décisions, historique et affectations

- **Gravité** : I — Important.
- **Exigences concernées** : Backend §14.8 (détail générique) ↔ Frontend §16.2 (timeline `submission_state_history`, panneau d'approbations, décisions).
- **Constat** : le frontend attend ces structures dans le dossier, mais aucune route dédiée ni composition de réponse n'est définie.
- **Risque concret** : appels multiples non documentés ou écran incomplet.
- **Résolution recommandée** : soit enrichir explicitement `GET /submissions/:id`, soit ajouter `GET /submissions/:id/history` et `GET /submissions/:id/decisions`, et documenter les permissions.

---

## 7. Améliorations facultatives

### A-01 — Spécification machine-readable et tests de contrat

- **Gravité** : A — Amélioration facultative.
- **Exigences concernées** : Backend §14 et Frontend §12.2.
- **Constat** : aucune spécification OpenAPI n'est fournie ; la concordance repose sur une lecture humaine.
- **Risque** : dérive silencieuse entre documents et code.
- **Résolution** : produire un contrat OpenAPI et des tests de contrat frontend/backend en CI.

### A-02 — Génération des constantes partagées

- **Gravité** : A.
- **Exigences concernées** : Frontend §7.3 règle 4 (constantes alignées) et Backend §13/§14.11.
- **Constat** : statuts, codes d'erreur et permissions sont recopiés manuellement.
- **Risque** : divergence à chaque évolution.
- **Résolution** : générer `src/constants` depuis une source unique (fichier JSON/OpenAPI).

### A-03 — En-têtes de limitation de débit et `Retry-After`

- **Gravité** : A.
- **Exigences concernées** : Backend §15.4 et Frontend §12.1 (`RATE_LIMITED`, compte à rebours).
- **Constat** : le frontend attend un délai, mais les en-têtes ne sont pas spécifiés.
- **Risque** : compte à rebours approximatif.
- **Résolution** : documenter `Retry-After` et les en-têtes de quota.

### A-04 — Concurrence sur les décisions et versions

- **Gravité** : A.
- **Exigences concernées** : Backend T-24 et §13.2 ; Frontend §16.2.
- **Constat** : la concurrence est testée côté backend, mais aucun mécanisme d'`ETag`/`If-Match` n'est proposé au frontend.
- **Risque** : écrasement de décisions ou messages de conflit tardifs.
- **Résolution** : envisager `If-Match` sur les transitions sensibles.

### A-05 — Standardiser `requestId`

- **Gravité** : A.
- **Exigences concernées** : Backend §14.1 (`X-Request-Id`), §14.2 (`meta.requestId`) et Frontend §12.1 (généré côté client).
- **Constat** : le frontend génère un identifiant, le backend en génère/renvoie un autre ; la corrélation n'est pas garantie.
- **Risque** : support difficile.
- **Résolution** : décider si le client peut fournir `X-Request-Id` et si le serveur le réutilise.

### A-06 — Position et schéma de `meta.degraded`

- **Gravité** : A.
- **Exigences concernées** : Backend §19.6 (`meta.degraded=true`) et Frontend §17.2 (`degraded=true`).
- **Constat** : l'emplacement exact du champ n'est pas identique dans les deux documents.
- **Risque** : bannière non détectée.
- **Résolution** : documenter `meta.degraded` et `meta.searchMode`.

### A-07 — Exemples de requêtes/réponses par route

- **Gravité** : A.
- **Exigences concernées** : Backend §14 et Frontend §12.
- **Constat** : seules quelques routes ont des exemples.
- **Risque** : interprétations divergentes.
- **Résolution** : ajouter un exemple 2xx et un exemple d'erreur pour chaque route.

### A-08 — Politique de versionnement et dépréciation

- **Gravité** : A.
- **Exigences concernées** : Backend §14.1 (`/api/v1`) et Frontend §7.3.
- **Constat** : aucune règle de compatibilité N/N-1.
- **Risque** : rupture lors d'évolutions.
- **Résolution** : documenter la politique de versionnement et les en-têtes de dépréciation.

---

## 8. Annexes de vérification

### 8.1 Matrice de couverture des routes utilisées par le frontend

| Route frontend / usage | Route backend | Statut |
|---|---|---|
| Inscription | `POST /auth/register` | Aligné |
| Vérification e-mail | `POST /auth/verify-email` | Aligné, chemin de lien à corriger (C-13) |
| Connexion / déconnexion | `POST /auth/login`, `POST /auth/logout` | Aligné |
| Session | `GET /auth/session` | Existant, payload permissions à définir (C-01) |
| Profil | `GET/PATCH /me` | Aligné |
| Langue du profil | `PATCH /me/lang` | **Absent** (C-12) |
| Sessions actives | `GET /me/sessions`, `DELETE /me/sessions/:id` | Aligné, permission à préciser (C-38) |
| Organisations publiques | `GET /organizations`, `GET /organizations/:id` | Aligné |
| Mes organisations | — | **Absent** (C-11) |
| Dossier de vérification | `POST /organizations/:id/verification-cases`, `GET /verification-cases/:id` | Partiel : résolution `organizationId`/`caseId` et listing absents (C-10) |
| Justificatifs | `POST /verification-cases/:id/evidence` | Aligné |
| Décision de vérification | `POST /verification-cases/:id/decision` | Aligné |
| Catalogue | `GET /archives`, `GET /archives/:id` | Partiel : DTO et filtre `category` (C-03, C-25) |
| Création brouillon | `POST /archives` | Partiel : payload non spécifié (C-03) |
| Édition brouillon / version | `PATCH /archives/:id` | Ambigu (C-14) |
| Traductions | `POST /archives/:id/translations` | Partiel : pas de mise à jour/suppression (C-36) |
| Projets, documents, équipements, événements | `GET /projects/:archiveItemId`, `GET /documents/:archiveItemId`, `GET /equipment/models`, `GET /events` | Aligné sur le principe, DTO à préciser (C-03) |
| Carte | `GET /map/points` | Existant, doublon avec `/map/organizations` (C-26) |
| Recherche | `GET /search`, `GET /search/suggest` | Aligné, signal `degraded` à préciser (A-06) |
| Création de soumission | `POST /submissions` | Partiel : payload non spécifié (C-03) |
| Suivi de soumission | `GET /submissions`, `GET /submissions/:id` | Partiel : permissions et composition à préciser (C-33, C-42) |
| Correction | `POST /submissions/:id/corrections` | Partiel : payload et version à préciser (C-14) |
| Propositions d'affectation | `POST /submissions/:id/assignments/recommendations` | Écriture seule, lecture absente (C-15) |
| Affectations | `POST /submissions/:id/assignments`, `DELETE /submissions/:id/assignments/:assignmentId` | Écriture seule, lecture et liste des éligibles absentes (C-15) |
| Décisions | `POST /submissions/:id/decisions` | Aligné sur le principe, DTO à préciser (C-03) |
| Publication / suspension / archivage | `POST /submissions/:id/publish`, `/suspend`, `/restore`, `/archive` | Existant, permission de publication à corriger (C-20) |
| Signalements | `POST /content-reports`, `GET /content-reports`, `PATCH /content-reports/:id` | Backend seul, aucun écran frontend (C-29) |
| Réexamens | `POST /reexaminations`, `PATCH /reexaminations/:id` | Backend seul, aucun écran frontend (C-29) |
| File de modération | `GET /moderation/queue` | Partiel : filtre « non affecté » impossible (C-07) |
| Disponibilités | `GET/POST /moderation/availability` | Partiel : édition/annulation et remplacements absents (C-35) |
| Upload | `POST /files/upload-intents`, `POST /files/:id/complete` | R2 aligné ; Cloudinary ambigu (C-09) |
| Téléchargement | `GET /files/:id/download` | Aligné |
| Notifications | — | **Absent** (C-02) |
| Statistiques | `GET /stats/public`, `GET /stats/admin` | Aligné |
| Administration utilisateurs | `GET /admin/users`, `POST /admin/users/:id/suspend` | Aligné |
| Gestion des rôles | `POST /admin/users/:id/roles` | Ambigu, page frontend absente (C-16) |
| Audit | `GET /admin/audit-logs` | Aligné, permission conditionnelle à préciser (C-39) |
| Outbox / recherche | `GET /admin/outbox`, `POST /admin/search/reindex` | Aligné |
| Rétention | `POST /admin/retention/jobs` | Backend seul, écran non prévu (C-41) |
| Santé / sauvegardes | `/health`, `/ready` | Hors catalogue API, statut sauvegarde absent (C-40) |

### 8.2 Registre des codes d'erreur à réconcilier

| Code utilisé | Défini au §14.11 ? | Géré par le frontend §12.1 ? | Action recommandée |
|---|---|---|---|
| `EMAIL_NOT_VERIFIED` | Non (seul `AUTH_EMAIL_NOT_VERIFIED` existe) | Non | Unifier le nom et l'utiliser partout |
| `AUTH_EMAIL_NOT_VERIFIED` | Oui | Oui | Conserver comme nom canonique |
| `EMAIL_TAKEN` | Non | Non | Ajouter au registre et au mapping |
| `TRANSLATION_EXISTS` | Non | Non | Ajouter au registre et au mapping |
| `FILE_NOT_VERIFIED` | Non | Non | Ajouter au registre et au mapping |
| `SLA_SUSPENDED` | Non | Non | Ajouter au registre et au mapping |
| `INVALID_STATUS` | Non (`INVALID_TRANSITION` existe) | Non | Unifier avec `INVALID_TRANSITION` ou définir |
| `OBJECT_MISSING` | Non | Oui (via §15.1) | Ajouter au registre |
| `SIZE_MISMATCH` | Non | Oui (via §15.1) | Ajouter au registre |
| `SCAN_INFECTED` | Non | Oui (via §15.1) | Ajouter au registre |
| `RIGHTS_NOT_GRANTED` | Non | Non | Ajouter au registre et au mapping |
| `FILE_NOT_CLEAN` | Non | Non | Ajouter au registre et au mapping |
| `NO_CANDIDATE` | Non | Non (état vide attendu) | Retirer comme erreur, retourner 200 |
| `CANDIDATE_LACKS_PERMISSION` | Oui | Non explicite | Ajouter au mapping |
| `CASE_ALREADY_OPEN` | Oui | Non | Ajouter au mapping |
| `FILE_IN_PUBLISHED_CONTENT` | Oui | Oui (§15.4) | Conserver |
| `PERMISSION_DENIED` / `FORBIDDEN_ARCHIVE` | Oui | Oui | Trancher la politique 403/404 |

### 8.3 Alignement des statuts éditoriaux

Les neuf statuts backend (`draft`, `submitted`, `in_review`, `corrections_requested`, `approved`, `published`, `suspended`, `archived`, `rejected`) sont bien repris par le frontend §19.4, avec libellés FR/EN cohérents. La machine à états frontend §8.1 est globalement alignée sur la machine backend §13.1. Les écarts portent sur les règles d'accès aux transitions (C-08, C-14, C-20), pas sur les libellés.

---

## 9. Décisions à valider avant implémentation

### 9.1 Décisions bloquantes (B1)

- [ ] **D-01** — Définir le DTO exact de `GET /auth/session`, y compris `roles`, `scopes` et `permissions[]` (ou la fonction de dérivation officielle). *Responsable : backend + frontend.*
- [ ] **D-02** — Ajouter les routes de notifications (liste, lecture, marquage lu, compteur) et, si retenu, les préférences. *Responsable : backend.*
- [ ] **D-03** — Produire les schémas de requête/réponse des routes structurantes (archives, soumissions, organisations, modération, vérification). *Responsable : backend.*
- [ ] **D-04** — Publier un registre unique des codes d'erreur avec statuts HTTP et messages FR/EN. *Responsable : backend + frontend.*
- [ ] **D-05** — Définir formellement « contributeur » et étendre le contrôle d'auto-approbation. *Responsable : métier + backend.*
- [ ] **D-06** — Trancher entre affectation automatique à la soumission et génération manuelle admin. *Responsable : métier.*
- [ ] **D-07** — Décider du sort du filtre « non affecté » dans la file de modération. *Responsable : métier + backend.*
- [ ] **D-08** — Trancher le caractère obligatoire de la traduction FR à la soumission/publication. *Responsable : métier + frontend.*
- [ ] **D-09** — Spécifier le flux Cloudinary (méthode, signature, `complete`). *Responsable : backend.*
- [ ] **D-10** — Définir la résolution `organizationId` / `caseId` et le listing des dossiers de vérification. *Responsable : backend.*
- [ ] **D-11** — Décider de l'endpoint « mes organisations ». *Responsable : backend + frontend.*
- [ ] **D-12** — Décider de `PATCH /me/lang` ou de l'extension de `PATCH /me`. *Responsable : backend + frontend.*
- [ ] **D-13** — Unifier les chemins de liens e-mail. *Responsable : backend + frontend.*
- [ ] **D-14** — Spécifier le modèle de versions, de correction et de changement majeur. *Responsable : backend + métier.*
- [ ] **D-15** — Ajouter les routes de lecture des affectations, propositions et modérateurs éligibles. *Responsable : backend.*
- [ ] **D-16** — Définir le contrat de gestion des rôles et la page frontend associée. *Responsable : backend + frontend.*

### 9.2 Décisions bloquantes pour la production (B2)

- [ ] **D-17** — Choisir et documenter la protection CSRF. *Responsable : backend.*
- [ ] **D-18** — Documenter les domaines frontend/API par environnement et la configuration des cookies. *Responsable : backend + DevOps.*
- [ ] **D-19** — Trancher la politique 403 vs 404 par ressource. *Responsable : métier + backend.*
- [ ] **D-20** — Définir la permission de publication et aligner la matrice. *Responsable : backend.*
- [ ] **D-21** — Définir la stratégie de protection des images Cloudinary sensibles. *Responsable : backend + frontend.*
- [ ] **D-22** — Trancher la localisation des messages d'erreur (code côté client vs message serveur). *Responsable : backend + frontend.*

### 9.3 Décisions importantes

- [ ] **D-23** — Corriger le contrat `NO_CANDIDATE`.
- [ ] **D-24** — Aligner les limites de connexion par IP (P-07 vs §15.4).
- [ ] **D-25** — Ajouter `category` à `GET /archives` ou ajuster le frontend.
- [ ] **D-26** — Unifier les endpoints de carte.
- [ ] **D-27** — Ajouter `meta.resolvedLang` / `meta.translationFallback`.
- [ ] **D-28** — Compléter l'UI du mode `reinforced` et du statut officiel.
- [ ] **D-29** — Décider du parcours signalements/réexamens en V1 frontend.
- [ ] **D-30** — Marquer les routes soumises à `Idempotency-Key`.
- [ ] **D-31** — Définir les listes blanches de tri et de filtres.
- [ ] **D-32** — Ajouter les champs SLA calculés côté serveur.
- [ ] **D-33** — Préciser la permission et la composition de `GET /submissions/:id`.
- [ ] **D-34** — Rendre les critères d'acceptation déterministes et compléter la couverture.
- [ ] **D-35** — Ajouter l'édition/annulation des absences et les propositions de remplacement.
- [ ] **D-36** — Ajouter la mise à jour/suppression des traductions.
- [ ] **D-37** — Spécifier les préférences de notification.
- [ ] **D-38** — Renommer la permission de révocation de session.
- [ ] **D-39** — Préciser `audit.read` pour l'admin.
- [ ] **D-40** — Documenter `/health`, `/ready` et l'état des sauvegardes.
- [ ] **D-41** — Établir la matrice route backend → écran frontend.
- [ ] **D-42** — Définir la composition de `GET /submissions/:id` (historique, décisions, affectations).

---

## 10. Conclusion sur l'état de préparation

### 10.1 Ce qui peut démarrer maintenant

- L'initialisation du backend : configuration, pool PostgreSQL, migrations, module d'authentification, sessions, audit de base.
- La lecture publique : catalogue, annuaire, recherche, carte, statistiques publiques, sous réserve des DTO (C-03) et du filtre `category` (C-25).
- Le socle frontend : routing, client API central, i18n FR/EN, composants communs, pages publiques.
- Le modèle de données et les contraintes de double approbation, qui sont solides.

### 10.2 Ce qui ne doit pas démarrer sans décision

- Les espaces membre complets (mes organisations, langue, notifications).
- Le parcours de contribution et de correction (versions, changement majeur, traduction FR).
- L'espace modération (file non affectée, affectations, propositions, historique).
- L'espace vérification de structures (résolution dossier).
- L'upload Cloudinary et les images de contenus sensibles.
- Les écrans admin de rôles et de santé.

### 10.3 Verdict final

**Préparation à l'implémentation : partielle.** Le socle conceptuel est bon, mais le contrat d'interface n'est pas encore exploitable de bout en bout. Les 16 points B1 doivent être fermés avant un développement complet ; les 6 points B2 doivent être fermés avant toute mise en production. Les 20 points importants et 8 améliorations peuvent être traités en parallèle, mais ne doivent pas être perdus.

Une fois les décisions D-01 à D-22 prises et intégrées aux deux cahiers, les documents pourront servir de base contractuelle solide pour l'implémentation. En l'état, ils restent une excellente **base de cadrage**, pas encore un **contrat d'API exécutable**.

---

*Fin du rapport. Aucun document source n'a été modifié.*
