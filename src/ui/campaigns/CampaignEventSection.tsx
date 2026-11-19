import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useCampaignBoard } from '../../hooks/useCampaigns';
import { useDb } from '../../hooks/useDb';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { refreshCampaigns, type CampaignView } from '../../services/campaignService';
import { systemClock } from '../../services/clock';
import { EmptyState } from '../components/EmptyState';
import { useTheme } from '../theme/ThemeProvider';
import { questUi, rpgFont, space } from '../theme/tokens';
import { CampaignBanner } from './CampaignBanner';
import { CampaignQuestRows } from './CampaignQuestRows';

const t = en.campaigns;

/**
 * Quests > Event: the campaigns the player joined (banner, then today's quests to tick), the ones
 * to join, then the recaps of those that are over, folded behind one row.
 */
export function CampaignEventSection({ inset = 0 }: { inset?: number }) {
  const db = useDb();
  const router = useRouter();
  const today = useToday();
  const { colors } = useTheme();
  const board = useCampaignBoard().data;
  const [recapsOpen, setRecapsOpen] = useState(false);

  // At most every `refreshMin`: the runtime also refreshes on launch.
  useEffect(() => {
    refreshCampaigns(db, systemClock).catch((error: unknown) => console.warn('Campaign refresh failed', error));
  }, [db]);

  if (!board) return null;

  const open = (view: CampaignView) =>
    router.push({ pathname: '/campaign/[id]', params: { id: view.campaign.id } } as Href);

  const section = (title: string, children: ReactNode) => (
    <View style={styles.section}>
      <Text style={[styles.title, { color: colors.secondary, marginHorizontal: inset }]} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );

  const banner = (view: CampaignView, showMeter = true) => (
    <CampaignBanner
      key={view.campaign.id}
      view={view}
      today={today}
      height="compact"
      caption={false}
      meter={showMeter}
      onPress={() => open(view)}
    />
  );

  if (board.joined.length === 0 && board.open.length === 0 && board.finished.length === 0) {
    return <EmptyState message={t.empty} />;
  }

  return (
    <View style={styles.sections}>
      {board.joined.length > 0
        ? section(
            t.sectionJoined,
            board.joined.map((view) => (
              <View key={view.campaign.id} style={styles.campaign}>
                {banner(view, view.today === null)}
                {view.today ? (
                  <CampaignQuestRows campaignId={view.campaign.id} color={view.campaign.color} day={view.today} />
                ) : (
                  <Text style={[styles.note, { color: colors.textFaint, marginHorizontal: inset }]}>{t.upcomingHint}</Text>
                )}
              </View>
            )),
          )
        : null}
      {board.open.length > 0 ? section(t.sectionOpen, board.open.map((view) => banner(view))) : null}
      {board.finished.length > 0 ? (
        <View style={styles.section}>
          <Pressable
            onPress={() => setRecapsOpen((value) => !value)}
            style={({ pressed }) => [styles.toggle, { marginHorizontal: inset }, pressed && styles.pressed]}
            accessibilityRole="button"
            aria-expanded={recapsOpen}
          >
            <Text style={[styles.title, { color: colors.textMuted }]}>{t.recapsToggle(board.finished.length)}</Text>
            <MaterialCommunityIcons name={recapsOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
          </Pressable>
          {recapsOpen ? board.finished.map((view) => banner(view)) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.lg },
  section: { gap: space.md },
  campaign: { gap: space.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pressed: { opacity: 0.6 },
  title: {
    fontSize: questUi.font.section,
    lineHeight: questUi.font.section + 5,
    fontWeight: '600',
    fontFamily: rpgFont.hudMedium,
  },
  note: { fontSize: questUi.font.rowMeta, fontFamily: rpgFont.hud },
});
