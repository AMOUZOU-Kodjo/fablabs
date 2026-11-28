export function nowUtcIso() { return new Date().toISOString(); }
export function addHours(date, hours) { return new Date(date.getTime() + hours * 3600 * 1000); }
