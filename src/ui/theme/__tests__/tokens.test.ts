import { blend, contrastRatio, parseHex } from '../contrast';
import {
  colors,
  panelAlpha,
  profileAvatarOuterSize,
  profileStripAvatarOuterSize,
  profileStripUi,
  usesLandscapeBackground,
  usesPomodoroBackground,
  veil,
  veilForPath,
} from '../tokens';

const PANEL = parseHex(colors.nightRaised);
// Worst case behind a translucent panel: a pure white patch of the landscape.
const WHITE = { r: 255, g: 255, b: 255 };

describe('theme contrast', () => {
  it.each([
    ['text', colors.text],
    ['textMuted', colors.textMuted],
  ])('%s on a 0.90 panel over white stays ≥ 4.5:1', (_name, color) => {
    const background = blend(PANEL, panelAlpha.home, WHITE);
    expect(contrastRatio(parseHex(color), background)).toBeGreaterThanOrEqual(4.5);
  });

  it('computes known WCAG ratios', () => {
    expect(contrastRatio(WHITE, { r: 0, g: 0, b: 0 })).toBeCloseTo(21, 5);
    expect(contrastRatio(WHITE, WHITE)).toBe(1);
  });
});

describe('profileStripAvatarOuterSize', () => {
  it('includes the RPG avatar bezel', () => {
    expect(profileStripAvatarOuterSize()).toBe(profileAvatarOuterSize(profileStripUi.avatar));
  });
});

describe('usesLandscapeBackground', () => {
  it('is true only on home', () => {
    expect(usesLandscapeBackground('/')).toBe(true);
    expect(usesLandscapeBackground('')).toBe(true);
    expect(usesLandscapeBackground('/onboarding')).toBe(true);
    expect(usesLandscapeBackground('/training')).toBe(false);
    expect(usesLandscapeBackground('/focus')).toBe(false);
  });
});

describe('usesPomodoroBackground', () => {
  it('is true on focus routes only', () => {
    expect(usesPomodoroBackground('/focus')).toBe(true);
    expect(usesPomodoroBackground('/')).toBe(false);
    expect(usesPomodoroBackground('/training')).toBe(false);
  });
});

describe('veilForPath', () => {
  it('darkens the landscape per screen', () => {
    expect(veilForPath('/')).toBe(veil.home);
    expect(veilForPath('/training')).toBe(veil.training);
    expect(veilForPath('/quests')).toBe(veil.training);
    expect(veilForPath('/stats')).toBe(veil.stats);
    expect(veilForPath('/profile')).toBe(veil.profile);
    expect(veilForPath('/focus')).toBe(veil.focus);
    expect(veilForPath('/elsewhere')).toBe(veil.fallback);
  });
});
