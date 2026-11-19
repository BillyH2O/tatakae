import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { playUiEffect } from '../audio/playUiEffect';
import { QuestCardGlow, type QuestGlowEffect } from '../components/QuestCardGlow';
import { QuestIcon } from '../components/QuestJournalParts';
import { mixHex, withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { questCard, radius, rpgFont, space } from '../theme/tokens';

/** Quest-style card shared by the journal's past days and its "write today" prompt. */
export function JournalDayCard({
  title,
  subtitle,
  subtitleColor,
  tint,
  finished,
  effect,
  renderGlyph,
  trailing,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  /** Omitted: the title stands alone. */
  subtitle?: string;
  subtitleColor?: string;
  tint: string;
  /** Every part written: the finished-quest light and tile. */
  finished: boolean;
  effect: QuestGlowEffect;
  renderGlyph: (color: string, size: number) => ReactNode;
  trailing: ReactNode;
  /** Omitted: a card to look at only (onboarding demo). */
  onPress?: () => void;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <QuestCardGlow color={tint} paint={colors} done={finished} effect={effect}>
        <View style={styles.body}>
          <Pressable
            onPress={() => {
              playUiEffect('button');
              onPress?.();
            }}
            disabled={!onPress}
            style={({ pressed }) => [styles.main, pressed && styles.pressed]}
            accessibilityRole={onPress ? 'button' : 'text'}
            accessibilityLabel={accessibilityLabel}
          >
            <QuestIcon
              icon="notebook-outline"
              color={tint}
              phase={finished ? 'done' : 'idle'}
              flat
              colorMode="parts"
              renderGlyph={renderGlyph}
            />
            <View style={styles.copy}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={[styles.counter, { color: subtitleColor ?? colors.textMuted }]} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </Pressable>
          {trailing}
        </View>
      </QuestCardGlow>
    </View>
  );
}

/** "x / y steps" at the end of a card. */
export function DayCardSteps({ label, color }: { label: string; color: string }) {
  return <Text style={[styles.steps, { color }]}>{label}</Text>;
}

/** Gem call-to-action filled with the secondary color, like the app's other gem buttons. */
export function WriteGemButton({
  label,
  color,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  color: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('button');
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        { boxShadow: `0 0 14px ${withAlpha(color, 0.5)}` },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <LinearGradient
        pointerEvents="none"
        colors={[mixHex(color, '#FFFFFF', 0.38), color, mixHex(color, '#000000', 0.16)]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={[styles.buttonLabel, { color: colors.bg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: questCard.shared.glowPad,
    paddingVertical: questCard.shared.glowPad,
    // Lets the finished-day halo fade out naturally, like a finished quest.
    overflow: 'visible',
  },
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
  copy: { flex: 1, minWidth: 0, paddingRight: space.xs },
  title: {
    fontFamily: questCard.shared.titleFamily,
    fontSize: questCard.shared.titleSize,
    lineHeight: questCard.shared.titleLine,
    fontWeight: questCard.shared.titleWeight,
  },
  counter: {
    marginTop: questCard.shared.titleToCounter,
    fontFamily: questCard.shared.counterFamily,
    fontSize: questCard.shared.counterSize,
    lineHeight: questCard.shared.counterLine,
    fontWeight: questCard.shared.counterWeight,
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
  steps: {
    fontFamily: questCard.shared.counterFamily,
    fontSize: questCard.shared.titleSize,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  pressed: { opacity: questCard.shared.pressOpacity },
  button: {
    minWidth: 92,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm + 2,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  buttonLabel: {
    fontFamily: rpgFont.hud,
    fontWeight: '800',
    fontSize: 16,
    lineHeight: 22,
  },
});
