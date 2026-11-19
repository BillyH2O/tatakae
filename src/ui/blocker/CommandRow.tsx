import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

/** Game command menu row: serif label, quiet value, hairline under it. No card, no icon tile. */
export function CommandRow({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('button');
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: withAlpha(colors.text, 0.16) },
        pressed && { backgroundColor: withAlpha(colors.text, 0.06) },
      ]}
    >
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      {value ? <Text style={[styles.value, { color: colors.textMuted }]}>{value}</Text> : null}
      <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textFaint} />
    </Pressable>
  );
}

/** Same rhythm with a native switch, for the quieter settings below the commands. */
export function CommandToggle({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const { colors, palette } = useTheme();
  return (
    <View style={[styles.row, styles.toggleRow, { borderBottomColor: withAlpha(colors.text, 0.16) }]}>
      <Text style={[styles.toggleLabel, { color: colors.text }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: palette.secondary, false: withAlpha(colors.text, 0.2) }}
        accessibilityLabel={label}
      />
    </View>
  );
}

/** Choice in a game command menu: a cursor marks the current one, no box around it. */
export function CommandChoice({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, palette } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('filterSmall');
        onPress();
      }}
      accessibilityRole="radio"
      aria-checked={selected}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: withAlpha(colors.text, 0.16) },
        pressed && { backgroundColor: withAlpha(colors.text, 0.06) },
      ]}
    >
      <View style={styles.cursor}>
        {selected ? <MaterialCommunityIcons name="menu-right" size={30} color={palette.secondary} /> : null}
      </View>
      <Text style={[styles.label, { color: selected ? palette.secondary : colors.text }]}>{label}</Text>
      {detail ? <Text style={[styles.value, { color: colors.textMuted }]}>{detail}</Text> : null}
    </Pressable>
  );
}

export function CommandHeading({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.heading, { color: colors.textMuted }]} accessibilityRole="header">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 54,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: { fontFamily: font.title, fontSize: 22, lineHeight: 28, flex: 1 },
  cursor: { width: 30, marginLeft: -8, alignItems: 'center' },
  value: { ...type.body, fontSize: 15, fontVariant: ['tabular-nums'] },
  toggleRow: { minHeight: 50 },
  toggleLabel: { ...type.body, flex: 1 },
  heading: { fontFamily: font.titleMedium, fontSize: 20, lineHeight: 26, marginTop: space.md },
});
