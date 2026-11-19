import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { IconName } from './Button';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, questUi, radius, rpgFont, space } from '../theme/tokens';

interface Props {
  value: string;
  icon?: IconName;
  onPress: () => void;
  separated?: boolean;
  /** Bordered toolbar chip (quests category filter). */
  framed?: boolean;
  /** Dropdown chevron after the value; off for a plain action in the filter bar. */
  chevron?: boolean;
  /** Shown dimmed and not pressable, keeping its place in the filter bar. */
  disabled?: boolean;
  accessibilityLabel: string;
}

/** Compact quest filter trigger: icon, value, dropdown chevron. */
export function QuestFilterCell({
  value,
  icon,
  onPress,
  separated,
  framed,
  chevron = true,
  disabled = false,
  accessibilityLabel,
}: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.cell,
        framed && styles.framed,
        framed && {
          borderColor: colors.border,
          backgroundColor: colors.cell,
          alignSelf: 'flex-start',
          height: '100%',
          minHeight: questUi.filterRowHeight,
        },
        separated && styles.separated,
        separated && { borderLeftColor: colors.cellBorder },
        pressed && { backgroundColor: withAlpha(colors.action, 0.08) },
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
      aria-disabled={disabled}
      accessibilityLabel={accessibilityLabel}
    >
      <View style={styles.row}>
        {icon ? (
          <MaterialCommunityIcons name={icon} size={framed ? 18 : 15} color={colors.textMuted} />
        ) : null}
        <Text
          style={[styles.value, framed && styles.valueFramed, { color: colors.text }]}
          numberOfLines={1}
        >
          {value}
        </Text>
        {chevron ? (
          <MaterialCommunityIcons name="chevron-down" size={framed ? 18 : 16} color={colors.textFaint} />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    justifyContent: 'center',
    paddingVertical: 0,
    paddingHorizontal: space.sm,
  },
  /**
   * `flex: 0` cancels the base `flex: 1`: on native, Yoga ignores `flexBasis: 'auto'` while `flex > 0`
   * and sizes the chip from a 0 basis, so a framed cell set directly in a row collapsed to nothing.
   */
  framed: {
    flex: 0,
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 'auto',
    borderWidth: border.thin,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  separated: { borderLeftWidth: border.thin },
  disabled: { opacity: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 },
  value: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 14,
    fontWeight: '400',
    fontFamily: rpgFont.hud,
  },
  valueFramed: {
    flex: 0,
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 'auto',
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '500',
    fontFamily: rpgFont.hudMedium,
  },
});
