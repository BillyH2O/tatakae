import { StyleSheet, Text, View } from 'react-native';

import type { LocalDate } from '../../domain/types';
import { en } from '../../i18n/en';
import type { CampaignView } from '../../services/campaignService';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space } from '../theme/tokens';
import { campaignStatusLine } from './CampaignBanner';

/** The copy over the campaign art: caption, the big day count, and the bar through the days. */
export function CampaignHeroStatus({
  view,
  today,
  statusLine = true,
}: {
  view: CampaignView;
  today: LocalDate;
  /** The "Day 21 / 66" line under the count; off where the count alone says it (onboarding). */
  statusLine?: boolean;
}) {
  const { colors } = useTheme();
  const { campaign } = view;
  const ratio = view.phase === 'ended' ? 1 : view.phase === 'running' ? view.dayNumber / campaign.days : 0;
  const big =
    view.phase === 'running'
      ? `${view.dayNumber}`
      : view.phase === 'ended'
        ? `${campaign.days}`
        : en.campaigns.lasts(campaign.days);
  return (
    <View style={styles.copy} accessible accessibilityLabel={`${campaign.title}, ${campaignStatusLine(view, today)}`}>
      <Text style={[styles.caption, { color: campaign.color }]}>{en.campaigns.caption.toUpperCase()}</Text>
      <View style={styles.countRow}>
        <Text style={[styles.big, { color: colors.text }]}>{big}</Text>
        {view.phase !== 'upcoming' ? (
          <Text style={[styles.of, { color: colors.textMuted }]}>{`/ ${campaign.days}`}</Text>
        ) : null}
      </View>
      {statusLine ? (
        <Text style={[styles.line, { color: colors.text }]} numberOfLines={1}>
          {campaignStatusLine(view, today)}
        </Text>
      ) : null}
      <View style={[styles.track, !statusLine && styles.trackAlone, { backgroundColor: withAlpha(colors.text, 0.16) }]}>
        <View style={[styles.fill, { width: `${Math.round(ratio * 100)}%`, backgroundColor: campaign.color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { padding: space.lg, gap: 2 },
  caption: { fontFamily: rpgFont.hudMedium, fontSize: 11, letterSpacing: 1.6 },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  big: { fontFamily: rpgFont.display, fontSize: 44, lineHeight: 48, fontVariant: ['tabular-nums'] },
  of: { fontFamily: rpgFont.hudMedium, fontSize: 16, fontVariant: ['tabular-nums'] },
  line: { fontFamily: rpgFont.hud, fontSize: 13, lineHeight: 17, marginBottom: space.sm },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  trackAlone: { marginTop: space.xs },
  fill: { height: '100%', borderRadius: 2 },
});
