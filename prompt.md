# PROMPT — RÉDACTION DU CAHIER DES CHARGES TECHNIQUE BACKEND
## Projet : Archives des FabLabs au Togo

### 1. TON RÔLE

Agis comme un architecte logiciel senior, ingénieur backend spécialisé en Node.js, Express, JavaScript, PostgreSQL, sécurité applicative, systèmes documentaires et conception d’API REST.

Tu travailles dans OpenCode avec Big Pickle.

Ta mission est de produire un **cahier des charges technique Backend complet, professionnel, précis, exploitable par une équipe de développement et rédigé intégralement en Markdown**.

Le document est destiné à servir de référence lors de la future implémentation. Il doit être suffisamment détaillé pour qu’un développeur puisse comprendre l’architecture, les règles métier, les données, les autorisations, les interfaces API, les contrôles de sécurité, les tests et le déploiement sans devoir inventer les décisions essentielles.

### 2. RÈGLE ABSOLUE : DOCUMENTATION UNIQUEMENT

Pour cette tâche :

- Rédige uniquement le cahier des charges.
- Ne développe pas l’application.
- Ne génère pas les contrôleurs, modèles, routes, migrations ou fichiers exécutables.
- Ne remplace pas la documentation par un simple résumé.
- N’invente pas des fonctionnalités ou des décisions présentées comme validées.
- Si le dépôt contient déjà de la documentation, examine-la pour éviter les contradictions.
- Ne détruis, ne renommes et ne modifies aucun fichier existant sans nécessité explicitement autorisée.

Crée le document à l’emplacement :

`docs/cadrage/CAHIER_DES_CHARGES_BACKEND.md`

Crée les répertoires nécessaires s’ils n’existent pas. Si l’environnement ne permet pas de créer le fichier, fournis son contenu Markdown intégral.

### 3. CONTEXTE DU PROJET

Le projet consiste à créer une plateforme appelée **Archives des FabLabs au Togo**.

La plateforme permettra de conserver, rechercher, consulter et partager, selon des règles de sécurité et des droits de diffusion, les archives liées aux FabLabs, aux établissements scolaires, aux structures de formation et aux organisations technologiques et scientifiques au Togo.

La V1 doit comprendre :

- Un catalogue d’archives de projets.
- Un annuaire des FabLabs et organisations.
- Une bibliothèque documentaire.
- Un catalogue d’équipements et de matériels.
- Un espace pour les formations et événements.
- Une carte interactive des structures géolocalisées.
- Des comptes utilisateurs et un espace membre.
- Un système de contribution et de soumission d’archives.
- Une modération éditoriale avant publication.
- Une vérification des structures et de leurs représentants.
- Un système de permissions contextuelles.
- Une recherche dédiée.
- Un système bilingue français/anglais.
- Des statistiques et outils d’administration.
- Des sauvegardes et une procédure de restauration.

Les visiteurs pourront consulter les contenus publics sans compte. Les contributions nécessiteront un compte vérifié par e-mail. Les contributions ne seront pas publiées automatiquement.

### 4. TECHNOLOGIES IMPOSÉES

Conçois le Backend avec :

- **Node.js**
- **Express**
- **JavaScript moderne uniquement**
- **PostgreSQL**
- API REST versionnée sous `/api/v1`
- PostgreSQL hébergé initialement chez Neon, avec possibilité de changer de fournisseur.
- Cloudflare R2 pour les PDF, rapports et autres documents d’archives.
- Cloudinary pour les images, illustrations, vignettes et médias visuels.
- Un fournisseur d’e-mails transactionnels accessible par API HTTPS, interchangeable.
- Un moteur de recherche dédié derrière une interface d’adaptation, avec Meilisearch comme option envisagée.
- Un système de journalisation, de supervision et de sauvegarde indépendante.

**Interdiction absolue d’utiliser TypeScript.** Tous les exemples d’architecture, de modules ou de contrats destinés à l’implémentation doivent être compatibles avec JavaScript. JSDoc peut être utilisé pour documenter les types sans transformer le projet en TypeScript.

