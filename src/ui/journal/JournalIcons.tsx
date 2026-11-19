import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { JournalField, JournalMood, JournalTheme } from '../../domain/types';

/** Line icons drawn on a 24 grid: a faint fill under a rounded stroke, like the HUD icons. */
const STROKE = 1.8;
const FILL = 0.18;

/** Mouth curve per mood: control point y below 16 smiles, above frowns. */
const MOUTHS: Record<JournalMood, string> = {
  awful: 'M8 17.2 Q12 13.2 16 17.2',
  bad: 'M8.5 16.4 Q12 14.4 15.5 16.4',
  okay: 'M8.5 15.5 H15.5',
  good: 'M8.5 14.6 Q12 17.6 15.5 14.6',
  great: 'M7.8 13.8 Q12 19.4 16.2 13.8 Z',
};

/** Round face whose brows and mouth follow the mood, worst to best. */
export function MoodFaceIcon({ mood, color, size }: { mood: JournalMood; color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9.5} stroke={color} strokeWidth={STROKE} fill={color} fillOpacity={FILL / 2} />
      {mood === 'awful' ? (
        <Path d="M7.4 8.6 L10 9.6 M16.6 8.6 L14 9.6" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
      ) : null}
      <Circle cx={9} cy={10.6} r={1.15} fill={color} />
      <Circle cx={15} cy={10.6} r={1.15} fill={color} />
      <Path
        d={MOUTHS[mood]}
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={mood === 'great' ? color : 'none'}
        fillOpacity={mood === 'great' ? 0.35 : 0}
      />
    </Svg>
  );
}

/** Energy faces, drained (0) to charged (4): eyes open and the mouth lifts as energy rises. */
export function EnergyFaceIcon({ level, color, size }: { level: number; color: string; size: number }) {
  const line = { stroke: color, strokeWidth: STROKE, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9.5} {...line} fill={color} fillOpacity={FILL / 2} />
      {level === 0 ? (
        <>
          <Path d="M7.4 10.2 Q9 11.6 10.6 10.2 M13.4 10.2 Q15 11.6 16.6 10.2" {...line} fill="none" />
          <Path d="M10 16 H14" {...line} fill="none" />
          <Path d="M16.8 3.2 H19.6 L16.8 6 H19.6" {...line} strokeWidth={1.4} fill="none" />
        </>
      ) : null}
      {level === 1 ? (
        <>
          <Path d="M7.4 10.6 H10.6 M13.4 10.6 H16.6" {...line} fill="none" />
          <Circle cx={9} cy={11.6} r={0.9} fill={color} />
          <Circle cx={15} cy={11.6} r={0.9} fill={color} />
          <Path d="M8.8 16.4 Q12 15 15.2 16.4" {...line} fill="none" />
        </>
      ) : null}
      {level === 2 ? (
        <>
          <Circle cx={9} cy={10.6} r={1.15} fill={color} />
          <Circle cx={15} cy={10.6} r={1.15} fill={color} />
          <Path d="M8.8 15.6 H15.2" {...line} fill="none" />
        </>
      ) : null}
      {level === 3 ? (
        <>
          <Circle cx={9} cy={10.4} r={1.3} fill={color} />
          <Circle cx={15} cy={10.4} r={1.3} fill={color} />
          <Path d="M8.4 14.6 Q12 17.8 15.6 14.6" {...line} fill="none" />
        </>
      ) : null}
      {level >= 4 ? (
        <>
          <Path d="M7.4 11 Q9 8.8 10.6 11 M13.4 11 Q15 8.8 16.6 11" {...line} fill="none" />
          <Path d="M7.8 13.8 Q12 19.4 16.2 13.8 Z" {...line} fill={color} fillOpacity={0.35} />
          <Path d="M18.6 2.6 L16.8 5.6 H18.8 L17.4 8.4" {...line} strokeWidth={1.4} fill="none" />
        </>
      ) : null}
    </Svg>
  );
}

export type JournalSectionIcon = 'mood' | 'energy' | 'theme' | JournalField;

