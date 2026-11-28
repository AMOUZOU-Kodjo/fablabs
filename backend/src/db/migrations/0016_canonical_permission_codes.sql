INSERT INTO permissions (code, description) VALUES
  ('profile.read:own', 'Lire son propre profil'),
  ('profile.update:own', 'Modifier son propre profil'),
  ('profile.read:any_public', 'Lire les profils publics'),
  ('session.revoke:own', 'Révoquer une propre session'),
  ('notification.read:own', 'Lire ses notifications'),
  ('notification.preferences:manage:own', 'Gérer ses préférences de notification'),
  ('user.read:any_private', 'Lire les comptes privés'),
  ('user.suspend', 'Suspendre un compte'),
  ('stats.read:admin', 'Lire les statistiques d’administration'),
  ('submission.read:assigned', 'Lire les soumissions attribuées'),
  ('submission.read:detail', 'Lire le détail d’une soumission selon contexte'),
  ('submission.decide', 'Décider sur une soumission attribuée'),
  ('submission.publish', 'Publier une soumission approuvée'),
  ('moderation.assign.confirm', 'Confirmer une affectation'),
  ('moderation.assign.override', 'Corriger une affectation'),
  ('report.create', 'Créer un signalement'),
  ('report.handle', 'Traiter un signalement'),
  ('reexamination.request', 'Demander un réexamen'),
  ('reexamination.decide', 'Décider un réexamen'),
  ('file.upload:intention', 'Créer une intention d’upload'),
  ('file.download', 'Télécharger un fichier autorisé'),
  ('search.query', 'Interroger la recherche'),
  ('stats.read:public', 'Lire les statistiques publiques'),
  ('system.retention.run', 'Exécuter la rétention'),
  ('system.role.grant', 'Accorder un rôle'),
  ('system.backup.read', 'Consulter l’état des sauvegardes'),
  ('system.search.reindex', 'Demander une réindexation')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('member','org_representative','moderator_specialized','national_team','national_replacement','admin','superadmin')
  AND p.code IN (
    'profile.read:own','profile.update:own','profile.read:any_public','session.revoke:own',
    'notification.read:own','notification.preferences:manage:own','search.query','stats.read:public','file.upload:intention'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('moderator_specialized','national_team','national_replacement','admin','superadmin')
  AND p.code IN (
    'submission.read:assigned','submission.read:detail','submission.decide','submission.publish',
    'moderation.assign.confirm','report.handle','reexamination.decide','file.download'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('admin','superadmin')
  AND p.code IN (
    'user.read:any_private','user.suspend','stats.read:admin','system.backup.read',
    'system.search.reindex','moderation.assign.override'
  )
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code = 'superadmin'
  AND p.code IN ('system.retention.run','system.role.grant','system.backup.restore','audit.read')
ON CONFLICT DO NOTHING;
