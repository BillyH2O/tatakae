import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { type EventQuest, parseEventQuests } from '../../domain/questBoard';
import { useAccount } from '../../hooks/useAccount';
import { en, formatDayShort, formatTimeOfDay } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { eventQuestAdminApi } from '../../services/questBoard/eventQuestApi';
import { EVENT_QUEST_LIMITS } from '../../services/questBoardService';
import { toLocalDate } from '../../domain/time/localDate';
import { adminRequestErrorText } from '../../ui/admin/eventQuestAdminText';
import { AdminOnly } from '../../ui/admin/AdminOnly';
import { Button } from '../../ui/components/Button';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { Panel } from '../../ui/components/Panel';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { panelAlpha, space, type } from '../../ui/theme/tokens';

const t = en.eventQuestAdmin;

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; quests: EventQuest[] };

const instant = (ms: number) => `${formatDayShort(toLocalDate(ms))} ${formatTimeOfDay(ms)}`;

/** Admin only: every limited-time quest, grouped by running / upcoming / ended. */
export default function EventQuestAdminScreenRoute() {
  return (
    <AdminOnly>
      <EventQuestAdminScreen />
    </AdminOnly>
  );
}

function EventQuestAdminScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { account } = useAccount();
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  const reload = useCallback(() => {
    setLoad({ state: 'loading' });
    eventQuestAdminApi.list().then(
      (payload) => setLoad({ state: 'ready', quests: parseEventQuests(payload, EVENT_QUEST_LIMITS) }),
      (error: unknown) => setLoad({ state: 'error', message: adminRequestErrorText(error) }),
    );
  }, []);

  // Reloaded each time the screen comes back from the form.
  useFocusEffect(
    useCallback(() => {
      if (account) reload();
    }, [account, reload]),
  );

  const now = systemClock.now();
  const groups =
    load.state === 'ready'
      ? [
          { title: t.running, quests: load.quests.filter((q) => q.startsAt <= now && now < q.endsAt) },
          { title: t.upcoming, quests: load.quests.filter((q) => now < q.startsAt) },
          { title: t.ended, quests: load.quests.filter((q) => q.endsAt <= now).reverse() },
        ].filter((group) => group.quests.length > 0)
      : [];

  const open = (id?: string) =>
    router.push((id ? { pathname: '/admin/event-quest', params: { id } } : '/admin/event-quest') as Href);

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <FeatureScreenHeader title={t.title} subtitle={t.subtitle} showBack />

      {account === null ? (
        <Panel alpha={panelAlpha.solid} style={styles.panel}>
          <Text style={[styles.body, { color: colors.textMuted }]}>{t.signInFirst}</Text>
          <Button label={en.cloud.title} variant="ghost" onPress={() => router.push('/settings/account')} />
        </Panel>
      ) : (
        <>
          <Button label={t.add} icon="plus" onPress={() => open()} />
          {load.state === 'loading' ? <Text style={[styles.body, { color: colors.textFaint }]}>…</Text> : null}
          {load.state === 'error' ? (
            <Panel alpha={panelAlpha.solid} style={styles.panel}>
              <Text style={[styles.body, { color: colors.textMuted }]}>{load.message}</Text>
              <Button label={t.retry} variant="ghost" onPress={reload} />
            </Panel>
          ) : null}
          {load.state === 'ready' && load.quests.length === 0 ? (
            <Text style={[styles.body, { color: colors.textMuted }]}>{t.empty}</Text>
          ) : null}
          {groups.map((group) => (
            <View key={group.title} style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.secondary }]} accessibilityRole="header">
                {group.title}
              </Text>
              <Panel alpha={panelAlpha.solid} style={styles.list}>
                {group.quests.map((quest, index) => (
                  <Pressable
                    key={quest.id}
                    onPress={() => open(quest.id)}
                    style={({ pressed }) => [
                      styles.row,
                      index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.edit}: ${quest.title}`}
                  >
                    <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                      {quest.title}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
                      {t.summary(quest.target, en.questBoard.metrics[quest.metric], quest.xp)}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textFaint }]} numberOfLines={1}>
                      {t.window(instant(quest.startsAt), instant(quest.endsAt))}
                    </Text>
                  </Pressable>
                ))}
              </Panel>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.md },
  panel: { gap: space.md },
  body: { ...type.body },
  group: { gap: space.sm },
  groupTitle: { ...type.h2 },
  list: { paddingVertical: 0, paddingHorizontal: 0 },
  row: { paddingHorizontal: space.md, paddingVertical: space.md, gap: 2 },
  rowTitle: { ...type.h2, fontSize: 15 },
  meta: { ...type.caption },
  pressed: { opacity: 0.7 },
});
