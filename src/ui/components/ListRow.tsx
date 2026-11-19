import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EffectId } from '../audio/effectPalette';
import { playUiEffect } from '../audio/playUiEffect';
import type { IconName } from './Button';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space, type } from '../theme/tokens';

/** Rows of one list inside a single outlined cell, separated by hairlines. */
export function ListGroup({ children }: { children: ReactNode }) {
  const { colors: theme } = useTheme();
  return (
    <View style={[styles.group, { borderColor: theme.border, backgroundColor: theme.cell }]}>
      {children}
    </View>
  );
}

interface RowProps {
  label: string;
  /** Second, muted line under the label. */
  subtitle?: string;
  icon?: IconName;
  value?: string;
  trailing?: ReactNode;
  showChevron?: boolean;
  onPress: () => void;
  separated?: boolean;
  selected?: boolean;
  accessibilityLabel?: string;
  /** Press sound; `null` when `onPress` already plays its own. */
  effect?: EffectId | null;
}

/** Navigation row: icon, label, optional value, optional trailing, chevron. */
export function ListRow({
  label,
  subtitle,
  icon,
  value,
  trailing,
  showChevron = true,
  onPress,
  separated,
  selected,
  accessibilityLabel,
  effect = 'button',
}: RowProps) {
  const { colors: theme } = useTheme();
  return (
    <Pressable
      onPress={() => {
        if (effect) playUiEffect(effect);
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        separated && styles.separated,
        separated && { borderTopColor: theme.cellBorder },
        selected && { backgroundColor: withAlpha(theme.action, 0.14) },
        pressed && { backgroundColor: withAlpha(theme.action, 0.08) },
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [label, subtitle, value].filter(Boolean).join(', ')}
      aria-selected={Boolean(selected)}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={22} color={theme.secondary} /> : null}
      {subtitle ? (
        <View style={styles.labelStack}>
          <Text style={[type.body, { color: theme.text }]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      ) : (
        <Text style={[styles.label, { color: theme.text }]} numberOfLines={1}>
          {label}
        </Text>
      )}
      {value ? (
        <Text style={[styles.value, { color: theme.textMuted }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {trailing}
      {showChevron ? <MaterialCommunityIcons name="chevron-right" size={22} color={theme.textMuted} /> : null}
    </Pressable>
  );
}

interface ToggleRowProps {
  label: string;
  icon?: IconName;
  value: boolean;
  onValueChange: (next: boolean) => void;
  separated?: boolean;
  accessibilityHint?: string;
  /** Rendered under the label line, inside the same row (e.g. a volume slider). */
  children?: ReactNode;
}

/** Trailing switch: green track when on, white thumb (`colors.text`). */
function PaletteToggle({
  value,
  onValueChange,
  accessibilityLabel,
  accessibilityHint,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
}) {
  const { palette, colors: theme } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('filterSmall');
        onValueChange(!value);
      }}
      style={[
        toggleStyles.track,
        { backgroundColor: value ? palette.secondary : withAlpha(theme.textMuted, 0.35) },
      ]}
      accessibilityRole="switch"
      aria-checked={value}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
    >
      <View style={[toggleStyles.thumb, { backgroundColor: theme.text }, value && toggleStyles.thumbOn]} />
    </Pressable>
  );
}

/** Read-only settings row. `children` replaces the value while a field is being edited. */
export function ListValueRow({
  label,
  icon,
  value,
  separated,
  children,
}: {
  label: string;
  icon?: IconName;
  value?: string;
  separated?: boolean;
  children?: ReactNode;
}) {
  const { colors: theme } = useTheme();
  const editing = children != null;
  return (
    <View
      style={[
        styles.row,
        editing && styles.rowStack,
        separated && styles.separated,
        separated && { borderTopColor: theme.cellBorder },
      ]}
    >
      {editing ? (
        <View style={styles.rowLine}>
          {icon ? <MaterialCommunityIcons name={icon} size={22} color={theme.secondary} /> : null}
          <Text style={[styles.label, { color: theme.text }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : (
        <>
          {icon ? <MaterialCommunityIcons name={icon} size={22} color={theme.secondary} /> : null}
          <Text style={[styles.label, { color: theme.text }]} numberOfLines={1}>
            {label}
          </Text>
          {value ? (
            <Text style={[styles.valueWide, { color: theme.textMuted }]} numberOfLines={2}>
              {value}
            </Text>
          ) : null}
        </>
      )}
      {editing ? children : null}
    </View>
  );
}

/** Settings row with a trailing switch (no navigation). */
export function ListToggleRow({
  label,
  icon,
  value,
  onValueChange,
  separated,
  accessibilityHint,
  children,
}: ToggleRowProps) {
  const { colors: theme } = useTheme();
  return (
    <View
      style={[
        children ? styles.toggleStack : null,
        separated && styles.separated,
        separated && { borderTopColor: theme.cellBorder },
      ]}
    >
      <View style={[styles.row, children ? styles.rowTight : null]} importantForAccessibility="no-hide-descendants">
        {icon ? <MaterialCommunityIcons name={icon} size={22} color={theme.secondary} /> : null}
        <Text style={[styles.label, { color: theme.text }]} numberOfLines={1}>
          {label}
        </Text>
        <PaletteToggle
          value={value}
          onValueChange={onValueChange}
          accessibilityLabel={label}
          accessibilityHint={accessibilityHint}
        />
      </View>
      {children}
    </View>
  );
}

const toggleStyles = StyleSheet.create({
  track: {
    width: 40,
    height: 24,
    borderRadius: 12,
    padding: 3,
    justifyContent: 'center',
  },
  thumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  thumbOn: {
    alignSelf: 'flex-end',
  },
});

const styles = StyleSheet.create({
  group: {
    borderWidth: border.thin,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.md },
  rowStack: { flexDirection: 'column', alignItems: 'stretch', paddingVertical: space.sm },
  toggleStack: { paddingBottom: space.sm },
  rowTight: { minHeight: 44 },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  separated: { borderTopWidth: border.thin },
  label: { ...type.body, flex: 1 },
  labelStack: { flex: 1, gap: 2, paddingVertical: space.sm },
  subtitle: { ...type.caption, fontVariant: ['tabular-nums'] },
  value:{ ...type.label, fontWeight: '400', maxWidth: '36%' },
  valueWide: { ...type.label, fontWeight: '600', flexShrink: 1, textAlign: 'right', maxWidth: '58%' },
});
