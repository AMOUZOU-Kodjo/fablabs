import { api, setCsrfToken } from './client.js';

export function getCsrf() {
  return api.get('/auth/csrf');
}

export function getSession() {
  return api.get('/auth/session');
}

export function registerUser(payload) {
  return api.post('/auth/register', payload);
}

export function verifyEmail(payload) {
  return api.post('/auth/verify-email', payload);
}

export function resendVerification(payload) {
  return api.post('/auth/resend-verification', payload);
}

export function login(payload) {
  return api.post('/auth/login', payload);
}

export function logout() {
  return api.post('/auth/logout');
}

export function logoutAll(payload) {
  return api.post('/auth/logout-all', payload);
}

export function forgotPassword(payload) {
  return api.post('/auth/forgot-password', payload);
}

export function resetPassword(payload) {
  return api.post('/auth/reset-password', payload);
}

export function rememberCsrfToken(session) {
  if (session?.csrfToken) setCsrfToken(session.csrfToken);
}

export function clearCsrfToken() {
  setCsrfToken('');
}
