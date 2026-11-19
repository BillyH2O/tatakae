import { applyAdminPalette, isHexColor, paletteCode, parseAdminPalette } from '../adminPalette';
import { PALETTES } from '../palettes';

describe('admin palette', () => {
  const kingdom = PALETTES.kingdom;

  it('applies edits only when the admin layer is on', () => {
    const overrides = { kingdom: { primary: '#123456' } };
    expect(applyAdminPalette(kingdom, { enabled: false, overrides })).toBe(kingdom);
    expect(applyAdminPalette(kingdom, { enabled: true, overrides }).primary).toBe('#123456');
    expect(applyAdminPalette(PALETTES.azure, { enabled: true, overrides })).toBe(PALETTES.azure);
  });

  it('accepts full hex colors only', () => {
    expect(isHexColor('#A1b2C3')).toBe(true);
    expect(isHexColor('#A1B2C')).toBe(false);
    expect(isHexColor('red')).toBe(false);
  });

  it('drops unknown themes, fields and bad colors from a saved file', () => {
    const saved = JSON.stringify({
      enabled: true,
      overrides: {
        kingdom: { primary: '#ABCDEF', secondary: 'nope', id: '#000000' },
        gone: { primary: '#111111' },
      },
    });
    expect(parseAdminPalette(saved)).toEqual({ enabled: true, overrides: { kingdom: { primary: '#ABCDEF' } } });
    expect(parseAdminPalette('not json')).toEqual({ enabled: false, overrides: {} });
  });

  it('writes the palette as a palettes.ts entry', () => {
    const code = paletteCode(kingdom);
    expect(code.startsWith('  kingdom: {')).toBe(true);
    expect(code).toContain(`    primary: '${kingdom.primary}',`);
    expect(code).not.toContain('danger');
  });
});
