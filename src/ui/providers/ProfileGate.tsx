import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useEffect } from 'react';

import { getProfile } from '../../db/repositories';
import { useQuery } from '../../hooks/useQuery';
import { isOnboardingRunHeld } from '../../services/onboardingRun';

/**
 * Sends new users to onboarding until a profile exists. The account pages stay open without one:
 * signing in from the title screen is how a save is restored on a new device.
 */
export function ProfileGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { preview } = useGlobalSearchParams<{ preview?: string }>();
  const { data: profile, loading } = useQuery(['profile'], getProfile);

  useEffect(() => {
    if (loading) return;
    const onOnboarding = pathname === '/onboarding' || pathname.startsWith('/onboarding/');
    if (!profile && !onOnboarding && !pathname.startsWith('/auth/')) {
      router.replace('/onboarding');
      return;
    }
    if (profile && onOnboarding && preview !== '1' && !isOnboardingRunHeld()) {
      router.replace('/');
    }
  }, [loading, profile, pathname, preview, router]);

  return children;
}
