import type { Href } from 'expo-router';

import type { QuestCategoryFilter as Filter } from '../../domain/quests';
import type { Category } from '../../domain/types';
import { en } from '../../i18n/en';
import { CategoryFilterSelector } from './CategoryFilterSelector';

interface Props {
  categories: readonly Category[];
  value: Filter;
  onChange: (value: Filter) => void;
  /** Dimmed on "All", not pressable; `value` is kept for when it is enabled again. */
  disabled?: boolean;
}

const ALL = 'all';
const UNCATEGORIZED = 'uncategorized';

function keyOf(value: Filter): string {
  return value.kind === 'category' ? value.id : value.kind;
}

function filterOf(key: string): Filter {
  if (key === ALL) return { kind: 'all' };
  if (key === UNCATEGORIZED) return { kind: 'uncategorized' };
  return { kind: 'category', id: key };
}

/** Quest category filter on the shared chip rail (All, Uncategorized, then each category). */
export function QuestCategorySelector({ categories, value, onChange, disabled }: Props) {
  const options = [
    { key: ALL, label: en.quests.filter.all, all: true },
    { key: UNCATEGORIZED, label: en.quests.filter.uncategorized },
    ...categories
      .filter((category) => category.archivedAt === null)
      .map((category) => ({ key: category.id, label: category.name })),
  ];
  return (
    <CategoryFilterSelector
      options={options}
      selectedKey={disabled ? ALL : keyOf(value)}
      onSelect={(key) => onChange(filterOf(key))}
      manageHref={'/quest/categories' as Href}
      disabled={disabled}
    />
  );
}