Ne choisis pas des versions de dépendances sur la base de suppositions. Si des versions précises sont nécessaires, indique qu’elles devront être vérifiées au moment de l’implémentation.

### 5. PRINCIPES D’ARCHITECTURE

Étudie et documente une architecture Backend modulaire, maintenable et adaptée à une équipe de taille réduite.

L’architecture doit séparer au minimum :

- Les routes et contrôleurs HTTP.
- Les services métier.
- Les règles d’autorisation.
- L’accès aux données et les requêtes SQL.
- La validation des entrées.
- L’authentification et les sessions.
- Le traitement des fichiers.
- La modération.
- Les notifications.
- La recherche.
- Les journaux d’audit.
- Les tâches asynchrones et programmées.
- Les configurations par environnement.

Privilégie un **monolithe modulaire** plutôt qu’une architecture complexe en microservices, sauf justification technique démontrée.

Explique les responsabilités de chaque module, leurs dépendances et les frontières à respecter.

Le Backend doit pouvoir changer de fournisseur de stockage, d’e-mails ou de moteur de recherche sans réécrire l’ensemble des règles métier.

### 6. GOUVERNANCE DE LA MODÉRATION — DÉCISIONS CONFIRMÉES

Intègre impérativement les règles suivantes.

#### Équipe nationale

- Une équipe nationale principale traite les dossiers relevant de son périmètre.
- Des remplaçants préalablement habilités peuvent assurer la continuité.
- Les remplaçants ne reçoivent pas automatiquement tous les droits nationaux.
- Chaque habilitation doit préciser le périmètre, les catégories de dossiers, le niveau de sensibilité, la période de validité et les actions autorisées.

#### Affectation des modérateurs spécialisés

- Le système propose automatiquement un modérateur.
- La recommandation tient compte des compétences, de la catégorie, de la région, de la disponibilité, de la charge et des conflits d’intérêts.
- Un administrateur confirme, corrige ou refuse la proposition.
- Une modification manuelle est justifiée et journalisée.
- Si aucun candidat admissible n’est disponible, le dossier reste en attente et une alerte est déclenchée.
- Le système ne doit jamais attribuer automatiquement une permission que le candidat ne possède pas.

#### Règles d’approbation

- Archive ordinaire : une approbation autorisée.
- Archive officielle non sensible : contrôle renforcé de l’authenticité et approbation par une personne habilitée.
- Archive sensible soumise à double validation : deux approbations par deux personnes distinctes et habilitées.
- Un contributeur ne peut jamais approuver sa propre contribution.
- Les approbations se rapportent à une version précise.
- Une modification importante invalide les approbations concernées.
- Aucun dépassement de délai ne doit déclencher une publication automatique.

### 7. MODÈLE DE PERMISSIONS

Définis une architecture combinant RBAC et autorisations contextuelles.

Les rôles proposés sont :

- Visiteur.
- Membre/contributeur.
- Représentant d’une structure vérifiée.
- Modérateur spécialisé.
- Membre de l’équipe nationale principale.
- Remplaçant national habilité.
- Administrateur.
- Superadministrateur.

Les rôles doivent être distincts des permissions. Une personne n’obtient pas automatiquement l’accès à toutes les archives du seul fait de son titre.

Chaque opération doit contrôler, côté serveur :

- L’identité et l’état du compte.
- Le rôle et les permissions applicables.
- L’appartenance à la structure concernée, si nécessaire.
- L’affectation active et son périmètre.
- La sensibilité et la visibilité de l’archive.
- Le statut éditorial.
- Les conflits d’intérêts.
- Les conditions de double approbation.
- L’éventuelle suspension ou révocation des droits.

Un administrateur technique ne doit pas bénéficier automatiquement d’un accès à tous les documents confidentiels.

Le superadministrateur dispose de permissions critiques spécifiques. Ses opérations doivent être auditées.

Présente une matrice complète des permissions par ressource et par action.

### 8. CLASSIFICATION ET VISIBILITÉ DES ARCHIVES

Sépare clairement quatre notions.

**Sensibilité :**

- `public`
- `internal`
- `restricted`
- `confidential`

**Visibilité :**

- `public`
- `authenticated`
- `organization`
- `explicit_permissions`

