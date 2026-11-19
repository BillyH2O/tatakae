import type { Category } from '../../domain/types';
import { CategoryPicker } from './CategoryPicker';

interface Props {
  categories: readonly Category[];
  value: string | null;
  onChange: (categoryId: string | null) => void;
}

/** Optional category for a quest, picked among the 8 fixed ones (hidden ones are left out). */
export function QuestCategoryChoice({ categories, value, onChange }: Props) {
  return <CategoryPicker categories={categories} value={value} onChange={onChange} />;
}
