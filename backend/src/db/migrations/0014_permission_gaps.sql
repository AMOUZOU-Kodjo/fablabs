INSERT INTO permissions (code, description) VALUES
 ('org.read:any','Lire une organisation selon publication ou périmètre'),
 ('org.update','Modifier une organisation du périmètre'),
 ('membership.manage','Gérer les membres d’une organisation'),
 ('archive.read:authenticated','Lire les archives réservées aux membres'),
 ('archive.read:organization','Lire les archives de son organisation'),
 ('archive.read:explicit','Lire une archive à permissions explicites'),
 ('archive.create_draft','Créer un brouillon d’archive'),
 ('archive.update:own_draft','Modifier son propre brouillon'),
 ('submission.approve:dual_second','Seconde approbation habilitée'),
 ('moderation.read','Lire la file de modération'),
 ('moderation.recommend','Générer des recommandations d’affectation'),
 ('user.manage','Gérer les comptes utilisateurs'),
 ('role.manage','Gérer les rôles'),
  ('config.manage','Gérer la configuration et la santé'),
  ('moderation.availability.manage:team','Gérer les disponibilités de l’équipe'),
  ('org.verify.decide','Décider une vérification d’organisation'),
  ('system.backup.restore','Restaurer une sauvegarde')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('admin','superadmin') AND p.code IN (
 'org.read:any','org.update','membership.manage','archive.read:authenticated','archive.read:organization',
  'archive.create_draft','archive.update:own_draft','submission.approve:dual_second','moderation.read',
  'moderation.recommend','moderation.availability.manage:team','org.verify.decide','user.manage','role.manage','config.manage'
)
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code='superadmin' AND p.code IN ('archive.read:explicit','system.backup.restore','audit.read','system.retention.run','system.role.grant')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code='member' AND p.code IN ('archive.read:authenticated','archive.create_draft','archive.update:own_draft','membership.manage')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code='org_representative' AND p.code IN ('org.read:any','org.update','membership.manage','archive.read:organization','archive.read:authenticated','archive.create_draft','archive.update:own_draft')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('moderator_specialized','national_team','national_replacement') AND p.code IN (
  'moderation.read','moderation.recommend','moderation.availability.manage:team','org.read:any',
  'archive.read:authenticated','archive.read:organization','submission.approve:dual_second','submission.publish'
)
ON CONFLICT DO NOTHING;
