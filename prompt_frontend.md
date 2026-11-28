# PROMPT — RÉDACTION DU CAHIER DES CHARGES TECHNIQUE FRONTEND
## Projet : Archives des FabLabs au Togo

### 1. TON RÔLE

Agis comme un architecte frontend senior, expert React, JavaScript, Tailwind CSS, expérience utilisateur, accessibilité, applications documentaires et intégration d’API REST.

Tu travailles dans OpenCode avec Big Pickle.

Ta mission consiste à produire un **cahier des charges technique Frontend complet, professionnel, cohérent et rédigé intégralement en Markdown**.

Ce document préparera l’implémentation future de l’interface de la plateforme Archives des FabLabs au Togo.

### 2. RÈGLE ABSOLUE : NE PAS CODER L’APPLICATION

Tu dois produire un document de spécifications, pas développer l’application.

- Ne génère pas les composants React réels.
- Ne crée pas les pages fonctionnelles.
- Ne génère pas les fichiers CSS ou JavaScript de production.
- Ne remplace pas le cahier des charges par une maquette ou un résumé.
- Ne modifie pas les fichiers applicatifs existants.
- Tu peux produire des exemples illustratifs de données, de routes ou de structures de dossiers dans le document.
- Examine la documentation Backend existante, si elle est disponible, pour aligner les contrats API.

Crée le fichier :

`docs/cadrage/CAHIER_DES_CHARGES_FRONTEND.md`

Crée le répertoire si nécessaire. Si l’environnement ne permet pas de créer le fichier, retourne le contenu Markdown intégral.

### 3. CONTEXTE DU PRODUIT

**Archives des FabLabs au Togo** est une plateforme bilingue consacrée à la conservation, à la recherche et à la diffusion d’archives liées aux FabLabs, à l’innovation, à la technologie, aux établissements scolaires, aux formations et aux organisations scientifiques du Togo.

La V1 comprend :

- Archives de projets.
- Annuaire des FabLabs et organisations.
- Bibliothèque documentaire.
- Catalogue de modèles d’équipements et de leurs unités physiques.
- Formations et événements.
- Carte interactive.
- Comptes utilisateurs.
- Espace membre.
- Soumission et correction d’archives.
- Modération.
- Vérification des structures.
- Recherche dédiée.
- Interface d’administration.
- Statistiques.
- Français et anglais.

Les visiteurs peuvent consulter les archives publiques sans compte. Les contributions nécessitent un compte et une vérification de l’e-mail. Aucune contribution n’est publiée automatiquement.

### 4. TECHNOLOGIES IMPOSÉES

Le Frontend utilisera :

- React.
- JavaScript moderne uniquement.
- Vite.
- Tailwind CSS.
- React Router.
- TanStack Query.
- React Hook Form.
- Zod pour la validation des formulaires.
- i18next pour le français et l’anglais.
- Leaflet pour la carte.
- Lucide pour les icônes.

**Il est interdit d’utiliser TypeScript.**

Tous les exemples de composants, de logique, de structure ou de données doivent être conçus pour React avec JavaScript.

Ne choisis pas de versions exactes non vérifiées des bibliothèques. Les versions devront être vérifiées au début de l’implémentation.

Le projet devra privilégier une interface accessible, réactive, rapide et facile à maintenir.

### 5. IDENTITÉ VISUELLE ET EXPÉRIENCE

Définis une direction visuelle professionnelle adaptée à une plateforme d’archives et d’innovation.

L’interface doit être sobre, moderne, lisible, crédible et adaptée à une audience comprenant des élèves, enseignants, chercheurs, FabManagers, représentants de structures et professionnels.

Propose une palette cohérente, des couleurs sémantiques et des règles typographiques. Évite les effets décoratifs excessifs.

Documente :

