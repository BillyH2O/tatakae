import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { PRODUCT } from '../../../config/product';

function missingIcons(names: readonly string[]): string[] {
  const glyphs = MaterialCommunityIcons.glyphMap as Record<string, number>;
  return names.filter((name) => !(name in glyphs));
}

describe('appearance icon choices', () => {
  it('only offers habit icons that exist in the MaterialCommunityIcons font', () => {
    expect(missingIcons(PRODUCT.habits.iconChoices)).toEqual([]);
  });

  it('only offers category icons that exist in the MaterialCommunityIcons font', () => {
    expect(missingIcons(PRODUCT.categories.iconChoices)).toEqual([]);
  });
});
