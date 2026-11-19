import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  MODERATION_ACTIONS,
  type ModerationAction,
  parseReportedPlayers,
  type ReportedPlayer,
} from '../../domain/leaderboardModeration';
import { toLocalDate } from '../../domain/time/localDate';
import { useAccount } from '../../hooks/useAccount';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en, formatDayShort, formatTimeOfDay } from '../../i18n/en';
import { leaderboardModerationAdminApi } from '../../services/leaderboard/leaderboardApi';
import { AdminOnly } from '../../ui/admin/AdminOnly';
import { adminRequestErrorText } from '../../ui/admin/eventQuestAdminText';
import { ConfirmDialog } from '../../ui/blocker/ConfirmDialog';
import { Button } from '../../ui/components/Button';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { Panel } from '../../ui/components/Panel';
import { LeaderboardAvatar } from '../../ui/leaderboard/LeaderboardAvatar';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { panelAlpha, space, type } from '../../ui/theme/tokens';

const t = en.leaderboardAdmin;
const reasons = en.leaderboard.moderation.reasons;

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; players: ReportedPlayer[] };

const instant = (ms: number) => `${formatDayShort(toLocalDate(ms))} ${formatTimeOfDay(ms)}`;

/** Admin only: players with open reports, the most reported first, and the decision on each. */
export default function LeaderboardReportsRoute() {
  return (
    <AdminOnly>
      <LeaderboardReportsScreen />
    </AdminOnly>
  );
}

function LeaderboardReportsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { account } = useAccount();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [notice, setNotice] = useState<string | null>(null);
  const [banning, setBanning] = useState<ReportedPlayer | null>(null);
  const [busy, run] = useSingleFlight();

  const reload = useCallback(() => {
    setLoad({ state: 'loading' });
    leaderboardModerationAdminApi.list().then(
      (payload) => setLoad({ state: 'ready', players: parseReportedPlayers(payload) }),
      (error: unknown) => setLoad({ state: 'error', message: adminRequestErrorText(error) }),
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (account) reload();
    }, [account, reload]),
  );

  const decide = (player: ReportedPlayer, action: ModerationAction) =>
    run(async () => {
      setNotice(null);
      try {
        await leaderboardModerationAdminApi.moderate(player.playerId, action);
        setNotice(t.actionDone);
        setLoad((current) =>
          current.state === 'ready'
            ? { state: 'ready', players: current.players.filter((other) => other.playerId !== player.playerId) }
            : current,
        );
      } catch (error) {
        setNotice(adminRequestErrorText(error));
      } finally {
        setBanning(null);
      }
    });

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <FeatureScreenHeader title={t.title} subtitle={t.subtitle} showBack />

      {account === null ? (
        <Panel alpha={panelAlpha.solid} style={styles.panel}>
          <Text style={[styles.body, { color: colors.textMuted }]}>{en.eventQuestAdmin.signInFirst}</Text>
          <Button label={en.cloud.title} variant="ghost" onPress={() => router.push('/settings/account')} />
        </Panel>
      ) : null}

      {notice ? (
        <Text style={[styles.body, { color: colors.textMuted }]} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}
      {load.state === 'loading' ? <Text style={[styles.body, { color: colors.textFaint }]}>…</Text> : null}
      {load.state === 'error' ? (
        <Panel alpha={panelAlpha.solid} style={styles.panel}>
          <Text style={[styles.body, { color: colors.textMuted }]}>{load.message}</Text>
          <Button label={t.retry} variant="ghost" onPress={reload} />
        </Panel>
      ) : null}
      {load.state === 'ready' && load.players.length === 0 ? (
        <Text style={[styles.body, { color: colors.textMuted }]}>{t.empty}</Text>
      ) : null}

      {load.state === 'ready'
        ? load.players.map((player) => {
            const states: string[] = [];
            if (player.nameHidden) states.push(t.states.nameHidden);
            if (player.photoHidden) states.push(t.states.photoHidden);
            if (player.banned) states.push(t.states.banned);
            return (
              <Panel key={player.playerId} alpha={panelAlpha.solid} style={styles.panel}>
                <View style={styles.head}>
                  <LeaderboardAvatar url={player.avatarDataUri} size={56} />
                  <View style={styles.identity}>
                    <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                      {player.pseudo}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {[t.reportCount(player.reports.length), ...states].join(' · ')}
                    </Text>
                  </View>
                </View>
                {player.reports.map((report, index) => (
                  <View key={index} style={[styles.report, { borderTopColor: colors.divider }]}>
                    <Text style={[styles.reason, { color: colors.text }]}>
                      {`${reasons[report.reason]} · ${instant(report.createdAt)}`}
                    </Text>
                    {report.note ? <Text style={[styles.meta, { color: colors.textMuted }]}>{report.note}</Text> : null}
                  </View>
                ))}
                <View style={styles.actions}>
                  {MODERATION_ACTIONS.map((action) => (
                    <View key={action} style={styles.action}>
                      <Button
                        label={t.actions[action]}
                        variant={action === 'ban' ? 'danger' : action === 'dismiss' ? 'ghost' : 'primary'}
                        disabled={busy}
                        onPress={() => (action === 'ban' ? setBanning(player) : void decide(player, action))}
                      />
                    </View>
                  ))}
                </View>
              </Panel>
            );
          })
        : null}

      <ConfirmDialog
        visible={banning !== null}
        icon="account-cancel-outline"
        title={t.banTitle}
        body={banning ? `${banning.pseudo} · ${t.banBody}` : t.banBody}
        keepLabel={t.banKeep}
        confirmLabel={t.actions.ban}
        busy={busy}
        onKeep={() => setBanning(null)}
        onConfirm={() => {
          if (banning) void decide(banning, 'ban');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.md },
  panel: { gap: space.md },
  body: { ...type.body },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  identity: { flex: 1, minWidth: 0, gap: 2 },
  name: { ...type.h2 },
  meta: { ...type.caption },
  report: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, gap: 2 },
  reason: { ...type.body, fontSize: 14 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  action: { flexGrow: 1, flexBasis: '45%' },
});
