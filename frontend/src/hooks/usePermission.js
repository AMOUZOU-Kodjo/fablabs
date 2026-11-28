import { useAuth } from './useSession.js';

export function hasPermission(session, code, context = {}) {
  const matches = (session?.permissions || []).filter((permission) => permission.code === code);
  if (!matches.length) return false;
  if (!context.scopeType && !context.scopeId) return true;
  return matches.some(
    (permission) =>
      (!context.scopeType || permission.scopeType === context.scopeType) &&
      (!context.scopeId || !permission.scopeId || permission.scopeId === context.scopeId),
  );
}

export function usePermission(code, context = {}) {
  const { session } = useAuth();
  return hasPermission(session, code, context);
}
