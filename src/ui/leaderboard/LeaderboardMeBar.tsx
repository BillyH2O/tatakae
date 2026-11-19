import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LeaderboardEntry, LeaderboardMetric } from '../../domain/leaderboard';
import { en } from '../../i18n/en';
import { Button } from '../components/Button';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { border, leaderboardUi, rpgFont, space } from '../theme/tokens';
import { LeaderboardAvatar } from './LeaderboardAvatar';
import { metricDisplay } from './leaderboardFormat';

const t = en.leaderboard;

type Props =
  | { kind: 'ranked'; me: LeaderboardEntry; total: number; metric: LeaderboardMetric; onPress: () => void }
  /** `onPress` opens the membership sheet; absent in demo mode. */
  | { kind: 'unranked'; avatarUri: string | null; onPress?: () => void }
  | { kind: 'join'; onJoin: () => void }
  | { kind: 'signIn'; onSignIn: () => void };

/** The player's own standing, always in reach under the board, or the way in. */
export function LeaderboardMeBar(props: Props) {
  const { colors, palette } = useTheme();
  const shell = [
    styles.bar,
    {
      backgroundColor: withAlpha(colors.night, 0.96),
      borderTopColor: withAlpha(palette.secondary, 0.4),
      boxShadow: `0 -6px 24px ${withAlpha(palette.secondary, 0.14)}`,
    },
  ];

  if (props.kind === 'ranked') {
    const display = metricDisplay(props.me, props.metric);
    return (
      <Pressable
        onPress={props.onPress}
        style={shell}
        accessibilityRole="button"
        accessibilityLabel={t.rowA11y(props.me.rank, t.you, `${display.value} ${display.unit}`)}
      >
        <View style={[styles.ring, { borderColor: palette.secondary }]}>
          <LeaderboardAvatar url={props.me.avatarUrl} size={leaderboardUi.meAvatar} />
        </View>
        <View style={styles.text}>
          <Text style={[styles.title, { color: colors.text }]}>
            <Text style={[styles.rank, { color: palette.secondary }]}>{t.rank(props.me.rank)}</Text>
            {`  ${t.of(Math.max(props.total, props.me.rank))}`}
          </Text>
          <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>
            {`${t.you} · ${t.level(props.me.level)}`}
          </Text>
        </View>
        <View style={styles.score}>
          <Text style={[styles.value, { color: colors.text }]}>{display.value}</Text>
          <Text style={[styles.unit, { color: colors.textFaint }]}>{display.unit}</Text>
        </View>
      </Pressable>
    );
  }

  if (props.kind === 'unranked') {
    return (
      <Pressable
        onPress={props.onPress}
        disabled={!props.onPress}
        style={shell}
        accessibilityRole={props.onPress ? 'button' : 'text'}
        accessibilityLabel={t.unranked}
      >
        <View style={[styles.ring, { borderColor: colors.borderStrong }]}>
          <LeaderboardAvatar url={props.avatarUri} size={leaderboardUi.meAvatar} />
        </View>
        <Text style={[styles.sub, styles.text, { color: colors.textMuted }]}>{t.unranked}</Text>
        {props.onPress ? <MaterialCommunityIcons name="cog-outline" size={18} color={colors.textMuted} /> : null}
      </Pressable>
    );
  }

  const join = props.kind === 'join';
  return (
    <View style={shell}>
      <MaterialCommunityIcons name="sword-cross" size={22} color={palette.secondary} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {join ? t.joinTitle : t.signInTitle}
        </Text>
        <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={2}>
          {join ? t.joinBody : t.signInBody}
        </Text>
      </View>
      <View style={styles.cta}>
        <Button
          label={join ? t.join : t.signIn}
          onPress={join ? props.onJoin : props.onSignIn}
          icon={join ? 'trophy-outline' : 'login'}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    minHeight: 60,
    borderTopWidth: border.thin,
  },
  ring: { borderWidth: border.thin, borderRadius: 999, padding: 1.5 },
  text: { flex: 1, minWidth: 0, gap: 1 },
  title: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 19 },
  rank: { fontFamily: font.button, fontSize: 16, letterSpacing: 1 },
  sub: { fontFamily: font.body, fontSize: 12, lineHeight: 16 },
  score: { alignItems: 'flex-end' },
  value: { fontFamily: rpgFont.display, fontSize: 24, lineHeight: 28, fontVariant: ['lining-nums', 'tabular-nums'] },
  unit: { fontFamily: font.body, fontSize: 10, letterSpacing: 0.6, textTransform: 'uppercase' },
  cta: { flexShrink: 0 },
});
