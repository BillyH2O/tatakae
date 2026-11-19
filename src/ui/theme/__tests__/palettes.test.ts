import { contrastRatio, parseHex } from '../contrast';
import { PALETTES, type ThemeId } from '../palettes';

const ratio = (a: string, b: string) => contrastRatio(parseHex(a), parseHex(b));

/** WCAG AA: 4.5 for body text, 3 for controls and large text. */
const TEXT = 4.5;
const CONTROL = 3;

/** Palettes built to the AA rule (see the comment above `mana` in palettes.ts). */
const CHECKED: readonly ThemeId[] = ['kingdom', 'azure', 'ocean', 'mana', 'sakura', 'onyx', 'blackhole', 'desert', 'gildedTide', 'runeSteel', 'hologram'];

describe.each(CHECKED)('palette %s', (id) => {
  const p = PALETTES[id];

  it('keeps text readable on cards and selected cells', () => {
    expect(ratio(p.text, p.night)).toBeGreaterThanOrEqual(TEXT);
    expect(ratio(p.textMuted, p.night)).toBeGreaterThanOrEqual(TEXT);
    expect(ratio(p.text, p.selected)).toBeGreaterThanOrEqual(TEXT);
  });

  it('keeps the dark ink readable on a secondary (action) button', () => {
    expect(ratio(p.bg, p.secondary)).toBeGreaterThanOrEqual(TEXT);
  });

  it('makes action, selection and danger visible on cards', () => {
    expect(ratio(p.secondary, p.night)).toBeGreaterThanOrEqual(CONTROL);
    expect(ratio(p.primaryBright, p.selected)).toBeGreaterThanOrEqual(CONTROL);
    expect(ratio(p.danger ?? '#FF7A7A', p.night)).toBeGreaterThanOrEqual(CONTROL);
  });
});
