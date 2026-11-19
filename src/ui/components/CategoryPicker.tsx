import type { Category } from '../../domain/types';
import { en } from '../../i18n/en';
import { FilterChips } from './FilterChips';

/** Sentinel for FilterChips when `value` is null (not a real category id). */
const NO_CATEGORY = '__none__';

interface Props {
  categories: readonly Category[];
  value: string | null;
  onChange: (categoryId: string | null) => void;
}

/**
 * Category choice as wrapped chips ("None" first). Archived categories are not offered, except the
 * one already selected, so correcting an old session never silently drops its category.
 */
export function CategoryPicker({ categories, value, onChange }: Props) {
  const visible = categories.filter((category) => category.archivedAt === null || category.id === value);
  const options = [
    { value: NO_CATEGORY, label: en.stats.form.noCategory },
    ...visible.map((category) => ({
      value: category.id,
      label: category.archivedAt === null ? category.name : `${category.name} (${en.stats.history.archived})`,
    })),
  ];
  const chipValue = value ?? NO_CATEGORY;
  return (
    <FilterChips
      options={options}
      value={chipValue}
      onChange={(next) => onChange(next === NO_CATEGORY ? null : next)}
    />
  );
}