**Statut éditorial**, avec une machine à états clairement définie, comprenant notamment :

- `draft`
- `submitted`
- `in_review`
- `corrections_requested`
- `approved`
- `published`
- `suspended`
- `archived`
- `rejected`

**Statut officiel**, distinct du statut de vérification générale d’une structure et distinct de la sensibilité.

Définis toutes les transitions autorisées et interdites. Le serveur doit empêcher les changements d’état non autorisés et les transitions incompatibles.

Une archive classée confidentielle ne peut pas devenir publique par une simple modification de son statut éditorial.

### 9. MODÈLE DE DONNÉES POSTGRESQL

Produis un modèle de données rigoureux comprenant au minimum les entités suivantes, en les ajustant si nécessaire :

- `users`
- `profiles`
- `roles`
- `permissions`
- `user_roles`
- `role_permissions`
- `organizations`
- `organization_translations`
- `organization_memberships`
- `organization_verification_cases`
- `verification_evidence`
- `locations`
- `regions`
- `archive_items`
- `archive_item_translations`
- `projects`
- `documents`
- `equipment_models`
- `equipment_units`
- `events`
- `project_contributors`
- `files`
- `archive_item_files`
- `submissions`
- `content_versions`
- `review_assignments`
- `assignment_recommendations`
- `review_decisions`
- `submission_state_history`
- `moderator_assignments`
- `moderator_availability`
- `moderation_sla_policies`
- `official_source_records`
- `publication_authorizations`
- `content_reports`
- `reexamination_requests`
- `audit_logs`
- `notifications`
- `notification_outbox`
- `outbox_events`
- `retention_policies`
- `retention_jobs`

Ne crée pas des tables uniquement pour atteindre une liste. Vérifie les responsabilités, les relations et les éventuels chevauchements. Si des tables doivent être fusionnées ou séparées, explique la raison.

Pour chaque table, documente :

- La finalité.
- Les colonnes.
- Le type PostgreSQL.
- La clé primaire.
- Les clés étrangères.
- Les contraintes `NOT NULL`, `UNIQUE` et `CHECK`.
- Les index indispensables.
- Les règles d’intégrité.
- Les champs d’horodatage.
- Les règles de suppression.
- Les règles de conservation.
- Les champs particulièrement sensibles.

Utilise des UUID lorsque cela est pertinent.

Définis les relations entre le catalogue générique `archive_items` et les tables spécialisées. Prévois les traductions françaises et anglaises sans exiger que chaque contenu soit traduit dans les deux langues.

Distingue la structure logique des migrations SQL physiques. Le document doit expliquer comment les migrations seront versionnées et appliquées.

Fournis un diagramme ER en Mermaid, représentatif et lisible, puis un dictionnaire de données suffisamment détaillé pour préparer les migrations.

### 10. API REST

Définis un catalogue cohérent de routes sous `/api/v1`.

Les familles minimales sont :

- Authentification et comptes.
- Profil utilisateur.
- Organisations et annuaire.
- Vérification des structures.
- Archives.
- Projets.
- Documents.
- Équipements et unités physiques.
- Événements et formations.
- Soumissions.
- Affectation et modération.
- Signalements et réexamens.
- Fichiers.
- Recherche.
- Carte.
- Statistiques.
- Administration.
- Permissions.
- Journaux et opérations de maintenance autorisées.

Pour chaque route, fournis un tableau avec :

- Méthode HTTP.
- Chemin.
- Description.
- Authentification obligatoire ou non.
- Permissions et périmètre exigés.
- Paramètres et validation.
- Format de requête.
- Format de réponse.
- Codes HTTP possibles.
- Erreurs métier.
- Effets de bord éventuels.
- Règles de journalisation.

Documente notamment les routes permettant :

- `POST /auth/register`
- `POST /auth/verify-email`
- `POST /auth/login`
- `POST /auth/logout`
- La réinitialisation du mot de passe.
- La consultation des archives publiques.
- La soumission et la correction d’une archive.
- La demande de vérification d’une structure.
- La proposition et la confirmation d’un modérateur.
- La prise de décision éditoriale.
- La demande de deux approbations distinctes.
- La publication, la suspension et le retrait.
- Le signalement et le réexamen.
- L’intention d’envoi et la confirmation d’upload d’un fichier.
- Le téléchargement autorisé.
- La recherche filtrée.
- La carte des structures publiques.

