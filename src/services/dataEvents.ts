export type DataTopic =
  | 'sessions'
  | 'quests'
  | 'goals'
  | 'profile'
  | 'categories'
  | 'xp'
  | 'wallet'
  | 'settings'
  | 'notifications'
  | 'why'
  | 'journal'
  | 'blocker'
  /** Measured screen time (Android) and its per-app categories. */
  | 'screenTime'
  /** The cached list of the admin's limited-time quests. */
  | 'questBoard'
  /** Campaigns: the cached list, the player's enrollments and checks. */
  | 'campaigns'
  /** World leaderboard: membership and the cached boards. */
  | 'leaderboard';

type Listener = (topics: readonly DataTopic[]) => void;

/** Tiny pub/sub: services emit after a write, `useQuery` refetches the affected topics. */
export class DataEvents {
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(...topics: DataTopic[]): void {
    for (const listener of [...this.listeners]) listener(topics);
  }
}

export const dataEvents = new DataEvents();