- Les couleurs principales et secondaires.
- Les couleurs de fond, bordures, textes, succès, erreurs et avertissements.
- La typographie et les tailles de texte.
- Les espacements.
- Les largeurs de contenu.
- Les grilles et points de rupture.
- Les boutons et variantes.
- Les champs et contrôles de formulaires.
- Les cartes d’archives.
- Les tableaux.
- Les badges de statut.
- Les modales et menus.
- Les alertes et notifications.
- Les états de chargement.
- Les états vides et les erreurs.
- Les règles d’accessibilité.

Définis des conventions cohérentes pour les composants réutilisables. Évite la création de composants génériques excessivement complexes.

Prévois des thèmes visuels contrastés et une préférence éventuelle pour le thème sombre si elle est utile au produit, sans la rendre prioritaire sur les besoins fonctionnels et l’accessibilité.

### 6. STRUCTURE GLOBALE DE L’APPLICATION

Définis l’architecture générale du Frontend :

- Point d’entrée Vite/React.
- Configuration de React Router.
- Layout public.
- Layout membre.
- Layout de modération.
- Layout d’administration.
- Gestion des erreurs de navigation.
- Gestion des pages introuvables.
- Gestion des erreurs globales.
- Client HTTP centralisé.
- Gestion des sessions.
- Couche d’accès aux API.
- Gestion du cache.
- Gestion des formulaires.
- Internationalisation.
- Composants réutilisables.
- Organisation des styles.
- Configuration des environnements.

Propose une structure de dossiers explicite et justifie-la. Elle doit distinguer les pages, composants, fonctionnalités, services API, hooks, validations, traductions, utilitaires, styles et ressources.

Privilégie une architecture simple, organisée par fonctionnalités, plutôt qu’une multiplication de couches abstraites.

### 7. NAVIGATION ET ROUTES

Définis le plan de navigation complet avec les chemins et les conditions d’accès.

Prévois au minimum les écrans suivants.

#### Pages publiques

- Accueil.
- Résultats de recherche.
- Catalogue des projets.
- Détail d’un projet.
- Annuaire des structures.
- Détail d’une structure.
- Carte interactive.
- Bibliothèque documentaire.
- Détail d’un document.
- Catalogue d’équipements.
- Détail d’un modèle d’équipement.
- Formations et événements.
- Détail d’un événement.
- À propos du projet.
- Contact.
- Conditions d’utilisation.
- Politique de confidentialité.
- Page introuvable.
- Page d’erreur.

#### Authentification

- Inscription.
- Vérification de l’adresse e-mail.
- Connexion.
- Demande de réinitialisation.
- Réinitialisation du mot de passe.
- Déconnexion et fin de session.

#### Espace membre

- Tableau de bord personnel.
- Profil.
- Liste des soumissions.
- Création d’une soumission.
- Édition d’un brouillon.
- Réponse à une demande de correction.
- Historique des versions et décisions.
- Gestion des notifications.
- Demande de création ou de vérification d’une structure.
- Gestion des membres d’une structure si le rôle l’autorise.

#### Modération

- Tableau de bord de modération.
- File des dossiers attribués.
- Détail d’une soumission.
- Comparaison entre versions.
- Contrôle des pièces jointes.
- Formulaire d’approbation.
- Demande de correction.
- Refus motivé.
- Consultation de l’historique.
- Gestion des disponibilités si la permission le permet.

#### Administration

- Tableau de bord administratif.
- Gestion des comptes et rôles.
- Gestion des structures.
- Vérification des structures.
- Gestion des affectations.
- Confirmation ou correction des recommandations automatiques.
- Surveillance des dossiers en retard.
- Gestion des signalements.
- Réexamen.
- Consultation des journaux autorisés.
- Gestion du contenu public.
- Statistiques.
- Configuration des listes de référence, des catégories et des régions selon les droits.

Pour chaque écran, précise l’objectif, les utilisateurs, les données, les actions, les erreurs possibles, l’accès requis et les critères d’acceptation.

### 8. AUTHENTIFICATION ET AUTORISATIONS

