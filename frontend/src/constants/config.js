export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

export const APP_NAME = 'Archives des FabLabs au Togo';
export const DEFAULT_LANG = 'fr';
export const SUPPORTED_LANGS = ['fr', 'en'];
export const TIME_ZONE = 'Africa/Lome';