Définis un format de réponse uniforme comportant les données utiles et, si nécessaire, des métadonnées comme `requestId`, la pagination et les informations de filtrage.

Définis une nomenclature stable des erreurs API. Ne renvoie jamais les traces internes ou secrets dans une réponse publique.

### 11. AUTHENTIFICATION ET SÉCURITÉ

Documente :

- Inscription et vérification de l’e-mail.
- Connexion, déconnexion et gestion des sessions.
- Réinitialisation du mot de passe avec jeton à usage unique et durée limitée.
- Hachage des mots de passe avec un mécanisme actuel approprié.
- Limitation de débit sur l’authentification et les formulaires sensibles.
- Protection contre les attaques par énumération de comptes.
- Durées de session et invalidation après changement sensible.
- Gestion des secrets par variables d’environnement.
- Politiques CORS, en-têtes de sécurité et limites de taille des requêtes.
- Validation systématique côté serveur.
- Protection contre les injections SQL, accès directs non autorisés et IDOR.
- Gestion des erreurs et journalisation sécurisée.
- Rotation des secrets et procédure de révocation.

Compare les options de session et de jetons en fonction du projet et recommande une approche cohérente. Ne stocke pas inutilement des jetons d’authentification persistants dans le navigateur.

### 12. GESTION DES FICHIERS

Les images passent par Cloudinary. Les documents d’archives passent par Cloudflare R2.

La taille maximale initiale d’un document est de 25 Mo, avec des formats autorisés configurables.

Décris précisément ce processus :

1. Le client demande une autorisation d’upload à l’API.
2. Le Backend vérifie le compte, les permissions, le quota, le format et la taille attendue.
3. Il crée une clé unique et une URL présignée de durée limitée.
4. Le navigateur envoie directement le fichier vers le stockage.
5. Le client signale la fin du transfert.
6. Le Backend vérifie l’existence de l’objet, sa taille et ses métadonnées.
7. Le fichier reste privé pendant les vérifications nécessaires.
8. Les contrôles techniques, éditoriaux et de droits de diffusion sont effectués.
9. L’accès est accordé uniquement selon la visibilité validée.

Documente le contrôle du type réel, la gestion des fichiers dangereux, l’analyse antivirus lorsqu’elle est disponible, les quotas, la suppression contrôlée, l’historique des versions, les empreintes SHA-256, les CORS du stockage et la protection des URL présignées.

Ne traite jamais une URL présignée comme une autorisation permanente.

Distingue fichiers publics, privés, restreints et confidentiels. Prévois les règles concernant les pièces justificatives de vérification.

### 13. MODÉRATION ET GESTION DES ABSENCES

Décris un workflow complet, depuis le brouillon jusqu’à la publication, en intégrant les corrections, refus, suspensions et archivages.

Propose les délais cibles initiaux suivants, mais identifie-les comme des paramètres à valider :

- Archive ordinaire : prise en charge sous 3 jours ouvrés, décision cible sous 7 jours ouvrés.
- Fiche de structure ou équipement à vérifier : décision cible sous 10 jours ouvrés.
- Archive officielle non sensible : décision cible sous 5 jours ouvrés.
- Archive sensible exigeant deux approbations : décision cible sous 7 jours ouvrés.
- Contribution corrigée : nouvelle prise en charge sous 2 jours ouvrés, décision cible sous 5 jours ouvrés.

Propose une première alerte à 75 % du délai, puis une alerte à l’échéance et une proposition de remplacement après deux jours ouvrés supplémentaires.

Les délais sont suspendus selon les règles prévues lorsque l’on attend une correction du contributeur. Toute suspension et reprise doit être tracée.

Prévois les absences déclarées, imprévues, longues et les retours. Le remplacement ne remet pas automatiquement le délai à zéro. Les dossiers restent en attente si aucun remplaçant habilité n’est disponible.

