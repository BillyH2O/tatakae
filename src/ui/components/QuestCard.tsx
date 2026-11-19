import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { questUnitProgress } from '../../domain/quests';
import { mixHex } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import {
  questCard,
  questCardCheckUsesQuestColor,
  questCardFlatShell,
  questCardTone,
  questPhase,
  type QuestCardColorMode,
} from '../theme/tokens';
import { QuestCardGlow, type QuestGlowEffect } from './QuestCardGlow';
import { QuestIconGlyph, type QuestIconEffect, type QuestIconTone } from './QuestIconGlyph';
import { QuestCardFlat, QuestCardOrnate } from './QuestCardOrnate';
import { QuestCheck, QuestIcon, QuestProgress } from './QuestJournalParts';

export type { QuestCardColorMode, QuestGlowEffect, QuestIconEffect, QuestIconTone };

const WHITE_GLYPH = '#FFFFFF';

export interface QuestCardProps {
  title: string;
  /** Hex color already chosen for this quest. */
  color: string;
  icon: string;
  done: number;
  total: number;
  onPress?: () => void;
  onLongPress?: () => void;
  onToggle?: () => void;
  openLabel: string;
  toggleLabel: string;
  meter?: string;
  /**
   * `full` — quest color on shell, icon glow, bar, and check.
   * `parts` — theme shell; quest color on icon, bar, and check.
   * `icon` — theme shell, bar, and check; quest color on the icon only.
   * `neutral` — theme only (no quest category color).
   */
  colorMode?: QuestCardColorMode;
  /** `glow` chrome only: which light animation runs. */
  glowEffect?: QuestGlowEffect;
  /** `glow` chrome only: animation once the quest is done (defaults to `glowEffect`). */
  glowEffectDone?: QuestGlowEffect;
  /** `glow` chrome only: more of the quest color in the card background. */
  glowTint?: boolean;
  /** `glow` chrome only: motion of the glyph itself. */
  iconEffect?: QuestIconEffect;
  /** `glow` chrome only: glyph in the quest color, or white with the animation bringing the color. */
  iconTone?: QuestIconTone;
  /**
   * `ornate` — legacy full neon frame; ignores `colorMode` on the outer border.
   * `glow` — breathing corner light while open, light spread over the card once finished.
   */
  chrome?: 'accent' | 'ornate' | 'glow';
  /** Custom glyph in the icon tile (journal mood faces). `icon` is ignored when set. */
  renderGlyph?: (color: string, size: number) => ReactNode;
  /**
   * Entry layout (journal days): replaces the counter and progress bar with this content,
   * keeps a plain shell without the accent wash, and tints the icon tile with `color`.
   */
  description?: ReactNode;
  /** `glow` chrome only: frosted-glass surface over a blur of what sits behind. */
  frost?: boolean;
  /** Habit to quit (addiction): marks the icon with a "forbidden" badge. */
  quit?: boolean;
}

