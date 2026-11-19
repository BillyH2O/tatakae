import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { mixHex, withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import {
  questAccentIconTile,
  questCard,
  questCardAccentTone,
  questCardBarUsesQuestColor,
  questCardIconUsesQuestColor,
  questCardTone,
  questCheckTone,
  questShellIconTile,
  skillCardUi,
  type QuestCardColorMode,
  type QuestPhase,
} from '../theme/tokens';
import type { IconName } from './HabitBadge';

export type { QuestCardColorMode };

export function QuestIcon({
  icon,
  color,
  phase,
  flat = false,
  colorMode = 'parts',
  glowWhenIdle = false,
  renderGlyph,
  tileFill,
  round = false,
  size = questCard.shared.tile,
  quit = false,
}: {
  icon: string;
  color: string;
  phase: QuestPhase;
  flat?: boolean;
  colorMode?: QuestCardColorMode;
  /** Icon tile halo even when progress has not started (competence objectives). */
  glowWhenIdle?: boolean;
  /** Draws a custom glyph (e.g. a mood face) in place of the icon font, in the computed glyph color. */
  renderGlyph?: (color: string, size: number) => ReactNode;
  /** Opaque tile background in place of the dark night fill (no wash on top). */
  tileFill?: string;
  /** Circle instead of the rounded square (competence tree medallions); same border, wash and glow. */
  round?: boolean;
  /** Outer size; defaults to the quest card tile. */
  size?: number;
  /** Habit to quit (addiction): a red "forbidden" badge on the tile corner. */
  quit?: boolean;
}) {
  const { colors: theme } = useTheme();
  const cardPaint = questCardTone(color, phase, theme);
  const iconQuest = flat && questCardIconUsesQuestColor(colorMode);
  const tilePhase = glowWhenIdle && phase === 'idle' ? 'active' : phase;
  const shellTile = flat && !iconQuest ? questShellIconTile(tilePhase, theme) : null;
  const questTile = iconQuest ? questAccentIconTile(color, tilePhase, theme) : null;
  const iconTile = questTile ?? shellTile;
  const glyph =
    flat && iconQuest && (phase !== 'idle' || glowWhenIdle)
      ? color
      : flat
        ? (shellTile?.glyph ?? cardPaint.icon)
        : cardPaint.icon;
  const tileGlow = iconTile?.tileGlow;
  const tile = (
    <LinearGradient
      colors={iconTile?.tileBorder ?? cardPaint.tileBorder}
      locations={questCard.shared.tileBorderLocations}
      start={questCard.shared.diagonalStart}
      end={questCard.shared.diagonalEnd}
      style={[
        styles.tileFrame,
        { width: size, height: size },
        round && { borderRadius: size / 2 },
        tileGlow && tileGlow !== 'none' ? { boxShadow: tileGlow } : undefined,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={[
          styles.tile,
          round && { borderRadius: size / 2 - questCard.shared.tileBorderWidth },
          { backgroundColor: tileFill ?? theme.night },
        ]}
      >
        {tileFill ? null : (
          <LinearGradient
            pointerEvents="none"
            colors={iconTile?.tileWash ?? cardPaint.tileWash}
            start={questCard.shared.diagonalStart}
            end={questCard.shared.diagonalEnd}
            style={StyleSheet.absoluteFill}
          />
        )}
        {renderGlyph ? (
          renderGlyph(glyph, questCard.shared.icon)
        ) : (
          <MaterialCommunityIcons name={icon as IconName} size={questCard.shared.icon} color={glyph} />
        )}
      </View>
    </LinearGradient>
  );
  if (!quit) return tile;
  return (
    <View style={{ width: size, height: size }}>
      {tile}
      <QuitBadge size={size} />
    </View>
  );
}

/** Corner mark of a habit to quit: a white "forbidden" glyph on a red disc. */
export function QuitBadge({ size }: { size: number }) {
  const { colors: theme } = useTheme();
  const badge = Math.max(14, Math.round(size * 0.42));
  return (
    <View
      pointerEvents="none"
      style={[
        styles.quitBadge,
        {
          width: badge,
          height: badge,
          borderRadius: badge / 2,
          backgroundColor: theme.danger,
          borderColor: theme.night,
          boxShadow: `0 0 8px ${withAlpha(theme.danger, 0.6)}`,
        },
      ]}
    >
      <MaterialCommunityIcons name="cancel" size={Math.round(badge * 0.72)} color="#FFFFFF" />
    </View>
  );
}

export function QuestCheck({
  color,
  phase,
  label,
  onPress,
}: {
  color: string;
  phase: QuestPhase;
  label: string;
  onPress: () => void;
}) {
  const { colors: theme } = useTheme();
  const paint = questCheckTone(color, phase, theme);
  const lit = phase !== 'idle';
  return (
    <View style={lit ? { borderRadius: questCard.shared.checkRadius, boxShadow: energyGlow(color, phase === 'done') } : undefined}>
      <Pressable
        onPress={onPress}
        hitSlop={questCard.shared.checkHitSlop}
        style={[styles.check, { borderColor: paint.border, overflow: 'hidden' }]}
        accessibilityRole="checkbox"
        aria-checked={phase === 'done'}
        accessibilityLabel={label}
      >
        {phase === 'done' ? (
          <LinearGradient
            colors={[withAlpha('#FFFFFF', 0.9), color, color]}
            locations={[0, 0.42, 1]}
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : phase === 'active' ? (
          <LinearGradient
            colors={[withAlpha(color, 0.55), withAlpha(color, 0.08)]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <MaterialCommunityIcons name="check-bold" size={questCard.shared.checkIcon} color={paint.icon} />
      </Pressable>
    </View>
  );
}

export function QuestProgress({
  ratio,
  color,
  flat = false,
  colorMode = 'parts',
  glowWhenIdle = false,
  colorTrack = false,
  edge = false,
}: {
  ratio: number;
  color: string;
  flat?: boolean;
  colorMode?: QuestCardColorMode;
  /** Track halo even at 0 % (competence objectives). */
  glowWhenIdle?: boolean;
  /** Unfilled part in a darker shade of the bar color instead of the theme track (banners). */
  colorTrack?: boolean;
  /** Thin square line along a card edge instead of the rounded bar. */
  edge?: boolean;
}) {
  const { colors: theme } = useTheme();
  const phase: QuestPhase = ratio >= 1 ? 'done' : ratio > 0 ? 'active' : 'idle';
  const cardPaint = questCardTone(color, phase, theme);
  const accentPaint = flat ? questCardAccentTone(phase, theme) : null;
  const paint = accentPaint ?? cardPaint;
  const questBar = flat && questCardBarUsesQuestColor(colorMode) && (phase !== 'idle' || glowWhenIdle);
  const fill = questBar ? color : paint.fill;
  const energy = phase === 'idle' && !glowWhenIdle ? null : fill;
  const clamped = Math.min(1, Math.max(0, ratio));
  const [anim] = useState(() => new Animated.Value(clamped));
  useEffect(() => {
    Animated.timing(anim, {
      toValue: clamped,
      duration: questCard.shared.progressMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped, anim]);

  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View
      style={[styles.meter, edge && styles.edgeMeter]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {energy ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glowBar,
            edge && styles.edgeBar,
            {
              width,
              backgroundColor: withAlpha(energy, 0.4),
              boxShadow: energyGlow(energy, phase === 'done'),
            },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.track,
          edge && styles.edgeBar,
          { backgroundColor: colorTrack ? mixHex(color, theme.night, 0.82) : paint.track },
          glowWhenIdle && phase === 'idle' ? { boxShadow: energyGlow(color, false) } : undefined,
        ]}
      >
        <Animated.View style={[styles.fill, edge && styles.edgeFill, { width }]}>
          {energy ? (
            <LinearGradient
              colors={[withAlpha('#FFFFFF', 0.85), energy, energy]}
              locations={[0, 0.4, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

function energyGlow(color: string, strong: boolean): string {
  return `0 0 ${strong ? 10 : 7}px ${withAlpha(color, strong ? 0.85 : 0.7)}`;
}

const styles = StyleSheet.create({
  quitBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileFrame: {
    width: questCard.shared.tile,
    height: questCard.shared.tile,
    borderRadius: questCard.shared.tileRadius,
    padding: questCard.shared.tileBorderWidth,
  },
  check: {
    width: questCard.shared.check,
    height: questCard.shared.check,
    borderRadius: questCard.shared.checkRadius,
    borderWidth: questCard.shared.checkBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tile: {
    flex: 1,
    borderRadius: questCard.shared.tileRadius - questCard.shared.tileBorderWidth,
    backgroundColor: questCard.shared.tileSurface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  meter: {
    height: questCard.shared.progressHeight,
    justifyContent: 'center',
    overflow: 'visible',
  },
  glowBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: questCard.shared.progressHeight,
    borderRadius: questCard.shared.progressRadius,
  },
  track: {
    height: questCard.shared.progressHeight,
    borderRadius: questCard.shared.progressRadius,
    backgroundColor: questCard.shared.track,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: questCard.shared.progressRadius,
    overflow: 'hidden',
  },
  edgeMeter: { height: skillCardUi.progressLine },
  edgeBar: { height: skillCardUi.progressLine, borderRadius: 0 },
  edgeFill: { borderRadius: 0 },
});
