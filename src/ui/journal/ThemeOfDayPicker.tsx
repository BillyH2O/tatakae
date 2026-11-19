import { Pressable, StyleSheet, Text, View } from 'react-native';

import { JOURNAL_THEMES, type JournalTheme } from '../../domain/types';
import { en } from '../../i18n/en';
import { playCheckHaptic } from '../../services/feedback';
import { playUiEffect } from '../audio/playUiEffect';
import { mixHex, withAlpha } from '../theme/color';
import type { ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space, type } from '../theme/tokens';
import { JournalThemeIcon } from './JournalIcons';
import { JournalNoNote } from './JournalNoNote';
import { JournalSection } from './JournalSection';

const BADGE = 34;

/** Colour of a journal theme, from the active palette. */
export function themeColor(theme: JournalTheme, colors: ThemeColors): string {
  return colors.journalTheme[theme];
}

interface Props {
  value: JournalTheme | null;
  onChange: (theme: JournalTheme | null) => void;
  /** Validated day: only the chosen theme, or "No note". */
  readOnly?: boolean;
}

/** Main theme of the day: six tinted tiles (icon, name, meaning), two per row. A second tap clears it. */
export function ThemeOfDayPicker({ value, onChange, readOnly }: Props) {
  const shown = readOnly ? JOURNAL_THEMES.filter((theme) => theme === value) : JOURNAL_THEMES;
  return (
    <JournalSection icon="theme" title={en.journal.themeTitle}>
      {shown.length === 0 ? (
        <JournalNoNote />
      ) : (
        <View style={styles.grid} accessibilityRole="radiogroup">
          {shown.map((theme) => (
            <ThemeTile
              key={theme}
              theme={theme}
              selected={value === theme}
              wide={readOnly}
              disabled={readOnly}
              onPress={() => {
                playCheckHaptic();
                playUiEffect('filterSmall');
                onChange(value === theme ? null : theme);
              }}
            />
          ))}
        </View>
      )}
    </JournalSection>
  );
}

function ThemeTile({
  theme,
  selected,
  wide,
  disabled,
  onPress,
}: {
  theme: JournalTheme;
  selected: boolean;
  wide?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tint = themeColor(theme, colors);
  const copy = en.journal.themes[theme];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.tile,
        wide && styles.tileWide,
        {
          borderColor: selected ? tint : colors.border,
          backgroundColor: selected ? mixHex(colors.nightRaised, tint, 0.14) : withAlpha(colors.night, 0.55),
        },
        selected && { boxShadow: `0 0 10px ${withAlpha(tint, 0.45)}` },
        pressed && styles.pressed,
      ]}
      accessibilityRole="radio"
      accessibilityLabel={en.journal.themeA11y(copy.label, copy.meaning)}
      aria-checked={selected}
    >
      <View style={[styles.badge, { backgroundColor: mixHex(colors.nightRaised, tint, 0.2), borderColor: tint }]}>
        <JournalThemeIcon theme={theme} color={tint} size={20} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.label, { color: selected ? tint : colors.text }]} numberOfLines={1}>
          {copy.label}
        </Text>
        <Text style={[styles.meaning, { color: colors.textMuted }]} numberOfLines={2}>
          {copy.meaning}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.sm,
    minHeight: 64,
  },
  tileWide: { flexBasis: '100%' },
  pressed: { opacity: 0.85 },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0, gap: 1 },
  label: { ...type.label, fontFamily: rpgFont.hudMedium },
  meaning: { ...type.caption, fontSize: 11, lineHeight: 14 },
});
