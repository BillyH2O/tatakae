import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { Animated, StyleSheet } from 'react-native';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { withAlpha } from '../theme/color';
import { questCard } from '../theme/tokens';
import { useBreath, useLap } from './glowMotion';
import type { IconName } from './HabitBadge';

/**
 * Motion of the quest glyph itself, separate from the card glow.
 * `none` — still. `glow` — the light color swells over the glyph and fades.
 * `shine` — a light band crosses the tile and lights the glyph as it passes.
 * `float` — the glyph bobs gently, lit at the top of its rise.
 */
export type QuestIconEffect = 'none' | 'glow' | 'shine' | 'float';

export const QUEST_ICON_EFFECTS: readonly QuestIconEffect[] = ['none', 'glow', 'shine', 'float'];

/** `habit` — glyph in the quest color. `white` — plain white glyph that only the animation colors. */
export type QuestIconTone = 'habit' | 'white';

const shared = questCard.shared;

/**
 * Glyph drawn twice: `base`, and `light` on top whose opacity the effect drives.
 * Renders inside the icon tile, which clips the shine band.
 */
export function QuestIconGlyph({
  icon,
  base,
  light,
  effect,
  size,
}: {
  icon: string;
  base: string;
  light: string;
  effect: QuestIconEffect;
  size: number;
}) {
  const reduced = useReducedMotion();
  const breath = useBreath(shared.iconGlowMs, reduced || (effect !== 'glow' && effect !== 'float'));
  const sweep = useLap(!reduced && effect === 'shine', shared.iconShineMs, shared.iconShineRestMs);

  const lightOpacity =
    effect === 'glow'
      ? breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
      : effect === 'shine'
        ? sweep.interpolate({ inputRange: [0, 0.35, 0.5, 0.65, 1], outputRange: [0, 0, 1, 0, 0] })
        : effect === 'float'
          ? breath.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] })
          : 0;
  const rise =
    effect === 'float' ? breath.interpolate({ inputRange: [0, 1], outputRange: [-shared.iconFloat, shared.iconFloat] }) : 0;
  const bandX = sweep.interpolate({ inputRange: [0, 1], outputRange: [-shared.tile, shared.tile] });

  return (
    <>
      {effect === 'shine' ? (
        <Animated.View pointerEvents="none" style={[styles.band, { transform: [{ translateX: bandX }, { skewX: '-20deg' }] }]}>
          <LinearGradient
            colors={['transparent', withAlpha(light, 0.45), 'transparent']}
            start={shared.horizontalStart}
            end={shared.horizontalEnd}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
      <Animated.View style={{ transform: [{ translateY: rise }] }}>
        <MaterialCommunityIcons name={icon as IconName} size={size} color={base} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: lightOpacity }]}>
          <MaterialCommunityIcons
            name={icon as IconName}
            size={size}
            color={light}
            style={{ textShadowColor: withAlpha(light, 0.8), textShadowRadius: shared.iconLightBlur }}
          />
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  band: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    left: 0,
    width: shared.tile / 2,
  },
});
