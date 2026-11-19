import { useCallback, useEffect, useState } from 'react';

import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { appStateRepo } from '../../db/repositories/keyValue';
import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';
import type { QuestGlowEffect } from '../components/QuestCardGlow';
import type {
  BannerIconBg,
  BannerIconSize,
  BannerIconStyle,
  SkillCardBand,
  SkillCardFrame,
  SkillCardHeight,
  SkillCardShade,
  SkillCardTextPlace,
  SkillCardTone,
} from '../theme/tokens';

/** Look of a wallpaper banner list, picked from the header style button. */
export interface BannerStyle {
  band: SkillCardBand;
  tone: SkillCardTone;
  shade: SkillCardShade;
  textPlace: SkillCardTextPlace;
  height: SkillCardHeight;
  frame: SkillCardFrame;
  glowEffect: QuestGlowEffect;
  iconStyle: BannerIconStyle;
  iconSize: BannerIconSize;
  iconBg: BannerIconBg;
  caption: boolean;
  subtitle: boolean;
  meter: boolean;
  progress: boolean;
  edge: boolean;
  chevron: boolean;
  /** Basic list or wallpaper cards (competence and quests). */
  view: 'list' | 'cards';
  /** Counter as a percentage or as steps. */
  counter: 'percent' | 'steps';
}

export type BannerPart = 'caption' | 'subtitle' | 'meter' | 'progress' | 'edge' | 'chevron';

/** Training menu: theme band shaded from the left, copy in the middle, diamond, filigree with twin lights. */
export const TRAINING_BANNER_STYLE: BannerStyle = {
  band: 'fade',
  tone: 'theme',
  shade: 'left',
  textPlace: 'middle',
  height: 'compact',
  frame: 'glowFiligree',
  glowEffect: 'twin',
  iconStyle: 'diamond',
  iconSize: 'medium',
  iconBg: 'solid',
  caption: false,
  subtitle: true,
  meter: false,
  progress: false,
  edge: false,
  chevron: true,
  view: 'cards',
  counter: 'steps',
};

/** Competence cards: angled tab with the progress edge, round icon, twin lights. */
export const COMPETENCE_BANNER_STYLE: BannerStyle = {
  band: 'tab',
  tone: 'tint',
  shade: 'bottom',
  textPlace: 'bottom',
  height: 'regular',
  frame: 'glow',
  glowEffect: 'twin2',
  iconStyle: 'round',
  iconSize: 'medium',
  iconBg: 'solid',
  caption: true,
  subtitle: false,
  meter: true,
  progress: false,
  edge: true,
  chevron: false,
  view: 'cards',
  counter: 'percent',
};

/** Quest cards: the competence look with the quest tile and check. */
export const QUEST_BANNER_STYLE: BannerStyle = {
  ...COMPETENCE_BANNER_STYLE,
  iconStyle: 'tile',
  view: 'list',
  counter: 'steps',
};

/** A finished competence or quest: the art dims evenly, whatever shade was picked. */
export const finishedShade = (style: BannerStyle, finished: boolean) => (finished ? 'full' : style.shade);

type BannerStyleKey =
  | typeof APP_STATE_KEYS.trainingBannerStyle
  | typeof APP_STATE_KEYS.competenceBannerStyle
  | typeof APP_STATE_KEYS.questBannerStyle;

/** Stored banner style over its defaults; unknown or missing fields fall back to the defaults. */
export function useBannerStyle(key: BannerStyleKey, defaults: BannerStyle) {
  const db = useDb();
  const [style, setStyleState] = useState<BannerStyle>(defaults);

  useEffect(() => {
    let cancelled = false;
    void appStateRepo.get<Partial<BannerStyle> | null>(db, key).then((stored) => {
      if (!cancelled && stored && typeof stored === 'object') setStyleState({ ...defaults, ...stored });
    });
    return () => {
      cancelled = true;
    };
  }, [db, key, defaults]);

  const setStyle = useCallback(
    (next: BannerStyle) => {
      setStyleState(next);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, key, next, systemClock.now());
      });
    },
    [db, key],
  );

  return [style, setStyle] as const;
}
