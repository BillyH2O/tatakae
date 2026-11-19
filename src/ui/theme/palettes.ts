/**
 * One full look of the app. Azure is the palette in use today.
 * Other ids reuse the same night surfaces and only swap the accent pair,
 * until a theme selector paints the interface from the active palette.
 */
export interface Palette {
  id: ThemeId;
  /** Page background. */
  bg: string;
  /** Cards, tab bar, segmented track. */
  night: string;
  /** Raised panels. */
  nightRaised: string;
  /** Selected surface (active segment, selected cell). */
  selected: string;
  /** Deepest point of the shell, under the footer. */
  abyss: string;
  /** Hairline outlines. */
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Big figures: durations, scores, KPIs. */
  figure: string;
  /** Crystal counter. */
  crystal: string;
  /** Primary actions, bars, links. */
  primary: string;
  primaryBright: string;
  primaryPressed: string;
  /** Highlighted controls (filters, avatar ring, active tab). */
  secondary: string;
  /** Decorative marks: button ornaments, quest emblem, XP, warnings. */
  detail: string;
  /** Destructive actions. Set when the default red is too close to the accent or the surface. */
  danger?: string;
}

export const THEME_IDS = [
  'kingdom',
  'azure',
  'frost',
  'emerald',
  'crimson',
  'ocean',
  'nebula',
  'obsidianJade',
  'ancientForest',
  'mana',
  'sakura',
  'onyx',
  'blackhole',
  'desert',
  'gildedTide',
  'runeSteel',
  'hologram',
] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Ids saved by older versions, mapped to the theme that replaced them. */
const RENAMED_THEME_IDS: Readonly<Record<string, ThemeId>> = { fantasy: 'ocean' };

export const DEFAULT_THEME_ID: ThemeId = 'kingdom';

const night: Pick<
  Palette,
  'bg' | 'night' | 'nightRaised' | 'selected' | 'abyss' | 'border' | 'text' | 'textMuted' | 'textFaint' | 'detail'
> = {
  bg: '#041827',
  night: '#071F32',
  nightRaised: '#0A2036',
  selected: '#103B61',
  abyss: '#03121E',
  border: '#2B4A62',
  text: '#F3F7FC',
  textMuted: '#A1B6CA',
  textFaint: '#6F879C',
  detail: '#D9AD61',
};

