import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { questCard, questCardTone, type ThemeColors } from '../theme/tokens';

type OrnateTone = ReturnType<typeof questCardTone>;

/** Full RPG frame: gradient border, surface wash, outer glow (legacy quest card look). */
export function QuestCardOrnate({ tone, children }: { tone: OrnateTone; children: ReactNode }) {
  return (
    <LinearGradient
      colors={tone.border}
      locations={tone.borderLocations}
      start={questCard.shared.diagonalStart}
      end={questCard.shared.diagonalEnd}
      style={[styles.frame, { boxShadow: tone.glow }]}
    >
      <LinearGradient
        colors={tone.surface}
        start={questCard.shared.horizontalStart}
        end={questCard.shared.horizontalEnd}
        style={styles.surface}
      >
        <LinearGradient
          pointerEvents="none"
          colors={tone.wash}
          locations={questCard.shared.washLocations}
          start={questCard.shared.diagonalStart}
          end={questCard.shared.diagonalEnd}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </LinearGradient>
    </LinearGradient>
  );
}

/** Plain list cell: neutral border; optional quest-tinted surface (accent cards). */
export function QuestCardFlat({
  paint,
  surface,
  surfaceWash,
  children,
}: {
  paint: ThemeColors;
  surface?: readonly [string, string, string];
  surfaceWash?: readonly [string, string, string];
  children: ReactNode;
}) {
  const fill = surface ?? ([paint.nightRaised, paint.night, paint.nightRaised] as const);
  const wash = surfaceWash ?? (['transparent', 'transparent', 'transparent'] as const);
  return (
    <View style={[styles.frame, styles.flatFrame, { borderColor: paint.border }]}>
      <LinearGradient
        colors={fill}
        start={questCard.shared.horizontalStart}
        end={questCard.shared.horizontalEnd}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={wash}
        locations={questCard.shared.washLocations}
        start={questCard.shared.diagonalStart}
        end={questCard.shared.diagonalEnd}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    minHeight: questCard.shared.minHeight,
    borderRadius: questCard.shared.radius,
    padding: questCard.shared.borderWidth,
  },
  flatFrame: {
    padding: 0,
    borderWidth: questCard.shared.borderWidth,
    overflow: 'hidden',
    position: 'relative',
  },
  surface: {
    flex: 1,
    borderRadius: questCard.shared.radius - questCard.shared.borderWidth,
    overflow: 'hidden',
  },
});
