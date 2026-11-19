import type { useRouter } from 'expo-router';

import { PRODUCT } from '../../config/product';
import { emailIssue, isCompleteCode, passwordIssue } from '../../domain/auth';
import { en } from '../../i18n/en';
import type { AfterSignIn } from '../../services/sync/accountService';
import { AuthError } from '../../services/sync/authClient';

const t = en.auth.fields;
const rules = { minLength: PRODUCT.auth.passwordMinLength, maxLength: PRODUCT.auth.passwordMaxLength };

export function emailError(email: string): string | null {
  const issue = emailIssue(email);
  return issue === 'missing' ? t.emailMissing : issue === 'invalid' ? t.emailInvalid : null;
}

/** A password being chosen (sign-up, reset, change). */
export function newPasswordError(password: string): string | null {
  const issue = passwordIssue(password, rules);
  if (issue === 'missing') return t.passwordMissing;
  if (issue === 'tooShort') return t.passwordTooShort(rules.minLength);
  if (issue === 'tooLong') return t.passwordTooLong(rules.maxLength);
  return null;
}

/** A password being typed to prove who you are: only presence is checked. */
export function currentPasswordError(password: string): string | null {
  return password ? null : t.passwordMissing;
}

export function codeError(code: string): string | null {
  return isCompleteCode(code, PRODUCT.auth.codeLength) ? null : t.codeIncomplete(PRODUCT.auth.codeLength);
}

export function serverError(err: unknown): string {
  const text = en.cloud.errors[err instanceof AuthError ? err.code : 'unknown'];
  // A Google / Apple failure names its reason (from Neon Auth), so a tester can report it.
  if (err instanceof AuthError && err.code === 'provider_unavailable' && err.message && err.message !== err.code) {
    return `${text} (${err.message})`;
  }
  return text;
}

/** Closes every auth page once signed in: back to the account screen, or into the restored save. */
export function leaveAuth(router: ReturnType<typeof useRouter>, to: AfterSignIn): void {
  router.dismissTo(to === 'home' ? '/' : '/settings/account');
}

/** Route params are strings or arrays of strings; keep the first. */
export function param(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}
