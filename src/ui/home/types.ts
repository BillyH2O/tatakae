export const HOME_LAYOUT_IDS = ['1', '2', '3'] as const;
export type HomeLayoutId = (typeof HOME_LAYOUT_IDS)[number];

export const DEFAULT_HOME_LAYOUT: HomeLayoutId = '2';

export function nextHomeLayout(current: HomeLayoutId): HomeLayoutId {
  const index = HOME_LAYOUT_IDS.indexOf(current);
  const safe = index < 0 ? 0 : index;
  return HOME_LAYOUT_IDS[(safe + 1) % HOME_LAYOUT_IDS.length] ?? '1';
}

export function parseHomeLayout(value: string | null | undefined): HomeLayoutId {
  if (value === '1' || value === '2' || value === '3') return value;
  if (value === '4') return '3';
  return DEFAULT_HOME_LAYOUT;
}
