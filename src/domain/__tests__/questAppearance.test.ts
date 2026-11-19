import { PRODUCT } from '../../config/product';
import { iconsMatchingFilter, pageCount, pageOfIndex, slicePage } from '../questAppearance';

describe('iconsMatchingFilter', () => {
  const catalog = PRODUCT.habits.iconChoices;

  it('returns the full catalog for all', () => {
    expect(iconsMatchingFilter(catalog, 'all')).toEqual(catalog);
  });

  it('returns only sport icons present in the catalog', () => {
    const sport = iconsMatchingFilter(catalog, 'sport');
    expect(sport.length).toBeGreaterThan(0);
    expect(sport.every((id) => (catalog as readonly string[]).includes(id))).toBe(true);
    expect(sport).toContain('run');
    expect(sport).not.toContain('laptop');
  });

  it('pages a long catalog', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    expect(pageCount(0, 2)).toBe(1);
    expect(pageCount(5, 2)).toBe(3);
    expect(pageOfIndex(-1, 2)).toBe(0);
    expect(pageOfIndex(4, 2)).toBe(2);
    expect(slicePage(items, 1, 2)).toEqual(['c', 'd']);
  });
});
