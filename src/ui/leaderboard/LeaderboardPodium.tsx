import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import type { LeaderboardEntry, LeaderboardMetric } from '../../domain/leaderboard';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { useBreath } from '../components/glowMotion';
import { ProfileAvatarFrame } from '../components/ProfileAvatarFrame';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { leaderboardUi, profileAvatarOuterSize, rpgFont, space } from '../theme/tokens';
import { LeaderboardAvatar } from './LeaderboardAvatar';
import { metricDisplay, ROMAN } from './leaderboardFormat';

const t = en.leaderboard;

interface Props {
  /** Ranks 1–3, best first (fewer when the board is small). */
  top: readonly LeaderboardEntry[];
  metric: LeaderboardMetric;
  meId: string | null;
  onPress: (entry: LeaderboardEntry) => void;
}

/** Second, first, third: the champion stands in the middle, on the tallest plinth. */
const ORDER = [1, 0, 2] as const;
const PLINTH = [leaderboardUi.plinthHeight.first, leaderboardUi.plinthHeight.second, leaderboardUi.plinthHeight.third];

/** The three best players on stepped plinths, metal-tinted, rising in on arrival. */
export function LeaderboardPodium({ top, metric, meId, onPress }: Props) {
  const reduced = useReducedMotion();
  const [rise] = useState(() => ORDER.map(() => new Animated.Value(0)));
  const key = top.map((entry) => entry.playerId).join(',');

  useEffect(() => {
    if (reduced) {
      for (const value of rise) value.setValue(1);
      return;
    }
    for (const value of rise) value.setValue(0);
    // Third, second, then the champion.
    const animation = Animated.stagger(
      110,
      [2, 0, 1].map((slot) =>
        Animated.timing(rise[slot] as Animated.Value, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ),
    );
    animation.start();
    return () => animation.stop();
  }, [key, metric, reduced, rise]);

  return (
    <View style={styles.row}>
      {ORDER.map((index, slot) => {
        const entry = top[index];
        const progress = rise[slot] as Animated.Value;
        return (
          <Animated.View
            key={index}
            style={[
              styles.column,
              {
                opacity: progress,
                transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
              },
            ]}
          >
            {entry ? (
              <PodiumPlace entry={entry} place={index} metric={metric} isMe={entry.playerId === meId} onPress={onPress} />
            ) : (
              <EmptyPlace place={index} />
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}

function PodiumPlace({
  entry,
  place,
  metric,
  isMe,
  onPress,
}: {
  entry: LeaderboardEntry;
  place: number;
  metric: LeaderboardMetric;
  isMe: boolean;
  onPress: (entry: LeaderboardEntry) => void;
}) {
  const { colors, palette } = useTheme();
  const reduced = useReducedMotion();
  const metal = leaderboardUi.tiers[place] ?? palette.secondary;
  const first = place === 0;
  const size = first ? leaderboardUi.podiumAvatar.first : leaderboardUi.podiumAvatar.other;
  const outer = profileAvatarOuterSize(size);
  const breath = useBreath(2800, reduced || !first);
  const display = metricDisplay(entry, metric);

  return (
    <Pressable
      onPress={() => onPress(entry)}
      accessibilityRole="button"
      accessibilityLabel={t.rowA11y(entry.rank, entry.pseudo, `${display.value} ${display.unit}`)}
      style={styles.place}
    >
      <View style={[styles.portrait, { width: outer + 24, height: outer + (first ? 30 : 12) }]}>
        {first ? (
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.halo,
                {
                  width: outer + 28,
                  height: outer + 28,
                  borderRadius: (outer + 28) / 2,
                  top: 30 - 14,
                  backgroundColor: withAlpha(metal, 0.16),
                  boxShadow: `0 0 28px 10px ${withAlpha(metal, 0.35)}`,
                  opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
                },
              ]}
            />
            <MaterialCommunityIcons
              name="crown"
              size={30}
              color={metal}
              style={[styles.crown, { textShadowColor: withAlpha(metal, 0.8) }]}
            />
          </>
        ) : null}
        <View style={{ marginTop: first ? 30 : 12 }}>
          <ProfileAvatarFrame size={size} accent={metal}>
            <LeaderboardAvatar url={entry.avatarUrl} size={size} />
          </ProfileAvatarFrame>
        </View>
      </View>

      <Text style={[styles.name, { color: isMe ? palette.secondary : colors.text }]} numberOfLines={1}>
        {isMe ? t.you : entry.pseudo}
      </Text>
      <Text style={[styles.level, { color: colors.textMuted }]}>{t.level(entry.level)}</Text>

      <LinearGradient
        colors={[withAlpha(metal, 0.34), withAlpha(metal, 0.1), withAlpha(colors.bg, 0)]}
        locations={[0, 0.55, 1]}
        style={[styles.plinth, { height: PLINTH[place], borderTopColor: metal }]}
      >
        <Text style={[styles.numeral, { color: metal, textShadowColor: withAlpha(metal, 0.6) }]}>{ROMAN[place]}</Text>
        <Text style={[styles.value, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
          {display.value}
        </Text>
        <Text style={[styles.unit, { color: colors.textMuted }]} numberOfLines={1}>
          {display.unit}
        </Text>
      </LinearGradient>
    </Pressable>
  );
}

function EmptyPlace({ place }: { place: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.place}>
      <View style={{ flex: 1 }} />
      <View style={[styles.plinth, styles.emptyPlinth, { height: PLINTH[place], borderTopColor: colors.border }]}>
        <Text style={[styles.numeral, { color: colors.textFaint }]}>{ROMAN[place]}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingTop: space.sm,
  },
  column: { flex: 1, alignSelf: 'stretch', justifyContent: 'flex-end' },
  place: { alignItems: 'center', justifyContent: 'flex-end' },
  portrait: { alignItems: 'center', justifyContent: 'flex-start' },
  halo: { position: 'absolute', alignSelf: 'center' },
  crown: { position: 'absolute', top: 0, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } },
  name: {
    marginTop: space.xs,
    fontFamily: font.bodyMedium,
    fontSize: 14,
    lineHeight: 18,
    maxWidth: '100%',
  },
  level: { fontFamily: font.body, fontSize: 11, lineHeight: 14, letterSpacing: 0.4 },
  plinth: {
    alignSelf: 'stretch',
    marginTop: space.sm,
    borderTopWidth: 2,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    alignItems: 'center',
    paddingTop: space.xs,
    paddingHorizontal: space.xs,
  },
  emptyPlinth: { borderStyle: 'dashed', opacity: 0.6 },
  numeral: {
    fontFamily: font.button,
    fontSize: 13,
    letterSpacing: 2,
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 0 },
  },
  value: {
    fontFamily: rpgFont.display,
    fontSize: 24,
    lineHeight: 28,
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
  unit: { fontFamily: font.body, fontSize: 10, lineHeight: 12, letterSpacing: 0.6, textTransform: 'uppercase' },
});
