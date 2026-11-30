export const ROUTES = {
  home: '/',
  archives: '/archives',
  archiveDetail: '/archives/:id',
  organizations: '/organisations',
  organizationDetail: '/organisations/:id',
  search: '/recherche',
  map: '/carte',
  equipment: '/equipements',
  events: '/evenements',
  login: '/connexion',
  register: '/inscription',
  verifyEmail: '/verification-email',
  forgotPassword: '/mot-de-passe-oublie',
  resetPassword: '/reinitialisation',
  dashboard: '/espace',
  profile: '/espace/profil',
  contributions: '/espace/contributions',
  submissionDetail: '/espace/soumissions/:id',
  submissionCorrections: '/espace/soumissions/:id/corrections',
  notifications: '/espace/notifications',
  myOrganizations: '/espace/organisations',
  organizationNew: '/espace/organisations/nouvelle',
  organizationEdit: '/espace/organisations/:id/modifier',
  submit: '/contribuer',
  moderation: '/moderation',
  admin: '/admin',
  forbidden: '/403',
  notFound: '/404',
  serverError: '/500',
  sessionExpired: '/session-expired',
};

export function archivePath(id) {
  return `/archives/${encodeURIComponent(id)}`;
}

export function organizationPath(id) {
  return `/organisations/${encodeURIComponent(id)}`;
}

export function organizationNewPath() {
  return ROUTES.organizationNew;
}

export function organizationEditPath(id) {
  return `/espace/organisations/${encodeURIComponent(id)}/modifier`;
}

export function submissionPath(id) {
  return `/espace/soumissions/${encodeURIComponent(id)}`;
}

export function submissionCorrectionPath(id) {
  return `/espace/soumissions/${encodeURIComponent(id)}/corrections`;
}
