import { PRODUCT } from '../config/product';

export type IconFilterId = (typeof PRODUCT.appearance.iconFilters)[number];

/** Icons from `catalog` that match the active theme filter. */
export function iconsMatchingFilter(catalog: readonly string[], filter: IconFilterId): readonly string[] {
  if (filter === 'all') return catalog;
  const themed = PRODUCT.appearance.iconsByFilter[filter];
  if (!themed) return catalog;
  const allowed = new Set<string>(themed);
  return catalog.filter((id) => allowed.has(id));
}

export function pageCount(total: number, pageSize: number): number {
  if (pageSize < 1) return 1;
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Zero-based page that contains `index`. Unknown indexes stay on the first page. */
export function pageOfIndex(index: number, pageSize: number): number {
  if (index < 0 || pageSize < 1) return 0;
  return Math.floor(index / pageSize);
}

export function slicePage<T>(items: readonly T[], page: number, pageSize: number): readonly T[] {
  if (pageSize < 1) return items;
  const start = Math.max(0, page) * pageSize;
  return items.slice(start, start + pageSize);
}