Le Frontend affiche les fonctions en fonction des permissions retournées par le Backend.

Toutefois, masquer un bouton n’est pas un contrôle de sécurité. L’API Backend reste l’autorité pour toutes les opérations.

Documente :

- L’état de session.
- L’initialisation au chargement de l’application.
- Les écrans accessibles selon l’état d’authentification.
- Le comportement si la session expire.
- Les redirections après connexion.
- Le traitement des erreurs 401 et 403.
- La fin de session.
- La réinitialisation du mot de passe.
- Les erreurs d’authentification qui ne doivent pas révéler l’existence d’un compte.

N’invente pas le mécanisme de stockage de l’authentification. Lis le cahier Backend s’il existe et respecte son contrat. Si le mécanisme n’est pas défini, inscris la décision dans les points à valider.

Ne stocke pas de secrets de stockage, de clés Cloudinary privées ou de clés administratives dans le code Frontend.

### 9. MODÉRATION ET GOUVERNANCE — DÉCISIONS CONFIRMÉES

Les règles de gouvernance doivent être reflétées dans l’interface.

#### Équipe nationale

L’équipe nationale principale dispose de remplaçants habilités. L’interface doit distinguer les membres principaux et les remplaçants, afficher les périmètres autorisés et empêcher les actions interdites selon les permissions reçues.

Un remplaçant ne doit pas apparaître comme habilité sur un dossier si ses droits ne le permettent pas.

#### Affectations spécialisées

- Le système propose automatiquement un modérateur.
- Un administrateur confirme, corrige ou refuse cette recommandation.
- L’interface affiche les éléments permettant de comprendre la proposition : compétence, périmètre, disponibilité et charge, dans les limites des informations que l’utilisateur est autorisé à consulter.
- Toute modification manuelle peut exiger une justification.
- Si aucun candidat n’est admissible, le dossier est signalé comme en attente et ne doit pas être affecté arbitrairement.

#### Décisions éditoriales

- Une archive ordinaire requiert une approbation autorisée.
- Une archive officielle non sensible nécessite le contrôle officiel prévu.
- Une archive sensible soumise à double approbation requiert deux personnes distinctes et habilitées.
- Un contributeur ne peut jamais approuver sa propre soumission.
- Une modification importante crée une nouvelle version et invalide les approbations concernées.
- Les retards ne provoquent jamais une publication automatique.

Les actions présentées, boutons, formulaires et confirmations doivent être cohérents avec ces règles.

### 10. SENSIBILITÉ, VISIBILITÉ ET STATUT ÉDITORIAL

Le Frontend ne doit pas confondre :

- Sensibilité : `public`, `internal`, `restricted`, `confidential`.
- Visibilité : `public`, `authenticated`, `organization`, `explicit_permissions`.
- Statut éditorial : `draft`, `submitted`, `in_review`, `corrections_requested`, `approved`, `published`, `suspended`, `archived`, `rejected`.
- Statut officiel.
- Statut de vérification de la structure.

Définis des badges accessibles et des libellés en français et en anglais. Le code interne des statuts ne doit pas apparaître directement dans l’interface utilisateur.

La présence d’un bouton d’approbation doit dépendre des permissions et de l’état du dossier. Une archive confidentielle ne doit jamais être présentée comme publiable sans contrôles supplémentaires.

Le Frontend ne doit afficher que les données renvoyées à l’utilisateur par l’API.

### 11. SOUMISSION D’UNE ARCHIVE

Conçois un parcours multiétape clair et robuste.

Les étapes proposées comprennent :

1. Choix du type : projet, document, équipement ou événement.
2. Informations générales et langue principale.
3. Description, catégorie, tags et métadonnées.
4. Source, auteurs, contributeurs et structure liée.
5. Licence et autorisation de diffusion.
6. Niveau de sensibilité proposé et visibilité souhaitée.
7. Ajout des fichiers.
8. Prévisualisation.
9. Contrôle des données et soumission.

