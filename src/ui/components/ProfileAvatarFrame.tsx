import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { profileAvatarFrame, profileAvatarOuterSize, questCard, questCardTone } from '../theme/tokens';

type FramePressable = Pick<PressableProps, 'onPress' | 'accessibilityRole' | 'accessibilityLabel'>;

interface ProfileAvatarFrameProps extends FramePressable {
  size: number;
  /** Quest-style accent; defaults to theme secondary. */
  accent?: string;
  children: ReactNode;
}

/** RPG portrait ring: gradient bezel, dark gutter, inner highlight. */
export function ProfileAvatarFrame({ size, accent, children, onPress, accessibilityRole, accessibilityLabel }: ProfileAvatarFrameProps) {
  const { palette, colors } = useTheme();
  const accentColor = accent ?? palette.secondary;
  const tone = questCardTone(accentColor, 'done', colors);
  const outer = profileAvatarOuterSize(size);
  const outerRadius = outer / 2;
  const mid = size + 2 * profileAvatarFrame.innerRim;
  const midRadius = mid / 2;
  const coreRadius = size / 2;

  const frame = (
    <LinearGradient
      colors={[...tone.border]}
      locations={[...tone.borderLocations]}
      start={questCard.shared.diagonalStart}
      end={questCard.shared.diagonalEnd}
      style={[
        styles.gradient,
        {
          width: outer,
          height: outer,
          borderRadius: outerRadius,
          padding: profileAvatarFrame.gradient,
          boxShadow: tone.glow,
        },
      ]}
    >
      <View
        style={[
          styles.gutter,
          {
            width: mid + 2 * profileAvatarFrame.gutter,
            height: mid + 2 * profileAvatarFrame.gutter,
            borderRadius: (mid + 2 * profileAvatarFrame.gutter) / 2,
            padding: profileAvatarFrame.gutter,
            backgroundColor: colors.abyss,
          },
        ]}
      >
        <LinearGradient
          colors={[withAlpha(accentColor, 0.55), withAlpha(accentColor, 0.2), withAlpha(colors.text, 0.08)]}
          locations={[0, 0.45, 1]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={[styles.innerRing, { width: mid, height: mid, borderRadius: midRadius, padding: profileAvatarFrame.innerRim }]}
        >
          <View style={[styles.clip, { width: size, height: size, borderRadius: coreRadius, backgroundColor: colors.nightRaised }]}>
            {children}
          </View>
        </LinearGradient>
      </View>
    </LinearGradient>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel}>
        {frame}
      </Pressable>
    );
  }

  return frame;
}

const styles = StyleSheet.create({
  gradient: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  gutter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerRing: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clip: {
    overflow: 'hidden',
  },
});
