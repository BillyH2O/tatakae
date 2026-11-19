import { useState } from 'react';

import { questUnitProgress } from '../../domain/quests';
import { stepTracking, trackingUnits, type Tracking } from '../../domain/tracking';
import type { ImageSource } from 'expo-image';

import { en } from '../../i18n/en';
import { finishedShade, type BannerStyle } from '../why/bannerStyle';
import { SkillWallpaperCard } from '../why/SkillWallpaperCard';
import { QuestCard, type QuestCardColorMode, type QuestGlowEffect, type QuestIconTone } from './QuestCard';

export type { QuestCardColorMode };

interface Props {
  title: string;
  color: string;
  icon: string;
  tracking: Tracking;
  progress: number;
  complete: boolean;
  category: string;
  colorMode?: QuestCardColorMode;
  glowEffect?: QuestGlowEffect;
  glowEffectDone?: QuestGlowEffect;
  iconTone?: QuestIconTone;
  glowTint?: boolean;
  onOpen: () => void;
  onLongPress?: () => void;
  onToggle?: () => void;
  /** Card view: the quest as a wallpaper banner in this style. */
  banner?: { look: BannerStyle; image: ImageSource };
  /** Counter as a percentage instead of the tracking units. */
  percent?: boolean;
  /** Habit to quit (addiction): badge on the icon, "held today" wording. */
  quit?: boolean;
}

/** List adapter: flips the card as soon as the quest is toggled, then lets stored state win. */
export function QuestJournalRow({
  title,
  color,
  icon,
  tracking,
  progress,
  complete,
  category,
  colorMode = 'parts',
  glowEffect = 'orbit',
  glowEffectDone,
  iconTone,
  glowTint = false,
  onOpen,
  onLongPress,
  onToggle,
  banner,
  percent = false,
  quit = false,
}: Props) {
  const stepFrom = complete ? tracking.target : progress;
  const [optimistic, setOptimistic] = useState<{ from: number; done: number; total: number } | null>(null);
  const storedUnits = trackingUnits(tracking, progress, complete);
  const units = optimistic && optimistic.from === stepFrom ? optimistic : storedUnits;
  const shown = questUnitProgress(units.done, units.total);

  const toggle = () => {
    if (!onToggle) return;
    const next = stepTracking(tracking.method, stepFrom, tracking.target, tracking.items);
    const logged = trackingUnits(tracking, next.progress, next.done);
    setOptimistic({ from: stepFrom, done: logged.done, total: logged.total });
    Promise.resolve(onToggle()).catch(() => setOptimistic(null));
  };

  const meter = quit
    ? shown.complete
      ? en.quests.polarity.heldToday
      : en.quests.polarity.quit
    : percent
    ? `${shown.total > 0 ? Math.round((shown.done / shown.total) * 100) : 0}%`
    : en.quests.tracking.meter(tracking.method, shown.done, shown.total, tracking.unit);
  const openLabel = en.quests.cardA11y(title, shown.done, shown.total, category);
  const toggleLabel = en.quests.completeA11y(title, shown.complete);

  if (banner) {
    const { look } = banner;
    return (
      <SkillWallpaperCard
        title={title}
        domain={category}
        color={color}
        image={banner.image}
        done={shown.done}
        total={shown.total}
        ratio={shown.total > 0 ? shown.done / shown.total : 0}
        band={look.band}
        tone={look.tone}
        shade={finishedShade(look, shown.complete)}
        textPlace={look.textPlace}
        height={look.height}
        frame={look.frame}
        glowEffect={look.glowEffect}
        glowLit={shown.complete}
        icon={icon}
        iconStyle={look.iconStyle}
        iconSize={look.iconSize}
        iconBg={look.iconBg}
        caption={look.caption}
        // Yes / no quests: the check says it all, no Done / Not done label.
        meter={
          !look.meter || tracking.method === 'yes_no'
            ? null
            : meter
        }
        progress={look.progress}
        edgeProgress={look.edge}
        chevron={look.chevron}
        check={onToggle ? { checked: shown.complete, label: toggleLabel, onToggle: toggle } : undefined}
        onPress={onOpen}
        onLongPress={onLongPress}
        accessibilityLabel={openLabel}
      />
    );
  }

  return (
    <QuestCard
      title={title}
      color={color}
      icon={icon}
      done={shown.done}
      total={shown.total}
      colorMode={colorMode}
      glowEffect={glowEffect}
      glowEffectDone={glowEffectDone}
      iconTone={iconTone}
      glowTint={glowTint}
      chrome="glow"
      meter={meter}
      onPress={onOpen}
      onLongPress={onLongPress}
      onToggle={onToggle ? toggle : undefined}
      openLabel={openLabel}
      toggleLabel={toggleLabel}
      quit={quit}
    />
  );
}
