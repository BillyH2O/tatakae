import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useIsAdmin } from '../../hooks/useIsAdmin';

/**
 * Renders its screen for admins only; anyone else lands back on Settings (a typed URL included).
 * `allow` opens it anyway (the data screen while in demo mode, so nobody gets stuck there).
 */
export function AdminOnly({ children, allow = false }: { children: ReactNode; allow?: boolean }) {
  const admin = useIsAdmin();
  if (allow || admin === true) return children;
  if (admin === null) return null;
  return <Redirect href="/settings" />;
}
