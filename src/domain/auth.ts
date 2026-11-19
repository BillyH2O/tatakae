/** Client-side checks for the cloud account forms. The server stays the authority. */

export type EmailIssue = 'missing' | 'invalid';
export type PasswordIssue = 'missing' | 'tooShort' | 'tooLong';

export interface PasswordRules {
  minLength: number;
  maxLength: number;
}

/** Accounts are keyed by a lowercase, trimmed address. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

// One @, something on both sides, a dot in the domain, no spaces. Enough to catch typos.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailIssue(raw: string): EmailIssue | null {
  const email = normalizeEmail(raw);
  if (!email) return 'missing';
  return EMAIL_SHAPE.test(email) ? null : 'invalid';
}

/** Rules for a new password. A current password is only checked for presence. */
export function passwordIssue(password: string, rules: PasswordRules): PasswordIssue | null {
  if (!password) return 'missing';
  if (password.length < rules.minLength) return 'tooShort';
  if (password.length > rules.maxLength) return 'tooLong';
  return null;
}

/** Keeps the digits of a pasted or typed code, up to its length ("123 456" → "123456"). */
export function normalizeCode(raw: string, length: number): string {
  return raw.replace(/\D/g, '').slice(0, length);
}

export function isCompleteCode(code: string, length: number): boolean {
  return code.length === length && /^\d+$/.test(code);
}

/** Whole seconds left before another code may be requested; 0 when allowed. */
export function resendWaitSeconds(sentAtMs: number | null, nowMs: number, cooldownSec: number): number {
  if (sentAtMs === null) return 0;
  const left = cooldownSec * 1000 - (nowMs - sentAtMs);
  return left > 0 ? Math.ceil(left / 1000) : 0;
}
