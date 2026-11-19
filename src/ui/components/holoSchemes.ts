import { mixHex, withAlpha } from '../theme/color';
import type { Palette } from '../theme/palettes';

/**
 * Color recipes for the home action button. Every scheme keeps the palette's `secondary` as the
 * main fill and changes what goes around it: frame, ornaments, gradient partner, depth.
 */
export const HOLO_SCHEMES = ['jade', 'gilded', 'twilight', 'aurora', 'deep', 'frosted', 'core'] as const;
export type HoloScheme = (typeof HOLO_SCHEMES)[number];

export interface HoloStop {
  readonly offset: string;
  readonly color: string;
  readonly opacity: number;
}

export interface HoloPaint {
  stops: readonly HoloStop[];
  /** `horizontal` runs the fill gradient left to right instead of top to bottom. */
  horizontal: boolean;
  /** Wide soft stroke outside the frame. */
  halo: string;
  frame: string;
  innerLine: string;
  hairline: string;
  ornament: string;
  starCore: string;
  starGlow: string;
  ink: string;
  inkGlow: string;
}

const WHITE = '#FFFFFF';
const BLACK = '#000000';

export function holoSchemePaint(scheme: HoloScheme, palette: Palette, lit: boolean): HoloPaint {
  const s = palette.secondary;
  const lift = lit ? 0.12 : 0;
  const light = (color: string, amount: number) => mixHex(color, WHITE, amount + lift);
  const dark = (color: string, amount: number) => mixHex(color, BLACK, amount);
  const darkInk = { ink: palette.bg, inkGlow: withAlpha(WHITE, 0.5) };
  const lightInk = { ink: palette.text, inkGlow: withAlpha(s, 0.9) };
  const stops = (...colors: string[]): HoloStop[] =>
    colors.map((color, index) => ({ offset: String(index / (colors.length - 1)), color, opacity: 1 }));

  switch (scheme) {
    case 'gilded':
      // Jade fill set in gold: palette `detail` frames it like a relic.
      return {
        stops: stops(light(s, 0.35), s, dark(s, 0.3)),
        horizontal: false,
        halo: s,
        frame: palette.detail,
        innerLine: light(palette.detail, 0.3),
        hairline: palette.detail,
        ornament: palette.detail,
        starCore: palette.detail,
        starGlow: light(palette.detail, 0.4),
        ...darkInk,
      };
    case 'twilight':
      // Secondary at the top sinking into the primary at the bottom.
      return {
        stops: stops(light(s, 0.3), s, mixHex(s, palette.primary, 0.75)),
        horizontal: false,
        halo: palette.primaryBright,
        frame: palette.primaryBright,
        innerLine: light(palette.primaryBright, 0.35),
        hairline: WHITE,
        ornament: palette.primaryBright,
        starCore: palette.primaryBright,
        starGlow: light(s, 0.5),
        ...darkInk,
      };
    case 'aurora':
      // Left-to-right sweep from secondary to primaryBright, white trim.
      return {
        stops: stops(s, mixHex(s, palette.primaryBright, 0.5), palette.primaryBright),
        horizontal: true,
        halo: mixHex(s, palette.primaryBright, 0.5),
        frame: light(s, 0.6),
        innerLine: WHITE,
        hairline: WHITE,
        ornament: WHITE,
        starCore: WHITE,
        starGlow: light(s, 0.5),
        ...darkInk,
      };
    case 'deep':
      // Dark jewel: secondary steeped in the night surface, lit edges, white ink.
      return {
        stops: stops(mixHex(s, palette.night, 0.35 - lift), mixHex(s, palette.night, 0.55), mixHex(s, palette.night, 0.75)),
        horizontal: false,
        halo: s,
        frame: light(s, 0.2),
        innerLine: light(s, 0.45),
        hairline: s,
        ornament: light(s, 0.3),
        starCore: s,
        starGlow: light(s, 0.6),
        ...lightInk,
      };
    case 'frosted':
      // Pale ice on top melting into secondary, white frame.
      return {
        stops: stops(light(s, 0.7), light(s, 0.25), s),
        horizontal: false,
        halo: light(s, 0.3),
        frame: WHITE,
        innerLine: WHITE,
        hairline: s,
        ornament: WHITE,
        starCore: s,
        starGlow: WHITE,
        ...darkInk,
      };
    case 'core':
      // Dark shell with a glowing secondary band through the middle.
      return {
        stops: stops(palette.night, mixHex(s, palette.night, 0.35), light(s, 0.15), mixHex(s, palette.night, 0.35), palette.night),
        horizontal: false,
        halo: s,
        frame: s,
        innerLine: light(s, 0.4),
        hairline: s,
        ornament: s,
        starCore: s,
        starGlow: WHITE,
        ...lightInk,
      };
    case 'jade':
    default:
      // Plain secondary, lit from above.
      return {
        stops: stops(light(s, 0.42), s, dark(s, 0.32)),
        horizontal: false,
        halo: s,
        frame: light(s, 0.4),
        innerLine: s,
        hairline: WHITE,
        ornament: light(s, 0.3),
        starCore: s,
        starGlow: palette.primaryBright,
        ...darkInk,
      };
  }
}
