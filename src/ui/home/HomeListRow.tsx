import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

interface Props {
  icon: IconName;
  /** Defaults to the muted text colour; a quest passes its own colour. */
  iconColor?: string;
  label: string;
  value?: string;
  a11y?: string;
  /** Without it the row is read-only and shows no chevron. */
  onPress?: () => void;
}

/** One line of the classic Home list: glyph, serif label, quiet value, hairline under it. No card. */
export function HomeListRow({ icon, iconColor, label, value, a11y, onPress }: Props) {
  const { colors } = useTheme();
  const line = { borderBottomColor: withAlpha(colors.text, 0.14) };
  const body = (
    <>
      <MaterialCommunityIcons name={icon} size={20} color={iconColor ?? colors.textMuted} style={styles.icon} />
      <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>
        {label}
      </Text>
      {value ? (
        <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {onPress ? <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textFaint} /> : null}
    </>
  );
  const accessibilityLabel = a11y ?? (value ? `${label}, ${value}` : label);

  if (!onPress) {
    return (
      <View style={[styles.row, line]} accessible accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.row, line, pressed && { backgroundColor: withAlpha(colors.text, 0.06) }]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 54,
    paddingHorizontal: space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: { width: 22, textAlign: 'center' },
  label: { flex: 1, minWidth: 0, fontFamily: font.title, fontSize: 20, lineHeight: 26 },
  value: { flexShrink: 0, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 20, fontVariant: ['tabular-nums'] },
});
