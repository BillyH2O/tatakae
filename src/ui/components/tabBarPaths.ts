export type TabPath = '/' | '/training' | '/stats' | '/leaderboard' | '/profile';

const MAIN_TAB_PATHS = new Set(['/', '', '/training', '/quests', '/stats', '/leaderboard', '/profile']);

/** True on tab root screens (no stack back affordance in the global profile header). */
export function isMainTabPath(pathname: string): boolean {
  return MAIN_TAB_PATHS.has(pathname);
}

/** Tab owning a route, so the bar stays meaningful on pushed screens (focus, settings, forms). */
export function tabForPath(pathname: string): TabPath {
  if (
    pathname.startsWith('/training') ||
    pathname.startsWith('/focus') ||
    pathname.startsWith('/quest') ||
    pathname.startsWith('/quests') ||
    pathname.startsWith('/mon-pourquoi') ||
    pathname.startsWith('/journal') ||
    pathname.startsWith('/competence')
  ) {
    return '/training';
  }
  if (pathname.startsWith('/stats') || pathname.startsWith('/session')) return '/stats';
  if (pathname.startsWith('/leaderboard')) return '/leaderboard';
  if (pathname.startsWith('/profile') || pathname.startsWith('/settings')) return '/profile';
  return '/';
}
