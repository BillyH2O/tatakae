import type { ImageSource } from 'expo-image';

import type { ThemeId } from '../theme/palettes';
import { wallpaperForTheme } from '../theme/themeArt';
import { questDemoArt } from './features/QuestDemo';

/**
 * How a stage shows its art, so the subject is never under the text:
 * - `scene`: portrait art drawn with its subject in the upper half and an empty dark bottom;
 * - `banner`: landscape or square art kept whole in the top half, the text below it;
 * - `emblem`: a game object floating on the realm's night;
 * - `feature`: the plain lit night behind a feature screen, so its real component is the subject;
 * - `sky`: the competence screen's own night, over the whole page;
 * - `chrono`: the Focus screen's own backdrop (clock rings and stars);
 * - `wallpaper`: the realm's own wallpaper over the whole page, veiled so the text stays readable.
 */
export type StageArt =
  | { kind: 'scene'; source: ImageSource; position: 'top' | 'center' }
  | {
      kind: 'banner';
      source: ImageSource;
      /** Text sits on the art itself: darken it more. */
      deep?: boolean;
      /** Portrait art in the band: keep its top, where the subject is. */
      position?: 'top' | 'center';
    }
  | { kind: 'emblem'; source: ImageSource }
  | { kind: 'feature' }
  | { kind: 'sky'; accent: string }
  | { kind: 'chrono' }
  | { kind: 'wallpaper'; source: ImageSource; /** Darker veil, for words set in the middle of the art. */ dim?: boolean };

export type ArtStage =
  | 'introHook'
  | 'introQuest'
  | 'introFocus'
  | 'introRadar'
  | 'introSkill'
  | 'introUniverse'
  | 'name'
  | 'oracle'
  | 'battle'
  | 'foe'
  | 'screen'
  | 'moment'
  | 'why'
  | 'pace'
  | 'forging'
  | 'class'
  | 'before'
  | 'after'
  | 'access'
  | 'winterArc'
  | 'vow'
  | 'pass'
  | 'quest';

/** One portrait illustration per question stage (941×1672, subject up top). */
const ART = {
  pickQuest: require('../../../assets/images/onboarding/02-pick-a-quest.webp') as ImageSource,
  whoFights: require('../../../assets/images/onboarding/03-who-is-fighting.webp') as ImageSource,
  setOut: require('../../../assets/images/onboarding/05-before-you-set-out.webp') as ImageSource,
  fight: require('../../../assets/images/onboarding/06-what-is-your-fight.webp') as ImageSource,
  foe: require('../../../assets/images/onboarding/07-what-pulls-you-away.webp') as ImageSource,
  span: require('../../../assets/images/onboarding/08-how-long-focus.webp') as ImageSource,
  moment: require('../../../assets/images/onboarding/09-when-fight-best.webp') as ImageSource,
  why: require('../../../assets/images/onboarding/11-why-do-you-fight.webp') as ImageSource,
  pace: require('../../../assets/images/onboarding/12-how-long-you-focus.webp') as ImageSource,
  arena: require('../../../assets/images/onboarding/13-confidence-arena.webp') as ImageSource,
  oath: require('../../../assets/images/onboarding/14-oath-handshake.webp') as ImageSource,
  night: require('../../../assets/images/landscape2.webp') as ImageSource,
};

const scene = (source: ImageSource): StageArt => ({ kind: 'scene', source, position: 'top' });

/** `pageRealm` is the realm the page is painted in right now (the universe screen runs through several). */
export function artForStage(stage: ArtStage, realm: ThemeId, colors: { secondary: string }, pageRealm: ThemeId = realm): StageArt {
  switch (stage) {
    case 'introHook':
    case 'introRadar':
    // The before / after boards: the real Stats charts are the subject.
    case 'before':
    case 'after':
      return { kind: 'feature' };
    case 'introUniverse':
      // Each realm shown brings its own wallpaper with it.
      return { kind: 'wallpaper', source: wallpaperForTheme(pageRealm) };
    case 'introQuest':
      // The Winter Arc art fades into the page, as on the campaign screen.
      return { kind: 'banner', source: questDemoArt(), deep: true };
    case 'introSkill':
      // The tree and the sky's tint follow the realm, like the rest of the page.
      return { kind: 'sky', accent: colors.secondary };
    case 'introFocus':
      return { kind: 'chrono' };
    case 'name':
      return scene(ART.whoFights);
    case 'oracle':
      return scene(ART.setOut);
    case 'battle':
      return scene(ART.fight);
    case 'foe':
      return scene(ART.foe);
    case 'screen':
      // The sundial: time slipping by.
      return scene(ART.span);
    case 'moment':
      return scene(ART.moment);
    case 'why':
      return scene(ART.why);
    case 'pace':
      return scene(ART.pace);
    case 'quest':
      return scene(ART.pickQuest);
    case 'vow':
      return scene(ART.oath);
    case 'pass':
      return scene(ART.arena);
    case 'forging':
      // The whole realm behind the forge, darkened: its crest and checklist sit in the middle of it.
      return { kind: 'wallpaper', source: wallpaperForTheme(realm) ?? ART.night, dim: true };
    case 'winterArc':
      // The event wears its own art, as on the Winter Arc feature screen.
      return { kind: 'banner', source: questDemoArt(), deep: true };
    case 'class':
    case 'access':
      return { kind: 'banner', source: wallpaperForTheme(realm) ?? ART.night };
  }
}
