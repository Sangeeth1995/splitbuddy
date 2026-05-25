import crypto from 'crypto';

export function newId(prefix = ''): string {
  const id = crypto.randomBytes(9).toString('base64url');
  return prefix ? `${prefix}_${id}` : id;
}

export function newToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function newGroupCode(): string {
  // 6-char human-friendly code (no ambiguous chars)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}