Adapte les étapes au type d’archive ; ne demande pas les champs inutiles.

Le parcours doit gérer :

- Sauvegarde du brouillon.
- Navigation entre étapes.
- Validation progressive.
- Erreurs de validation.
- Confirmation avant soumission.
- État de transfert des fichiers.
- Erreurs réseau.
- Reprise après interruption lorsque possible.
- Avertissement en cas de fermeture avec des modifications non enregistrées.
- Résumé final des informations transmises.

Les validations du navigateur améliorent l’expérience, mais le Backend reste responsable des validations définitives.

### 12. UPLOAD ET TÉLÉCHARGEMENT DES FICHIERS

Les documents d’archives ont une limite initiale de 25 Mo.

Le Frontend suit le workflow défini par le Backend :

1. Demander une autorisation de téléversement.
2. Recevoir l’URL présignée et les paramètres nécessaires.
3. Transférer directement le fichier vers R2.
4. Signaler la fin du transfert au Backend.
5. Afficher le statut des contrôles et de la modération.

Cloudinary est réservé aux images et médias visuels selon la politique retenue.

Documente :

- Progression du transfert.
- Erreurs et réessais.
- Limite de taille.
- Formats acceptés.
- Validation locale indicative.
- Annulation et suppression autorisée.
- Fichiers en attente de contrôle.
- Fichiers rejetés.
- Présentation des pièces jointes.
- Gestion des URL temporaires.
- Téléchargement après vérification des droits.
- États de chargement, d’expiration et d’accès refusé.

Ne transforme jamais une clé de stockage privée en URL publique permanente. Ne considère pas le fait d’avoir l’URL d’un fichier comme une autorisation.

### 13. RECHERCHE

Conçois une expérience de recherche utilisable à la fois depuis la page d’accueil et depuis les pages de catalogue.

Prévois :

- Barre de recherche globale.
- Résultats adaptés au type de contenu.
- Filtres par type, région, structure, période, catégorie et langue.
- Tri pertinent.
- Pagination.
- Effacement des filtres.
- URL partageable pour les filtres publics lorsque c’est approprié.
- État de chargement.
- Aucun résultat.
- Erreur du moteur de recherche.
- Résultats partiels si une solution de secours est prévue par le Backend.

Les filtres doivent correspondre aux paramètres définis dans le cahier Backend. N’invente pas des paramètres API incompatibles.

Aucun contenu privé ne doit apparaître dans les résultats publics ou dans les suggestions de recherche.

### 14. ANNUAIRE ET CARTE INTERACTIVE

La carte utilise Leaflet et OpenStreetMap.

Prévois :

- Vue carte et vue liste.
- Filtrage des structures.
- Marqueurs accessibles.
- Fiche résumée d’une structure.
- Accès à la page de détail.
- Gestion du chargement et des erreurs géographiques.
- Cas où aucune structure ne possède de coordonnées.
- Fonctionnement utilisable sur mobile.
- Possibilité d’explorer la liste sans interagir avec la carte.

Les coordonnées privées ou les emplacements restreints ne doivent pas être exposés. La carte se limite aux données que le Backend autorise à la diffusion.

Documente les limites, l’attribution des données cartographiques et la nécessité de vérifier les conditions d’utilisation du fournisseur de tuiles avant production.

### 15. BILINGUISME

Le site propose le français et l’anglais.

Définis :

- Le sélecteur de langue.
- Les fichiers de traduction de l’interface.
- La conservation cohérente de la langue pendant la navigation.
- Les règles d’URL si des préfixes de langue sont retenus.
- Le comportement lorsqu’une traduction est absente.
- Les libellés des statuts, dates, formulaires et erreurs.
- La distinction entre langue de l’interface et langue du contenu.

Un contenu disponible en français uniquement ne doit pas être présenté comme intégralement traduit en anglais.

Le système ne doit pas imposer deux traductions pour publier une archive.

