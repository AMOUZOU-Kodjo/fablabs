import { ErrorRegistry } from './error-registry.js';

export class AppError extends Error {
  constructor(code, details = null, messageOverride, expose = true) {
    const reg = ErrorRegistry[code] || ErrorRegistry.INTERNAL_ERROR;
    super(messageOverride || reg.message);
    this.name = 'AppError';
    this.code = ErrorRegistry[code] ? code : 'INTERNAL_ERROR';
    this.status = reg.status;
    this.details = details;
    this.expose = expose;
  }
}
