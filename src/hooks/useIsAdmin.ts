import { useEffect, useState } from 'react';

import { eventQuestAdminApi } from '../services/questBoard/eventQuestApi';
import { useAccount } from './useAccount';

/** Last answer per account, so an admin screen opened again does not wait on the network. */
const known = new Map<string, boolean>();

/**
 * Whether the signed-in account is an admin (asked to the server: `ADMIN_EMAILS` / `ADMIN_USER_IDS`).
 * `null` while the first answer is on its way. Admins see the limited-time quests editor, the
 * component playground and the data & demo mode screen. Signed out: never admin.
 */
export function useIsAdmin(): boolean | null {
  const { account } = useAccount();
  const key = account?.email ?? null;
  const [answer, setAnswer] = useState<{ key: string; admin: boolean } | null>(null);

  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    eventQuestAdminApi.isAdmin().then(
      (admin) => {
        known.set(key, admin);
        if (alive) setAnswer({ key, admin });
      },
      () => {
        // Offline: keep the last known answer, else not admin.
        if (alive) setAnswer({ key, admin: known.get(key) ?? false });
      },
    );
    return () => {
      alive = false;
    };
  }, [key]);

  if (account === undefined) return null;
  if (!key) return false;
  if (answer?.key === key) return answer.admin;
  return known.get(key) ?? null;
}
