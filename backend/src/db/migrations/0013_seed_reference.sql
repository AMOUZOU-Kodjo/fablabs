INSERT INTO roles (code, is_system) VALUES
 ('member',true),('org_representative',true),('moderator_specialized',true),('national_team',true),('national_replacement',true),('admin',true),('superadmin',true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO permissions (code, description) VALUES
 ('profile.read:own','Lire son profil'),
 ('profile.update:own','Mettre à jour son profil'),
 ('profile.read:any_public','Lire un profil public'),
 ('session.revoke:own','Révoquer ses sessions'),
 ('notification.read:own','Lire ses notifications'),
 ('notification.preferences:manage:own','Gérer ses préférences de notification'),
 ('user.read:any_private','Lire un utilisateur'),
 ('user.suspend','Suspendre un utilisateur'),
 ('org.create','Créer une organisation'),
 ('org.update:own','Mettre à jour sa structure'),
 ('org.manage_members:own','Gérer les membres'),
 ('org.verification.submit','Soumettre une vérification'),
 ('org.verification.read:own','Lire ses vérifications'),
 ('org.verification.decide','Décider une vérification'),
 ('archive.read:public','Lire les archives publiques'),
 ('archive.create','Créer une archive'),
 ('archive.update:own','Modifier son archive'),
 ('submission.create','Créer une soumission'),
 ('submission.read:own','Lire ses soumissions'),
 ('submission.read:assigned','Lire les soumissions affectées'),
 ('submission.read:detail','Lire le détail de soumission'),
 ('submission.decide','Décider une soumission'),
 ('submission.publish','Publier une soumission'),
 ('moderation.assign.confirm','Confirmer une affectation'),
 ('moderation.assign.override','Modifier une affectation'),
 ('moderation.availability.manage:own','Gérer sa disponibilité'),
 ('report.create','Créer un signalement'),
 ('report.handle','Traiter un signalement'),
 ('reexamination.request','Demander un réexamen'),
 ('reexamination.decide','Décider un réexamen'),
 ('file.upload:intention','Créer une intention d’upload'),
 ('file.download','Télécharger un fichier'),
 ('search.query','Rechercher'),
 ('stats.read:public','Lire les stats publiques'),
 ('stats.read:admin','Lire les stats admin'),
 ('audit.read','Lire l’audit'),
 ('system.retention.run','Lancer la rétention'),
 ('system.role.grant','Gérer les rôles'),
 ('system.search.reindex','Réindexer la recherche'),
 ('system.backup.read','Lire l’état des sauvegardes')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code='member' AND p.code IN ('profile.read:own','profile.update:own','profile.read:any_public','session.revoke:own','notification.read:own','notification.preferences:manage:own','org.create','org.verification.submit','org.verification.read:own','archive.read:public','archive.create','archive.update:own','submission.create','submission.read:own','report.create','reexamination.request','file.upload:intention','file.download','search.query','stats.read:public')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('profile.read:own','profile.update:own','profile.read:any_public','session.revoke:own','notification.read:own','notification.preferences:manage:own','org.create','org.update:own','org.manage_members:own','org.verification.submit','org.verification.read:own','archive.read:public','archive.create','archive.update:own','submission.create','submission.read:own','report.create','reexamination.request','file.upload:intention','file.download','search.query','stats.read:public')
WHERE r.code='org_representative'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('profile.read:own','profile.update:own','profile.read:any_public','session.revoke:own','notification.read:own','notification.preferences:manage:own','archive.read:public','submission.read:assigned','submission.read:detail','submission.decide','moderation.availability.manage:own','report.handle','reexamination.decide','file.download','search.query','stats.read:public')
WHERE r.code IN ('moderator_specialized','national_team','national_replacement')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('profile.read:own','profile.update:own','profile.read:any_public','session.revoke:own','notification.read:own','notification.preferences:manage:own','user.read:any_private','user.suspend','org.create','org.update:own','org.manage_members:own','org.verification.read:own','org.verification.decide','archive.read:public','submission.read:detail','submission.publish','moderation.assign.confirm','moderation.assign.override','moderation.availability.manage:own','report.handle','reexamination.decide','file.download','search.query','stats.read:public','stats.read:admin','system.search.reindex','system.backup.read')
WHERE r.code='admin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.code='superadmin'
ON CONFLICT DO NOTHING;

INSERT INTO regions (code, name_fr, name_en) VALUES
 ('maritime','Région Maritime','Maritime Region'),
 ('plateaux','Région des Plateaux','Plateaux Region'),
 ('centrale','Région Centrale','Centrale Region'),
 ('kara','Région de la Kara','Kara Region'),
 ('savanes','Région des Savanes','Savanes Region')
ON CONFLICT (code) DO NOTHING;

INSERT INTO moderation_sla_policies (code, approval_mode, target_hours, alert75_hours) VALUES
 ('single_default','single',168,126),
 ('reinforced_default','reinforced',120,90),
 ('dual_default','dual',168,126)
ON CONFLICT (code) DO NOTHING;

INSERT INTO retention_policies (code, target_table, retention_days, action, is_active) VALUES
 ('sessions_expired','sessions',0,'delete',true),
 ('sessions_revoked','sessions',90,'delete',true),
 ('auth_tokens','auth_tokens',30,'delete',true),
 ('idempotency_keys','idempotency_keys',1,'delete',true),
 ('rate_limit_counters','rate_limit_counters',1,'delete',true),
 ('outbox_events','outbox_events',30,'delete',true),
 ('audit_logs','audit_logs',1825,'archive',true),
 ('notifications','notifications',365,'delete',true)
ON CONFLICT (code) DO NOTHING;
