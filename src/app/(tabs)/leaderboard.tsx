import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import type { LeaderboardEntry, LeaderboardMetric, LeaderboardPeriod } from '../../domain/leaderboard';
import type { BlockedPlayer } from '../../domain/leaderboardModeration';
import { useDb } from '../../hooks/useDb';
import { useLeaderboard, type LeaderboardView } from '../../hooks/useLeaderboard';
import { en, formatTimeOfDay } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { unblockPlayer } from '../../services/leaderboardModerationService';
import { EmptyState } from '../../ui/components/EmptyState';
import { FeatureScreenHeader, HeaderActionRow, HeaderChip } from '../../ui/components/FeatureScreenHeader';
import { PeriodPill } from '../../ui/components/PeriodPill';
import { TabScene } from '../../ui/components/TabScene';
import { JoinLeaderboardSheet } from '../../ui/leaderboard/JoinLeaderboardSheet';
import { LeaderboardSheet } from '../../ui/leaderboard/LeaderboardSheet';
import { LeaderboardMeBar } from '../../ui/leaderboard/LeaderboardMeBar';
import { LeaderboardPodium } from '../../ui/leaderboard/LeaderboardPodium';
import { LeaderboardRow } from '../../ui/leaderboard/LeaderboardRow';
import { METRIC_ICONS } from '../../ui/leaderboard/leaderboardFormat';
import { PlayerSheet } from '../../ui/leaderboard/PlayerSheet';
import { withAlpha } from '../../ui/theme/color';
import { font } from '../../ui/theme/fonts';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { border, rpgFont, space } from '../../ui/theme/tokens';

const t = en.leaderboard;

const PERIOD_OPTIONS: readonly { value: LeaderboardPeriod; label: string }[] = [
  { value: 'week', label: t.periods.week },
  { value: 'month', label: t.periods.month },
  { value: 'all', label: t.periods.all },
];

/** One board for everything: Power already blends focus, regularity and screen time. */
const metric: LeaderboardMetric = 'power';

/** World leaderboard: the arena podium, the ranked list, and the player's own standing. */
export default function LeaderboardScreen() {
  const router = useRouter();
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');
  const view = useLeaderboard(period, metric);
  const profile = view.profile;
  const [selected, setSelected] = useState<LeaderboardEntry | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const entries = view.board?.entries ?? [];
  const meId = view.me?.playerId ?? view.membership?.playerId ?? null;
  const open = useCallback((entry: LeaderboardEntry) => setSelected(entry), []);
  const joined = view.membership?.joined ?? false;

  return (
    <TabScene>
      <View style={styles.fill}>
        <FlatList
          data={entries.slice(3)}
          keyExtractor={(entry) => entry.playerId}
          renderItem={({ item }) => (
            <LeaderboardRow entry={item} metric={metric} isMe={item.playerId === meId} onPress={open} />
          )}
          contentContainerStyle={styles.content}
          // Nothing ranked (empty, offline or loading): the page stays still instead of scrolling a void.
          scrollEnabled={entries.length > 0}
          alwaysBounceVertical={false}
          overScrollMode="never"
          ListHeaderComponent={
            <View style={styles.header}>
              <FeatureScreenHeader
                title={t.title}
                trailing={
                  <HeaderActionRow>
                    {/* The period applies to the whole board: it sits in the header, like on Stats. */}
                    <PeriodPill
                      label={t.periodPill[period]}
                      options={PERIOD_OPTIONS}
                      value={period}
                      onChange={setPeriod}
                      accessibilityLabel={t.periodA11y}
                    />
                    {joined && !view.isDemo ? (
                      <HeaderChip
                        icon="account-cog-outline"
                        onPress={() => setJoinOpen(true)}
                        accessibilityLabel={t.sheet.title}
                      />
                    ) : null}
                    <HeaderChip icon="information-outline" onPress={() => setInfoOpen(true)} accessibilityLabel={t.infoA11y} />
                  </HeaderActionRow>
                }
              />
              <StatusLine view={view} metric={metric} />
              <BoardTop view={view} metric={metric} meId={meId} onPress={open} />
            </View>
          }
        />
        <MeBar
          view={view}
          metric={metric}
          avatarUri={profile?.avatarUri ?? null}
          onOpenMe={() => setSelected(view.me)}
          onJoin={() => setJoinOpen(true)}
          onSignIn={() => router.push('/auth/sign-in')}
        />
      </View>

      <PlayerSheet
        entry={selected}
        isMe={selected !== null && selected.playerId === meId}
        canModerate={!view.isDemo}
        onClose={() => setSelected(null)}
      />
      <JoinLeaderboardSheet
        key={joinOpen ? 'open' : 'closed'}
        visible={joinOpen}
        membership={view.membership}
        avatarUri={profile?.avatarUri ?? null}
        pseudo={profile?.displayName ?? ''}
        onClose={() => setJoinOpen(false)}
        onChanged={view.refresh}
      />
      <InfoSheet visible={infoOpen} blocked={view.blocked} onClose={() => setInfoOpen(false)} />
    </TabScene>
  );
}

