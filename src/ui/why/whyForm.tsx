import { DuplicateNameError, LimitReachedError } from '../../db/errors';
import { en } from '../../i18n/en';

/** Message for a failed My why / Competence write. Forms use the shared category, delete and dock components. */
export function whyFailure(error: unknown): string {
  if (error instanceof DuplicateNameError) return en.monPourquoi.duplicateName;
  if (error instanceof LimitReachedError) return en.monPourquoi.limitReached;
  return en.monPourquoi.saveFailed;
}