### 16. TABLEAUX DE BORD ET VISUALISATIONS

Définis les indicateurs pertinents pour chaque profil :

- Contributeur : brouillons, soumissions, demandes de correction et historique.
- Modérateur : dossiers affectés, échéances, décisions en attente et disponibilités.
- Responsable national : dossiers officiels ou sensibles autorisés, retards et remplacements.
- Administrateur : volume de contributions, état de la modération, vérification des structures, signalements et erreurs opérationnelles autorisées.
- Public : statistiques agrégées dont la diffusion a été approuvée.

Les données doivent provenir de l’API. Les indicateurs sensibles doivent respecter les permissions et les limites de diffusion.

Précise la signification de chaque indicateur et évite les graphiques purement décoratifs.

### 17. ÉTATS UI ET GESTION DES ERREURS

Chaque écran qui récupère des données doit gérer explicitement :

- Chargement initial.
- Actualisation.
- Résultat normal.
- Résultat vide.
- Erreur API.
- Absence de connexion.
- Accès refusé.
- Session expirée.
- Données devenues obsolètes.
- Action en cours.
- Succès.
- Erreur de validation.

Définis des messages compréhensibles, sans informations techniques sensibles. Les erreurs inattendues doivent disposer d’un mécanisme de récupération approprié.

Précise les règles de cache et d’invalidation de TanStack Query pour les listes, les détails, les mutations, les soumissions et la modération.

Évite les mises à jour optimistes pour les opérations critiques lorsque cela peut créer l’impression trompeuse qu’un contenu est approuvé ou publié.

### 18. ACCESSIBILITÉ ET RESPONSIVE DESIGN

Définis des exigences vérifiables :

- Navigation complète au clavier.
- Focus visible.
- Libellés et messages d’erreur associés aux champs.
- Contrastes suffisants.
- Boutons et liens correctement nommés.
- Modales utilisables avec clavier.
- Gestion accessible des notifications et mises à jour d’état.
- Alternatives à la carte interactive.
- Tableaux utilisables sur petits écrans.
- Cibles tactiles adaptées.
- Respect de la préférence de réduction des animations.
- Hiérarchie correcte des titres.

Prévois les vues mobile, tablette et ordinateur pour tous les parcours essentiels.

### 19. PERFORMANCE ET SÉCURITÉ FRONTEND

Documente :

- Découpage des routes et chargement différé des pages appropriées.
- Réduction des ressources et des dépendances.
- Gestion et redimensionnement des images.
- Pagination plutôt que chargement intégral de grandes collections.
- Prévention des doubles soumissions.
- Politique de cache.
- Nettoyage de l’état lors de la déconnexion.
- Protection contre les données sensibles conservées dans le navigateur.
- Validation des redirections.
- Prévention des liens dangereux et de l’injection de HTML non fiable.
- Gestion des erreurs de session.

N’intègre jamais de secret serveur dans les variables exposées au build Vite. Toute variable destinée au navigateur doit être considérée comme publique.

### 20. TESTS ET CRITÈRES D’ACCEPTATION

Définis :

- Tests unitaires des composants et utilitaires.
- Tests des formulaires.
- Tests de navigation.
- Tests des permissions visibles.
- Tests de parcours de soumission.
- Tests de correction et de version.
- Tests de modération et de double approbation.
- Tests des uploads.
- Tests de recherche.
- Tests du bilinguisme.
- Tests responsive.
- Tests d’accessibilité.
- Tests d’intégration avec une API simulée.
- Tests de bout en bout sur les parcours critiques.

Chaque critère d’acceptation doit avoir un résultat attendu explicite.

Les tests doivent prouver que :

