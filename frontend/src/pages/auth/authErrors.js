export function authErrorMessage(t, error, fallback = 'auth.errors.generic') {
  const keys = {
    AUTH_INVALID_CREDENTIALS: 'auth.errors.invalidCredentials',
    AUTH_EMAIL_NOT_VERIFIED: 'auth.errors.emailNotVerified',
    ACCOUNT_SUSPENDED: 'auth.errors.accountSuspended',
    EMAIL_TAKEN: 'auth.errors.emailTaken',
    TOKEN_INVALID: 'auth.errors.tokenInvalid',
    TOKEN_EXPIRED: 'auth.errors.tokenExpired',
    TOO_MANY_ATTEMPTS: 'auth.errors.rateLimited',
    CSRF_INVALID: 'auth.errors.csrfInvalid',
    RATE_LIMITED: 'auth.errors.rateLimited',
    VALIDATION_ERROR: 'auth.errors.validation',
    MALFORMED_REQUEST: 'auth.errors.validation',
    NETWORK_ERROR: 'common.networkError',
  };
  return t(keys[error?.code] || fallback);
}
