import type { EventQuestDraftError } from '../../domain/questBoard';
import { en } from '../../i18n/en';
import { EventQuestApiError } from '../../services/questBoard/eventQuestApi';
import { AuthError } from '../../services/sync/authClient';

const t = en.eventQuestAdmin;

export function draftErrorText(error: EventQuestDraftError): string {
  return t.errors[error];
}

/** What to tell the admin when a request fails. */
export function adminRequestErrorText(error: unknown): string {
  if (error instanceof AuthError) return error.code === 'network' ? t.errors.network : t.signInFirst;
  if (error instanceof EventQuestApiError && error.code === 'forbidden') return t.forbidden;
  return t.errors.server;
}