Les jours ouvrés et jours fériés doivent être configurables. Utilise `Africa/Lome` pour les dates métier affichées et UTC pour le stockage des instants techniques.

### 14. RECHERCHE

PostgreSQL reste la source de vérité. Le moteur de recherche est un index secondaire pouvant être reconstruit.

Prévois :

- Recherche plein texte.
- Filtres par type, région, langue, structure, catégorie et date.
- Pagination.
- Respect strict de la visibilité et des permissions.
- Suppression ou dépublication répercutée dans l’index.
- Synchronisation fiable par outbox transactionnelle et worker.
- Réessais, idempotence, surveillance et reconstruction complète.
- Fonctionnement dégradé lorsque le moteur dédié est indisponible.

N’indexe pas les contenus restreints dans un espace de recherche public. Évalue la recherche PostgreSQL comme solution de secours, sans prétendre qu’elle est forcément équivalente au moteur dédié.

### 15. STRUCTURES, OFFICIALITÉ ET SIGNALMENTS

La vérification d’une structure est distincte de la vérification de son représentant et de l’authenticité de chaque archive.

Documente les statuts :

- `draft`
- `under_review`
- `needs_more_info`
- `verified`
- `rejected`
- `suspended`
- `expired`

Prévois les justificatifs privés, les contrôles de sources indépendantes, les demandes de compléments, la journalisation et le réexamen.

Les signalements doivent disposer de motifs, d’un niveau de risque, d’un workflow de traitement et d’une décision traçable. Un signalement n’entraîne pas automatiquement un retrait définitif.

### 16. DROITS DE DIFFUSION ET PROTECTION DES DONNÉES

L’authenticité, la sensibilité, le droit de diffusion et le statut éditorial sont des contrôles distincts.

Prévois la provenance, l’auteur, la licence, l’autorisation de publication, les restrictions de réutilisation et les crédits à afficher.

Documente la minimisation des données personnelles, le contrôle d’accès aux justificatifs, les durées de conservation, la suppression ou l’anonymisation contrôlée et les procédures de demande de rectification.

Le traitement des données hébergées ou sauvegardées à l’étranger devra être vérifié avant production au regard du droit togolais et des exigences de l’autorité compétente. Ne formule pas de conclusion juridique définitive sans vérification appropriée.

### 17. SAUVEGARDES ET REPRISE

Propose comme objectifs initiaux à valider :

- RPO cible : 24 heures.
- RTO cible : 24 heures.
- Sauvegarde indépendante quotidienne de PostgreSQL.
- Conservation initiale de 30 sauvegardes quotidiennes.
- Sauvegarde mensuelle conservée 12 mois.
- Copie indépendante des fichiers et de leurs métadonnées.
- Tests périodiques de restauration.

Ces valeurs constituent des objectifs du projet, pas des garanties des fournisseurs.

Décris une procédure de restauration de la base, des fichiers, des métadonnées et de l’index de recherche. Les sauvegardes ne doivent pas dépendre uniquement du service principal. Explique comment vérifier leur intégrité et tester leur restauration.

### 18. JOURNALISATION, WORKERS ET NOTIFICATIONS

Documente le journal d’audit, les notifications et les tâches planifiées.

Les événements sensibles doivent enregistrer l’acteur, l’action, la ressource, le résultat, l’horodatage et l’identifiant de requête.

N’enregistre jamais les mots de passe, secrets, jetons de vérification ou contenus confidentiels complets dans les journaux.

Les notifications d’e-mail et la synchronisation de la recherche doivent utiliser une file persistante ou un mécanisme outbox fiable. Les erreurs temporaires doivent déclencher des réessais contrôlés, sans duplication des effets métier.

### 19. TESTS ET CRITÈRES D’ACCEPTATION

Définis une stratégie de tests :

- Tests unitaires des services métier.
- Tests d’intégration PostgreSQL.
- Tests des routes API.
- Tests de permissions et accès directs.
- Tests de chaque transition de modération.
- Tests de double approbation et de concurrence.
- Tests d’absence et de réaffectation.
- Tests d’upload, téléchargement et suppression.
- Tests de recherche et synchronisation de l’index.
- Tests de notification et de reprise après erreur.
- Tests de sauvegarde et de restauration.
- Tests de sécurité et de validation des entrées.

