Agis comme un auditeur technique senior chargé de vérifier la cohérence des cahiers des charges Backend et Frontend du projet Archives des FabLabs au Togo.

Lis intégralement les fichiers :

- `docs/cadrage/CAHIER_DES_CHARGES_BACKEND.md`
- `docs/cadrage/CAHIER_DES_CHARGES_FRONTEND.md`

Ne développe aucune fonctionnalité et ne génère pas de code applicatif.

Crée un rapport Markdown à l’emplacement `docs/cadrage/REVUE_COHERENCE_BACKEND_FRONTEND.md`.

Vérifie au minimum :

1. La concordance des routes REST, méthodes HTTP, paramètres et réponses.
2. La cohérence des statuts d’archives, des transitions et des messages affichés.
3. La cohérence entre rôles, permissions, périmètres et actions disponibles.
4. La protection des archives sensibles, restreintes et confidentielles.
5. La double approbation par deux personnes distinctes.
6. L’impossibilité pour un contributeur d’approuver sa propre soumission.
7. L’affectation proposée automatiquement, puis confirmée ou corrigée par un administrateur.
8. La gestion des absences et des remplaçants habilités.
9. Le parcours d’upload vers R2 et l’intégration de Cloudinary pour les images.
10. Les règles de recherche, de pagination, de filtres et d’accès aux résultats.
11. Le bilinguisme et la gestion des traductions manquantes.
12. Les notifications, erreurs réseau, expirations de session et états de chargement.
13. Les critères d’acceptation et leur testabilité.
14. Les hypothèses, dépendances, décisions non validées et risques.
15. La conformité de la stack avec React, Node.js, Express, PostgreSQL et JavaScript, sans TypeScript.

Pour chaque incohérence, indique le niveau de gravité, les deux exigences concernées, le risque concret et une résolution recommandée.

Classe les constatations en :
- Bloquant pour commencer l’implémentation.
- Bloquant pour la mise en production.
- Important.
- Amélioration facultative.

Ne modifie pas silencieusement les deux cahiers. Propose les corrections dans le rapport, puis attends une instruction explicite avant de modifier les documents source.

Termine par une checklist des décisions à valider et une conclusion sur l’état de préparation des deux cahiers pour l’implémentation.