import { useEffect, useState } from 'react';

import { type Account, AuthError, authClient } from '../services/sync/authClient';

export interface AccountState {
  /** Undefined while loading, null when signed out. */
  account: Account | null | undefined;
  error: AuthError['code'] | null;
}

/** The signed-in cloud account, reloaded whenever a session starts or ends. */
export function useAccount(): AccountState {
  const [state, setState] = useState<AccountState>({ account: undefined, error: null });

  useEffect(() => {
    let alive = true;
    const load = () => {
      authClient.getAccount().then(
        (account) => {
          if (alive) setState({ account, error: null });
        },
        (err: unknown) => {
          if (alive) setState({ account: null, error: err instanceof AuthError ? err.code : 'unknown' });
        },
      );
    };
    load();
    const unsubscribe = authClient.subscribe(load);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  return state;
}