- Un visiteur peut consulter les archives publiques.
- Un membre ne peut pas modifier les contributions d’un tiers sans permission.
- Un modérateur ne voit que les fonctions permises par son périmètre.
- Un contributeur ne voit jamais un bouton lui permettant d’approuver sa propre contribution.
- La double approbation est présentée correctement.
- Une archive confidentielle n’est pas exposée dans la recherche publique.
- Les erreurs API sont affichées sans casser toute l’interface.
- Les écrans principaux fonctionnent sur téléphone et ordinateur.
- Les contenus français et anglais utilisent les traductions disponibles sans prétendre qu’une archive non traduite l’est.

Ne prétends pas que des tests ont été exécutés. Le document doit spécifier les tests à réaliser.

### 21. STRUCTURE OBLIGATOIRE DU DOCUMENT

Le cahier des charges Frontend doit contenir :

1. Page de titre textuelle.
2. Historique des versions.
3. Résumé exécutif.
4. Objectifs et périmètre de la V1.
5. Décisions confirmées.
6. Décisions restant à valider.
7. Stack et architecture.
8. Structure des dossiers.
9. Direction artistique et design system.
10. Navigation et routes.
11. Pages publiques.
12. Authentification.
13. Espace membre.
14. Modération.
15. Administration.
16. Formulaires et soumissions.
17. Gestion des fichiers.
18. Recherche et filtres.
19. Carte et annuaire.
20. Bilinguisme.
21. Tableaux de bord et statistiques.
22. Client API et gestion du cache.
23. Gestion des sessions et permissions.
24. Accessibilité et responsive.
25. Performance et sécurité.
26. Tests et critères d’acceptation.
27. Déploiement et variables d’environnement.
28. Risques et décisions ouvertes.
29. Checklist de préparation à l’implémentation.
30. Glossaire.

Ajoute une table des matières avec liens internes. Utilise des tableaux structurés et des diagrammes Mermaid lorsque leur utilité est réelle.

### 22. CONTRÔLE DE COHÉRENCE AVEC LE BACKEND

Si `docs/cadrage/CAHIER_DES_CHARGES_BACKEND.md` existe, utilise-le comme référence contractuelle pour les routes, les réponses, les statuts, les permissions et les contraintes d’upload.

Si le Backend et le Frontend ne sont pas encore cohérents :

- Ne cache pas la contradiction.
- Ne modifie pas arbitrairement les décisions confirmées.
- Signale précisément l’écart.
- Propose une résolution.
- Identifie les éléments exigeant une validation.

Si le document Backend n’existe pas, base-toi sur le présent prompt et crée un registre des hypothèses à réconcilier lors de sa rédaction.

### 23. EXIGENCES DE QUALITÉ

Le document doit être en français, précis, professionnel et directement exploitable lors de l’implémentation future.

Chaque fonctionnalité doit indiquer :

- Son objectif.
- Les utilisateurs concernés.
- La route frontend.
- Les données nécessaires.
- Les actions disponibles.
- Les états d’interface.
- Les erreurs possibles.
- Les permissions requises.
- Les critères d’acceptation.
- Les dépendances avec le Backend.

Distingue les décisions confirmées, les recommandations et les choix en attente.

Ne développe pas l’application après avoir créé le document.

### 24. VÉRIFICATION FINALE

Avant de terminer :

- Vérifie que la navigation est complète.
- Vérifie la cohérence des routes frontend.
- Vérifie que les composants ne tentent pas de remplacer les autorisations du serveur.
- Vérifie la cohérence des statuts de modération.
- Vérifie la distinction entre sensibilité, visibilité et statut officiel.
- Vérifie les règles d’upload.
- Vérifie le bilinguisme.
- Vérifie les états de chargement, erreurs et résultats vides.
- Vérifie les exigences responsive et accessibilité.
- Vérifie les critères d’acceptation.
- Vérifie les liens internes et les diagrammes.
- Enregistre réellement le fichier Markdown à l’emplacement demandé.
- Fournis un bref compte rendu indiquant le fichier créé, ses sections principales et les décisions encore ouvertes.

**N’utilise pas TypeScript et ne commence pas à coder l’application.**