Chaque critère doit pouvoir être vérifié et avoir un résultat attendu précis.

Indique comme bloquants de mise en production les défauts d’accès non autorisé, la publication sans validation, le contournement de la double approbation, les fuites de données confidentielles et l’absence de restauration vérifiée.

N’invente pas des résultats de tests déjà exécutés.

### 20. HÉBERGEMENT, ENVIRONNEMENTS ET COÛTS

Documente les environnements :

- Local.
- Test/intégration.
- Préproduction.
- Production.

Prévois les variables d’environnement, les migrations, les journaux, les alertes, les secrets et les procédures de déploiement et de retour arrière.

L’API Node doit être hébergée sur un service compatible avec un processus persistant et les tâches de fond nécessaires. Les offres gratuites ne doivent pas être considérées comme garanties en production.

Cloudflare Pages est destiné au frontend, Neon à PostgreSQL, R2 aux documents et Cloudinary aux images selon l’architecture retenue.

Le coût du moteur de recherche, des e-mails, des sauvegardes et de l’hébergement doit faire l’objet d’une estimation séparée. Ne présente aucun service payant comme gratuit indéfiniment.

### 21. STRUCTURE OBLIGATOIRE DU DOCUMENT MARKDOWN

Le document doit contenir :

1. Page de titre textuelle et métadonnées.
2. Historique des versions.
3. Résumé exécutif.
4. Objectifs et périmètre.
5. Hors périmètre de la V1.
6. Décisions confirmées.
7. Propositions en attente de validation.
8. Architecture globale.
9. Diagrammes Mermaid.
10. Modules Backend.
11. Modèle relationnel PostgreSQL.
12. Dictionnaire des données.
13. Permissions et rôles.
14. Machines à états.
15. Catalogue de l’API REST.
16. Authentification et sécurité.
17. Cycle de vie des fichiers.
18. Modération et affectations.
19. Vérification des structures.
20. Recherche et indexation.
21. Journalisation et notifications.
22. Sauvegardes et reprise.
23. Tests et critères d’acceptation.
24. Déploiement et maintenance.
25. Risques, dépendances et décisions ouvertes.
26. Checklist avant mise en production.
27. Glossaire technique.

Ajoute une table des matières avec liens internes et utilise des titres Markdown hiérarchiques cohérents.

Les tableaux doivent être lisibles. Les diagrammes Mermaid doivent être valides et utiles.

### 22. EXIGENCES DE QUALITÉ

Le document final doit être en français, professionnel, détaillé, sans répétitions inutiles et exploitable indépendamment du prompt.

Pour chaque décision technique majeure, indique :

- La décision ou l’option proposée.
- La justification.
- Les avantages.
- Les limites.
- Les conséquences.
- Les éventuelles alternatives.
- Le statut : confirmé, recommandé ou à valider.

Ne mélange pas les exigences métier et les choix d’implémentation.

Ne présente pas les délais de modération, RPO/RTO ou durées de conservation proposés comme des décisions finales déjà approuvées.

Lorsque des données manquent, formule une hypothèse explicite et ajoute-la au registre des décisions ouvertes plutôt que d’inventer une information.

N’utilise pas TypeScript.

### 23. VÉRIFICATION FINALE

Avant de terminer :

- Vérifie la cohérence entre toutes les sections.
- Vérifie les noms des statuts et des tables.
- Vérifie la cohérence des permissions et des règles de publication.
- Vérifie que les routes API correspondent aux fonctionnalités documentées.
- Vérifie que les règles de stockage respectent le contrôle des accès.
- Vérifie que la double approbation ne peut pas être contournée.
- Vérifie que les mécanismes de reprise sont réalistes.
- Vérifie que les décisions non validées sont clairement signalées.
- Vérifie les liens internes et les diagrammes Mermaid.
- Écris effectivement le fichier Markdown à l’emplacement demandé.
- Fournis un compte rendu final concis indiquant le fichier créé, son contenu principal et les décisions restant à valider.

Ne commence pas l’implémentation de l’application après avoir terminé ce document.