/** Compact quest card for the journal list. */
export function QuestCard({
  title,
  color,
  icon,
  done,
  total,
  onPress,
  onLongPress,
  onToggle,
  openLabel,
  toggleLabel,
  meter,
  colorMode = 'parts',
  glowEffect = 'orbit',
  glowEffectDone,
  glowTint = false,
  iconEffect = 'none',
  iconTone = 'habit',
  chrome = 'accent',
  renderGlyph,
  description,
  frost,
  quit = false,
}: QuestCardProps) {
  const { colors: theme } = useTheme();
  const progress = questUnitProgress(done, total);
  const phase = questPhase(progress.done, progress.total);
  const ornate = questCardTone(color, phase, theme);
  const shell = questCardFlatShell(color, phase, description ? 'neutral' : colorMode, theme);
  const checkColor = questCardCheckUsesQuestColor(colorMode) ? color : theme.action;
  const titleColor = chrome === 'ornate' ? ornate.title : theme.text;
  const useFlatParts = chrome !== 'ornate';
  const glow = chrome === 'glow';
  const whiteIcon = glow && iconTone === 'white';
  // The light that colors a white glyph is the quest color (theme accent when quest colors are off).
  const glyphLight = colorMode === 'neutral' ? theme.action : color;
  const glowGlyph =
    glow && (iconEffect !== 'none' || whiteIcon)
      ? (glyph: string, size: number) => (
          <QuestIconGlyph
            icon={icon}
            base={whiteIcon ? WHITE_GLYPH : glyph}
            light={whiteIcon ? glyphLight : mixHex(glyph, WHITE_GLYPH, 0.55)}
            effect={iconEffect}
            size={size}
          />
        )
      : undefined;

  const body = (
    <View style={styles.body}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={!onPress && !onLongPress}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={openLabel}
      >
        <QuestIcon
          icon={icon}
          color={color}
          // Glow cards keep the open-quest tile until the quest is done.
          phase={glow && phase !== 'done' ? 'idle' : phase}
          flat={useFlatParts}
          colorMode={colorMode}
          glowWhenIdle={glow && !whiteIcon}
          renderGlyph={renderGlyph ?? glowGlyph}
          tileFill={description && !glow ? mixHex(theme.nightRaised, color, 0.2) : undefined}
          quit={quit}
        />
        <View style={styles.copy}>
          <Text style={[styles.title, { color: titleColor }]} numberOfLines={1}>
            {title}
          </Text>
          {description ?? (
            <>
              <Text style={[styles.counter, { color: chrome === 'ornate' ? ornate.counter : shell.counter }]}>
                {meter ?? `${progress.done}/${progress.total}`}
              </Text>
              <QuestProgress ratio={progress.ratio} color={color} flat={useFlatParts} colorMode={colorMode} />
            </>
          )}
        </View>
      </Pressable>
      {onToggle ? (
        <QuestCheck color={checkColor} phase={phase} label={toggleLabel} onPress={onToggle} />
      ) : null}
    </View>
  );

  return (
    <View style={[styles.wrap, chrome === 'glow' && styles.glowWrap]}>
      {chrome === 'ornate' ? (
        <QuestCardOrnate tone={ornate}>{body}</QuestCardOrnate>
      ) : chrome === 'glow' ? (
        <QuestCardGlow color={checkColor} paint={theme} done={phase === 'done'} effect={phase === 'done' ? (glowEffectDone ?? glowEffect) : glowEffect} tinted={glowTint} frost={frost}>
          {body}
        </QuestCardGlow>
      ) : (
        <QuestCardFlat paint={theme} surface={shell.surface} surfaceWash={shell.surfaceWash}>
          {body}
        </QuestCardFlat>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: questCard.shared.glowPad,
    paddingVertical: questCard.shared.glowPad,
    overflow: 'hidden',
  },
  /** Lets the finished-quest halo fade out naturally instead of being cut at the padding. */
  glowWrap: { overflow: 'visible' },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: questCard.shared.gap,
    paddingLeft: questCard.shared.padLeft,
    paddingRight: questCard.shared.padRight,
    paddingVertical: questCard.shared.padY,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: questCard.shared.gap,
    minWidth: 0,
  },
  pressed: { opacity: questCard.shared.pressOpacity },
  copy: {
    flex: 1,
    minWidth: 0,
    paddingRight: questCard.shared.rewardGutter,
  },
  title: {
    fontFamily: questCard.shared.titleFamily,
    fontSize: questCard.shared.titleSize,
    lineHeight: questCard.shared.titleLine,
    fontWeight: questCard.shared.titleWeight,
    color: questCard.shared.title,
  },
  counter: {
    marginTop: questCard.shared.titleToCounter,
    marginBottom: questCard.shared.counterToBar,
    fontFamily: questCard.shared.counterFamily,
    fontSize: questCard.shared.counterSize,
    lineHeight: questCard.shared.counterLine,
    fontWeight: questCard.shared.counterWeight,
    color: questCard.shared.counter,
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
});
