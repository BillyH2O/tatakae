import type { ImageSource } from 'expo-image';

import { campaignEndDay, type Campaign } from '../../domain/campaigns';
import { daysBetween } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { en, formatDayShort } from '../../i18n/en';
import type { CampaignView } from '../../services/campaignService';
import { skillCardWallpaper, storedImageSource } from '../theme/themeArt';
import { SkillWallpaperCard } from '../why/SkillWallpaperCard';

const t = en.campaigns;

/** The admin's image (bundled art or https), else a wallpaper picked from the campaign id. */
export function campaignImage(campaign: Pick<Campaign, 'id' | 'image'>): ImageSource {
  return storedImageSource(campaign.image || null) ?? skillCardWallpaper(campaign.id);
}

/** Line under the title: where the player stands. */
export function campaignStatusLine(view: CampaignView, today: LocalDate): string {
  const { campaign } = view;
  if (view.phase === 'ended') return t.endedOn(formatDayShort(campaignEndDay(campaign)));
  if (view.phase === 'upcoming') {
    return `${t.startsIn(daysBetween(today, campaign.startDay))} · ${t.lasts(campaign.days)}`;
  }
  if (!view.joinedOn) return `${t.dayOf(view.dayNumber, campaign.days)} · ${t.endsOn(formatDayShort(campaignEndDay(campaign)))}`;
  return t.dayOf(view.dayNumber, campaign.days);
}

/**
 * A campaign as its own art banner: the image behind, the name, where the player stands and a bar
 * (days so far for a joined campaign, the recap's rate once it is over).
 */
export function CampaignBanner({
  view,
  today,
  onPress,
  height = 'regular',
  caption = true,
  meter: showMeter = true,
}: {
  view: CampaignView;
  today: LocalDate;
  onPress?: () => void;
  height?: 'compact' | 'regular' | 'tall';
  /** False inside the Event tab, where the "Event" caption only repeats the filter. */
  caption?: boolean;
  /** False when today's quests are listed right under the banner. */
  meter?: boolean;
}) {
  const { campaign } = view;
  const joined = view.joinedOn !== null;
  const ended = view.phase === 'ended';
  const ratio = ended
    ? (view.summary?.rate ?? 0)
    : view.phase === 'running'
      ? view.dayNumber / campaign.days
      : 0;
  const meter = !showMeter
    ? null
    : ended
      ? view.summary
        ? t.pct(view.summary.rate)
        : null
      : joined && view.today
        ? t.todayCount(view.today.done, view.today.total)
        : null;
  return (
    <SkillWallpaperCard
      title={campaign.title}
      domain={t.caption}
      caption={caption}
      color={campaign.color}
      image={campaignImage(campaign)}
      done={view.today?.done ?? 0}
      total={view.today?.total ?? campaign.quests.length}
      ratio={ratio}
      subtitle={campaignStatusLine(view, today)}
      meter={meter}
      progress={joined}
      height={height}
      glowLit={joined && !ended && view.today !== null && view.today.complete}
      chevron={onPress !== undefined}
      onPress={onPress}
      accessibilityLabel={t.openA11y(campaign.title)}
    />
  );
}
