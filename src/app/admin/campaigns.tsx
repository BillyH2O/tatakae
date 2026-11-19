import { Image } from 'expo-image';
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { type Campaign, campaignEndDay, campaignPhase, parseCampaigns } from '../../domain/campaigns';
import { toLocalDate } from '../../domain/time/localDate';
import { useAccount } from '../../hooks/useAccount';
import { en, formatDayShort } from '../../i18n/en';
import { CAMPAIGN_LIMITS } from '../../services/campaignService';
import { systemClock } from '../../services/clock';
import { campaignAdminApi } from '../../services/questBoard/eventQuestApi';
import { AdminOnly } from '../../ui/admin/AdminOnly';
import { campaignRequestErrorText } from '../../ui/admin/campaignAdminText';
import { campaignImage } from '../../ui/campaigns/CampaignBanner';
import { Button } from '../../ui/components/Button';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { Panel } from '../../ui/components/Panel';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { panelAlpha, radius, space, type } from '../../ui/theme/tokens';

const t = en.campaignAdmin;

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; campaigns: Campaign[] };

/** Admin only: every campaign, grouped by running / upcoming / ended. */
export default function CampaignAdminScreenRoute() {
  return (
    <AdminOnly>
      <CampaignAdminScreen />
    </AdminOnly>
  );
}

function CampaignAdminScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { account } = useAccount();
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  const reload = useCallback(() => {
    setLoad({ state: 'loading' });
    campaignAdminApi.list().then(
      (payload) => setLoad({ state: 'ready', campaigns: parseCampaigns(payload, CAMPAIGN_LIMITS) }),
      (error: unknown) => setLoad({ state: 'error', message: campaignRequestErrorText(error) }),
    );
  }, []);

  // Reloaded each time the screen comes back from the form.
  useFocusEffect(
    useCallback(() => {
      if (account) reload();
    }, [account, reload]),
  );

  const today = toLocalDate(systemClock.now());
  const groups =
    load.state === 'ready'
      ? [
          { title: t.running, campaigns: load.campaigns.filter((c) => campaignPhase(c, today) === 'running') },
          { title: t.upcoming, campaigns: load.campaigns.filter((c) => campaignPhase(c, today) === 'upcoming') },
          { title: t.ended, campaigns: load.campaigns.filter((c) => campaignPhase(c, today) === 'ended').reverse() },
        ].filter((group) => group.campaigns.length > 0)
      : [];

  const open = (id?: string) =>
    router.push((id ? { pathname: '/admin/campaign', params: { id } } : '/admin/campaign') as Href);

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
          {load.state === 'ready' && load.campaigns.length === 0 ? (
            <Text style={[styles.body, { color: colors.textMuted }]}>{t.empty}</Text>
          ) : null}
          {groups.map((group) => (
            <View key={group.title} style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.secondary }]} accessibilityRole="header">
                {group.title}
              </Text>
              <Panel alpha={panelAlpha.solid} style={styles.list}>
                {group.campaigns.map((campaign, index) => (
                  <Pressable
                    key={campaign.id}
                    onPress={() => open(campaign.id)}
                    style={({ pressed }) => [
                      styles.row,
                      index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.edit}: ${campaign.title}`}
                  >
                    <Image source={campaignImage(campaign)} style={styles.thumb} contentFit="cover" />
                    <View style={styles.rowCopy}>
                      <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                        {campaign.title}
                      </Text>
                      <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
                        {t.summary(campaign.days, campaign.quests.length, campaign.dayXp)}
                      </Text>
                      <Text style={[styles.meta, { color: colors.textFaint }]} numberOfLines={1}>
                        {`${formatDayShort(campaign.startDay)} → ${formatDayShort(campaignEndDay(campaign))}`}
                      </Text>
                    </View>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.md },
  thumb: { width: 56, height: 40, borderRadius: radius.sm },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { ...type.h2, fontSize: 15 },
  meta: { ...type.caption },
  pressed: { opacity: 0.7 },
});