/** What the board ranks on, and whether it is live, cached or demo. */
function StatusLine({ view, metric }: { view: LeaderboardView; metric: LeaderboardMetric }) {
  const { colors, palette } = useTheme();
  const status = view.isDemo
    ? t.demo
    : view.network === 'offline'
      ? view.fetchedAt !== null
        ? t.offline(formatTimeOfDay(view.fetchedAt))
        : // Never loaded: the empty state below already says so, with the retry button.
          view.board === null
          ? null
          : t.offlineNever
      : null;
  return (
    <View style={styles.status}>
      <MaterialCommunityIcons name={METRIC_ICONS[metric]} size={14} color={palette.secondary} />
      <Text style={[styles.hint, { color: colors.textMuted }]} numberOfLines={1}>
        {t.metricHint[metric]}
      </Text>
      {status ? (
        <Text
          style={[
            styles.badge,
            { color: view.isDemo ? palette.secondary : colors.warning, borderColor: withAlpha(colors.text, 0.18) },
          ]}
          numberOfLines={1}
        >
          {status}
        </Text>
      ) : null}
    </View>
  );
}

/** The podium, or what stands in its place while loading, offline or empty. */
function BoardTop({
  view,
  metric,
  meId,
  onPress,
}: {
  view: LeaderboardView;
  metric: LeaderboardMetric;
  meId: string | null;
  onPress: (entry: LeaderboardEntry) => void;
}) {
  const entries = view.board?.entries ?? [];
  if (entries.length > 0) {
    return (
      <View style={styles.podium}>
        <LeaderboardPodium top={entries.slice(0, 3)} metric={metric} meId={meId} onPress={onPress} />
      </View>
    );
  }
  if (view.board === null && view.network === 'loading') return <Skeleton />;
  if (view.board === null) return <EmptyState message={t.offlineNever} actionLabel={t.retry} onAction={view.refresh} />;
  return <EmptyState message={metric === 'discipline' ? t.emptyDiscipline : t.empty} />;
}

function Skeleton() {
  const { colors } = useTheme();
  const block = { backgroundColor: withAlpha(colors.text, 0.07) };
  return (
    <View style={styles.skeleton} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.skeletonPodium}>
        {[70, 92, 56].map((height, index) => (
          <View key={index} style={[styles.skeletonPlinth, block, { height }]} />
        ))}
      </View>
      {[0, 1, 2, 3].map((index) => (
        <View key={index} style={[styles.skeletonRow, { borderBottomColor: colors.divider }]}>
          <View style={[styles.skeletonDot, block]} />
          <View style={[styles.skeletonLine, block]} />
        </View>
      ))}
    </View>
  );
}

