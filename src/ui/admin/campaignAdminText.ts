import type { CampaignDraftError } from '../../domain/campaigns';
import { en } from '../../i18n/en';
import { EventQuestApiError } from '../../services/questBoard/eventQuestApi';
import { AuthError } from '../../services/sync/authClient';

const t = en.campaignAdmin;

export function campaignDraftErrorText(error: CampaignDraftError): string {
  return t.errors[error];
}

/** What to tell the admin when a campaign request fails. */
export function campaignRequestErrorText(error: unknown): string {
  if (error instanceof AuthError) return error.code === 'network' ? t.errors.network : t.signInFirst;
  if (error instanceof EventQuestApiError && error.code === 'forbidden') return en.eventQuestAdmin.forbidden;
  return t.errors.server;
}
