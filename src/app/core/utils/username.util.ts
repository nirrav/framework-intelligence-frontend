const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export function isValidEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.length > 254) return false;
  const at = normalized.indexOf('@');
  if (at <= 0 || at !== normalized.lastIndexOf('@') || at >= normalized.length - 1) return false;
  const local = normalized.slice(0, at);
  const domain = normalized.slice(at + 1);
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false;
  return EMAIL_PATTERN.test(normalized);
}

/**
 * Generates a username preview matching the backend `UsernameGenerator` rules:
 * lowercase local part before `@`, preserving periods between names, normalizing unsupported chars.
 */
export function previewUsernameFromEmail(email: string | null | undefined): string {
  if (!isValidEmail(email)) return '';
  const normalized = normalizeEmail(email);
  const localPart = normalized.slice(0, normalized.indexOf('@')).trim().toLowerCase();
  let sanitized = localPart
    .replace(/[^a-z0-9._-]/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+/, '')
    .replace(/[._-]+$/, '');
  if (!sanitized) sanitized = 'user';
  if (sanitized.length > 64) {
    sanitized = sanitized.slice(0, 64).replace(/[._-]+$/, '') || 'user';
  }
  return sanitized;
}