function MeBar({
  view,
  metric,
  avatarUri,
  onOpenMe,
  onJoin,
  onSignIn,
}: {
  view: LeaderboardView;
  metric: LeaderboardMetric;
  avatarUri: string | null;
  onOpenMe: () => void;
  onJoin: () => void;
  onSignIn: () => void;
}) {
  if (view.signedIn === undefined || view.membership === undefined) return null;
  if (!view.isDemo && !view.signedIn) return <LeaderboardMeBar kind="signIn" onSignIn={onSignIn} />;
  if (!view.membership.joined) return <LeaderboardMeBar kind="join" onJoin={onJoin} />;
  if (view.me) {
    return (
      <LeaderboardMeBar kind="ranked" me={view.me} total={view.board?.total ?? 0} metric={metric} onPress={onOpenMe} />
    );
  }
  return <LeaderboardMeBar kind="unranked" avatarUri={avatarUri} onPress={view.isDemo ? undefined : onJoin} />;
}

/** How Power is earned, the arena rules, and the players blocked on this phone. */
function InfoSheet({ visible, blocked, onClose }: { visible: boolean; blocked: BlockedPlayer[]; onClose: () => void }) {
  const { colors, palette } = useTheme();
  const db = useDb();
  return (
    <LeaderboardSheet visible={visible} onClose={onClose}>
      <Text style={[styles.infoTitle, { color: colors.text }]} accessibilityRole="header">
        {t.howTitle}
      </Text>
      {t.how.map((line, index) => (
        <View key={line} style={styles.infoLine}>
          <Text style={[styles.infoNumeral, { color: palette.secondary }]}>{['I', 'II', 'III', 'IV'][index]}</Text>
          <Text style={[styles.infoText, { color: colors.textMuted }]}>{line}</Text>
        </View>
      ))}
      <Text style={[styles.infoSubtitle, { color: colors.text }]} accessibilityRole="header">
        {t.sheet.rulesTitle}
      </Text>
      <Text style={[styles.infoText, { color: colors.textMuted }]}>{t.sheet.rules}</Text>
      <Text style={[styles.infoSubtitle, { color: colors.text }]} accessibilityRole="header">
        {t.moderation.blockedTitle}
      </Text>
      {blocked.length === 0 ? (
        <Text style={[styles.infoText, { color: colors.textFaint }]}>{t.moderation.blockedEmpty}</Text>
      ) : (
        blocked.map((player) => (
          <View key={player.playerId} style={[styles.blockedRow, { borderBottomColor: colors.divider }]}>
            <Text style={[styles.blockedName, { color: colors.text }]} numberOfLines={1}>
              {player.pseudo}
            </Text>
            <Pressable
              onPress={() => void unblockPlayer(db, systemClock, player.playerId)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${t.moderation.unblock} ${player.pseudo}`}
            >
              <Text style={[styles.unblock, { color: palette.secondary }]}>{t.moderation.unblock}</Text>
            </Pressable>
          </View>
        ))
      )}
    </LeaderboardSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.lg },
  header: { gap: space.md, paddingBottom: space.sm },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 22 },
  hint: { flex: 1, fontFamily: font.body, fontSize: 12, lineHeight: 16 },
  badge: {
    fontFamily: font.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderWidth: border.thin,
    borderRadius: 999,
    overflow: 'hidden',
    maxWidth: '55%',
  },
  podium: { marginTop: space.sm, marginBottom: space.xs },
  skeleton: { gap: space.sm, marginTop: space.sm },
  skeletonPodium: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginBottom: space.sm },
  skeletonPlinth: { flex: 1, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    height: 60,
    borderBottomWidth: border.hairline,
  },
  skeletonDot: { width: 40, height: 40, borderRadius: 20, marginLeft: 36 },
  skeletonLine: { flex: 1, height: 12, borderRadius: 6, marginRight: space.xl },
  infoTitle: { fontFamily: rpgFont.display, fontSize: 26, lineHeight: 30 },
  infoLine: { flexDirection: 'row', gap: space.md },
  infoNumeral: { width: 26, fontFamily: font.button, fontSize: 13, lineHeight: 20, textAlign: 'right' },
  infoText: { flex: 1, fontFamily: font.body, fontSize: 14, lineHeight: 20 },
  infoSubtitle: { fontFamily: font.button, fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: space.sm },
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: border.hairline,
  },
  blockedName: { flex: 1, fontFamily: font.bodyMedium, fontSize: 15 },
  unblock: { fontFamily: font.button, fontSize: 13, letterSpacing: 1 },
});