export const PALETTES: Record<ThemeId, Palette> = {
  /** Default. Sky castle on the former Ocean palette: blue-teal night, sky-blue selection, sand action, gold trim. */
  kingdom: {
    id: 'kingdom',
    bg: '#061722',
    night: '#081923',
    nightRaised: '#102633',
    selected: '#19394D',
    abyss: '#020C13',
    border: '#304654',
    text: '#F5F1E8',
    textMuted: '#B7C4CF',
    textFaint: '#778EA2',
    primary: '#31B7EF',
    primaryBright: '#83DCFF',
    primaryPressed: '#1885B6',
    figure: '#FFF4DC',
    crystal: '#8EDCFF',
    secondary: '#EFD5A1',
    detail: '#EAB65F',
  },
  /** Blue night surfaces, green selection and controls. */
  azure: {
    id: 'azure',
    ...night,
    figure: '#C9F7DE',
    crystal: '#9FF0C8',
    primary: '#2FC27A',
    primaryBright: '#7FE8B0',
    primaryPressed: '#1E8F57',
    secondary: '#6ADB9A',
  },
  /** Azure surfaces and blues. The detail accent is a light cyan. */
  frost: {
    id: 'frost',
    ...night,
    figure: '#55D4FF',
    crystal: '#7FD8FF',
    primary: '#159CFF',
    primaryBright: '#32A9FF',
    primaryPressed: '#0E6FBF',
    secondary: '#C8F6FF',
    detail: '#C8F6FF',
  },
  emerald: {
    id: 'emerald',
    bg: '#041712',
    night: '#081F19',
    nightRaised: '#102D25',
    selected: '#164B3C',
    abyss: '#020B08',
    border: '#285044',
    text: '#EFFAF4',
    textMuted: '#AFCBBE',
    textFaint: '#76998A',
    primary: '#28C991',
    primaryBright: '#89F5C9',
    primaryPressed: '#14865F',
    figure: '#E3FFF0',
    crystal: '#A4FFE1',
    secondary: '#62E7B4',
    detail: '#E7C583',
  },
  crimson: {
    id: 'crimson',
    bg: '#2A0C12',
    night: '#3A121A',
    nightRaised: '#4A1822',
    selected: '#6B2432',
    abyss: '#16060A',
    border: '#8A3A48',
    text: '#FFF5F6',
    textMuted: '#E2B8BE',
    textFaint: '#A87882',
    figure: '#FFB3BA',
    crystal: '#FFD0D4',
    primary: '#E23B4A',
    primaryBright: '#FF6B78',
    primaryPressed: '#B42332',
    secondary: '#F8D7A8',
    detail: '#E7C583',
    danger: '#FF9A5C',
  },
  /** Deep sea: very dark blue surfaces, light blue selection, action and trim. */
  ocean: {
    id: 'ocean',
    bg: '#020814',
    night: '#04101F',
    nightRaised: '#081A2E',
    selected: '#0F2C4D',
    abyss: '#01040A',
    border: '#1E3A5C',
    text: '#EEF6FF',
    textMuted: '#A9C3DE',
    textFaint: '#7090B2',
    primary: '#7CC8FF',
    primaryBright: '#BDE4FF',
    primaryPressed: '#3E92D6',
    figure: '#E6F4FF',
    crystal: '#A8DDFF',
    secondary: '#9AD4FF',
    detail: '#B9D3EA',
    danger: '#FF7A7A',
  },
  nebula: {
    id: 'nebula',
    bg: '#031329',
    night: '#031021',
    nightRaised: '#0A203B',
    selected: '#073C79',
    abyss: '#010814',
    border: '#24577C',
    text: '#F4F6FF',
    textMuted: '#B4C9E8',
    textFaint: '#7194C0',
    primary: '#009DFF',
    primaryBright: '#63DEFF',
    primaryPressed: '#075BCC',
    figure: '#F5F5FF',
    crystal: '#42D9FF',
    secondary: '#26C8FF',
    detail: '#FFD078',
  },
  obsidianJade: {
    id: 'obsidianJade',
    bg: '#090C0B',
    night: '#111614',
    nightRaised: '#1A221E',
    selected: '#243D30',
    abyss: '#040605',
    border: '#34453B',
    text: '#F2F7F3',
    textMuted: '#B5C4BA',
    textFaint: '#81978A',
    primary: '#52D68A',
    primaryBright: '#A0FFC3',
    primaryPressed: '#279653',
    figure: '#F0FFF4',
    crystal: '#BEFADD',
    secondary: '#79E8A3',
    detail: '#D9BE83',
  },
  ancientForest: {
    id: 'ancientForest',
    bg: '#11160D',
    night: '#191F13',
    nightRaised: '#252E1C',
    selected: '#3B4B2A',
    abyss: '#070A05',
    border: '#46543A',
    text: '#F5F3E5',
    textMuted: '#C4C9AF',
    textFaint: '#929C7C',
    primary: '#A3C76A',
    primaryBright: '#D8EEA5',
    primaryPressed: '#6B8B3D',
    figure: '#FFF4D6',
    crystal: '#D9F2BC',
    secondary: '#E4CF96',
    detail: '#D5AA59',
  },
  /**
   * The palettes below follow one rule: surfaces are a single hue family, `primary` marks
   * selection (filters, tabs, charts), `secondary` marks action (main buttons), `detail` is decor
   * only. Every text and control pair passes WCAG AA on `night` (palettes.test.ts).
   */
  /** Indigo dusk, periwinkle selection, mint action, gold trim. */
  mana: {
    id: 'mana',
    bg: '#0B0A1C',
    night: '#121029',
    nightRaised: '#1A1736',
    selected: '#2A2560',
    abyss: '#06050F',
    border: '#3A3570',
    text: '#F2F0FF',
    textMuted: '#B3AED6',
    textFaint: '#7D78A6',
    primary: '#7B8CFF',
    primaryBright: '#A9B6FF',
    primaryPressed: '#5563D9',
    figure: '#F0EDFF',
    crystal: '#C6F7E9',
    secondary: '#5EF2C2',
    detail: '#E9C46A',
    danger: '#FF6B8B',
  },
  /** Plum night, orchid selection, blossom action, gold trim. */
  sakura: {
    id: 'sakura',
    bg: '#140B17',
    night: '#1D1121',
    nightRaised: '#26172B',
    selected: '#3D2050',
    abyss: '#0B060D',
    border: '#4A2F57',
    text: '#FCF2F8',
    textMuted: '#D3B5CB',
    textFaint: '#9A7C93',
    primary: '#B57BFF',
    primaryBright: '#D9B8FF',
    primaryPressed: '#8A55D6',
    figure: '#FFE8F3',
    crystal: '#F3D9FF',
    secondary: '#FF8CC0',
    detail: '#F4D58D',
    danger: '#FF7A4A',
  },
  /** Premium black: true-black OLED surfaces, platinum selection, champagne-gold action, silver trim. */
  onyx: {
    id: 'onyx',
    bg: '#000000',
    night: '#0B0B0D',
    nightRaised: '#141417',
    selected: '#26262C',
    abyss: '#000000',
    border: '#2F2F36',
    text: '#F5F5F3',
    textMuted: '#ABABB2',
    textFaint: '#71717A',
    primary: '#C8CCD4',
    primaryBright: '#F2F3F6',
    primaryPressed: '#8C9099',
    figure: '#FFFFFF',
    crystal: '#DDE3EC',
    secondary: '#D9BC7E',
    detail: '#B9BDC6',
    danger: '#FF6B6B',
  },
  /** Deep space: violet-black surfaces, accretion-orange selection, violet action, ember trim. */
  blackhole: {
    id: 'blackhole',
    bg: '#06040B',
    night: '#0D0915',
    nightRaised: '#161021',
    selected: '#2C1838',
    abyss: '#020104',
    border: '#3A2B4C',
    text: '#F7F2FF',
    textMuted: '#BDB1D4',
    textFaint: '#857A9C',
    primary: '#FF8A3D',
    primaryBright: '#FFB477',
    primaryPressed: '#C8601F',
    figure: '#FFEBD9',
    crystal: '#D2B6FF',
    secondary: '#B98CFF',
    detail: '#F2B36B',
    danger: '#FF6B8B',
  },
  /** Dune dusk: sand-brown surfaces, sun-orange selection, oasis-teal action, gold trim. */
  desert: {
    id: 'desert',
    bg: '#1A0F08',
    night: '#24160C',
    nightRaised: '#2F1D10',
    selected: '#4A2C16',
    abyss: '#0D0704',
    border: '#5A3E26',
    text: '#FFF4E6',
    textMuted: '#D9BFA0',
    textFaint: '#A2876A',
    primary: '#F29A3F',
    primaryBright: '#FFC27A',
    primaryPressed: '#B86A22',
    figure: '#FFEBD0',
    crystal: '#9FE3F0',
    secondary: '#4FC9C0',
    detail: '#E8C27A',
    danger: '#FF6B6B',
  },
  /** Gilded tide: abyssal teal-navy surfaces, cyan glow selection, antique-gold action and trim. */
  gildedTide: {
    id: 'gildedTide',
    bg: '#010A13',
    night: '#0A1428',
    nightRaised: '#0F1E30',
    selected: '#0E3A47',
    abyss: '#00050A',
    border: '#463A22',
    text: '#F0E6D2',
    textMuted: '#A9A493',
    textFaint: '#787565',
    primary: '#0AC8B9',
    primaryBright: '#5CF0F0',
    primaryPressed: '#0397AB',
    figure: '#F0E6D2',
    crystal: '#CDFAFA',
    secondary: '#C8AA6E',
    detail: '#C89B3C',
    danger: '#FF6B6B',
  },
  /** Rune steel: blue-slate panels, sky-cyan selection, jade action, pale-gold trim. */
  runeSteel: {
    id: 'runeSteel',
    bg: '#0B1620',
    night: '#12212E',
    nightRaised: '#1A2C3A',
    selected: '#1F4A5C',
    abyss: '#050B11',
    border: '#3E5868',
    text: '#EDE8DA',
    textMuted: '#A9B6BF',
    textFaint: '#76889A',
    primary: '#3FA9D6',
    primaryBright: '#8AD8F5',
    primaryPressed: '#23799F',
    figure: '#F2E3B6',
    crystal: '#9FE6F0',
    secondary: '#5BBFAF',
    detail: '#CDB57A',
    danger: '#FF7A6B',
  },
  /**
   * Hologram: dark-blue system window. Blue everywhere (surfaces, selection, action, glow lines);
   * green is kept for the crystal counter only, as the one subtle highlight.
   */
  hologram: {
    id: 'hologram',
    bg: '#020814',
    night: '#050F1F',
    nightRaised: '#0A182C',
    selected: '#0D2A4F',
    abyss: '#00040B',
    border: '#23446E',
    text: '#E8F3FF',
    textMuted: '#A0B8D6',
    textFaint: '#6C86A8',
    primary: '#2A7FFF',
    primaryBright: '#8FD3FF',
    primaryPressed: '#1450C8',
    figure: '#E6F6FF',
    crystal: '#5BE38A',
    secondary: '#6FC3FF',
    detail: '#A8E4FF',
    danger: '#FF5C7A',
  },
};

export function isThemeId(value: string): value is ThemeId {
  return (THEME_IDS as readonly string[]).includes(value);
}

/** Saved id as a current theme: renamed ids follow, removed ones give null. */
export function toThemeId(value: string): ThemeId | null {
  if (isThemeId(value)) return value;
  return RENAMED_THEME_IDS[value] ?? null;
}