/** Header icon of a journal section. */
export function JournalIcon({ name, color, size }: { name: JournalSectionIcon; color: string; size: number }) {
  const line = { stroke: color, strokeWidth: STROKE, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'mood' ? (
        <>
          <Circle cx={12} cy={12} r={9.5} {...line} fill={color} fillOpacity={FILL} />
          <Circle cx={9} cy={10} r={1.1} fill={color} />
          <Circle cx={15} cy={10} r={1.1} fill={color} />
          <Path d="M8.3 14.2 Q12 17.6 15.7 14.2" {...line} fill="none" />
        </>
      ) : null}
      {name === 'theme' ? (
        <>
          <Circle cx={12} cy={12} r={9.5} {...line} fill={color} fillOpacity={FILL} />
          <Path d="M15.6 8.4 L13.4 13.4 L8.4 15.6 L10.6 10.6 Z" {...line} fill={color} fillOpacity={0.55} />
        </>
      ) : null}
      {name === 'energy' ? (
        <Path d="M13.4 2.5 L4.8 13.6 H11.2 L10.4 21.5 L19.2 10.2 H12.8 Z" {...line} fill={color} fillOpacity={0.55} />
      ) : null}
      {name === 'ideas' ? (
        <>
          <Path
            d="M12 2.8 A6.6 6.6 0 0 1 16.2 14.5 C15.4 15.2 15 16 15 16.9 H9 C9 16 8.6 15.2 7.8 14.5 A6.6 6.6 0 0 1 12 2.8 Z"
            {...line}
            fill={color}
            fillOpacity={FILL}
          />
          <Path d="M9.4 19.3 H14.6 M10.5 21.6 H13.5 M12 6.6 A2.8 2.8 0 0 0 9.2 9.4" {...line} fill="none" />
        </>
      ) : null}
      {name === 'wentWell' ? (
        <>
          <Rect x={4.5} y={3} width={15} height={18} rx={2.4} {...line} fill={color} fillOpacity={FILL} />
          <Path d="M8 8.2 L9.4 9.6 L12 7 M8 13.4 L9.4 14.8 L12 12.2 M14 8.4 H16.4 M14 13.6 H16.4 M8 18 H16" {...line} fill="none" />
        </>
      ) : null}
      {name === 'wentBadly' ? (
        <>
          <Path d="M2.5 20 L9.2 7.5 L13.4 15 L15.8 11 L21.5 20 Z" {...line} fill={color} fillOpacity={FILL} />
          <Path d="M7.4 10.9 L9.2 12.2 L11 10.9" {...line} fill="none" />
          <Path d="M9.2 7.5 V3.5 L12.6 4.6 L9.2 5.8" {...line} fill={color} fillOpacity={0.55} />
        </>
      ) : null}
      {name === 'toImprove' ? (
        <>
          <Path d="M3 20.5 H21" {...line} fill="none" />
          <Path d="M5 20.5 V15.5 H9 V20.5 M10 20.5 V11.5 H14 V20.5 M15 20.5 V7.5 H19 V20.5" {...line} fill={color} fillOpacity={FILL} />
          <Path d="M4.5 11 L10.5 5.5 L13.4 7.8 L18.5 3 M15.2 3 H18.5 V6.3" {...line} fill="none" />
        </>
      ) : null}
    </Svg>
  );
}

/** Main theme of a day: flag, heart, shield, book, leaf, two people. */
export function JournalThemeIcon({ theme, color, size }: { theme: JournalTheme; color: string; size: number }) {
  const line = { stroke: color, strokeWidth: STROKE, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {theme === 'progress' ? (
        <>
          <Path d="M5.5 21.5 V3" {...line} fill="none" />
          <Path d="M5.5 4 H18.5 L15.6 8.2 L18.5 12.4 H5.5 Z" {...line} fill={color} fillOpacity={FILL * 2} />
        </>
      ) : null}
      {theme === 'gratitude' ? (
        <Path
          d="M12 20.4 C6.4 16.6 3 13.4 3 9.2 C3 6.4 5.2 4.2 7.8 4.2 C9.6 4.2 11 5.2 12 6.7 C13 5.2 14.4 4.2 16.2 4.2 C18.8 4.2 21 6.4 21 9.2 C21 13.4 17.6 16.6 12 20.4 Z"
          {...line}
          fill={color}
          fillOpacity={FILL * 2}
        />
      ) : null}
      {theme === 'challenge' ? (
        <>
          <Path d="M12 2.8 L19.6 5.6 V11.4 C19.6 16 16.4 19.4 12 21.2 C7.6 19.4 4.4 16 4.4 11.4 V5.6 Z" {...line} fill={color} fillOpacity={FILL} />
          <Path d="M12 7 V17 M8.6 10.4 H15.4" {...line} fill="none" />
        </>
      ) : null}
      {theme === 'learning' ? (
        <>
          <Path d="M12 6.4 C10 4.8 6.8 4.4 3.2 5 V18.4 C6.8 17.8 10 18.2 12 19.8 Z" {...line} fill={color} fillOpacity={FILL} />
          <Path d="M12 6.4 C14 4.8 17.2 4.4 20.8 5 V18.4 C17.2 17.8 14 18.2 12 19.8 Z" {...line} fill={color} fillOpacity={FILL} />
        </>
      ) : null}
      {theme === 'wellbeing' ? (
        <>
          <Path d="M5 19 C4.4 11.4 9.2 5.4 19.6 4.4 C20.2 13.4 15.4 19.4 5 19 Z" {...line} fill={color} fillOpacity={FILL * 2} />
          <Path d="M4.2 20.4 C8 15.6 11.4 12.4 15.6 9" {...line} fill="none" />
        </>
      ) : null}
      {theme === 'relationships' ? (
        <>
          <Circle cx={8.6} cy={8} r={3.1} {...line} fill={color} fillOpacity={FILL} />
          <Circle cx={16.2} cy={9} r={2.6} {...line} fill={color} fillOpacity={FILL} />
          <Path d="M2.8 19.6 C3.4 15.6 5.8 13.6 8.6 13.6 C11.4 13.6 13.8 15.6 14.4 19.6" {...line} fill="none" />
          <Path d="M14.2 14.2 C14.8 13.9 15.5 13.8 16.2 13.8 C18.6 13.8 20.6 15.6 21.2 18.8" {...line} fill="none" />
        </>
      ) : null}
    </Svg>
  );
}
