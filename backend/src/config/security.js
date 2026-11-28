export const security = {
  session: {
    cookieName: 'session',
    csrfCookieName: 'csrf',
    rollingDays: 7,
    absoluteDays: 30,
  },
  purposes: {
    allowed: ['archive_document','archive_image','verification_evidence','report_evidence','project_image','event_cover','profile_avatar','organization_logo','avatar','other'],
    provider: {
      archive_document: 'r2', verification_evidence: 'r2', report_evidence: 'r2',
      archive_image: 'cloudinary', project_image: 'cloudinary', event_cover: 'cloudinary',
      profile_avatar: 'cloudinary', avatar: 'cloudinary', organization_logo: 'cloudinary', other: 'r2',
    },
  },
  rateLimits: {
    loginAccount: { windowMs: 15 * 60 * 1000, max: 10, lockMs: 15 * 60 * 1000 },
    loginIp: { windowMs: 15 * 60 * 1000, max: 30 },
    registerIp: { windowMs: 60 * 60 * 1000, max: 5 },
    forgotPassword: { windowMs: 60 * 60 * 1000, max: 3 },
    uploadIntents: { windowMs: 60 * 60 * 1000, max: 30 },
  },
  idempotencyTtlHours: 24,
};
