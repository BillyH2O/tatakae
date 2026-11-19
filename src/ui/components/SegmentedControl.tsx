import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, questUi, radius, rpgFont, space, touch } from '../theme/tokens';

export type SegmentedControlIcon = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Option<T extends string> {
  value: T;
  label: string;
  icon?: SegmentedControlIcon;
  /** Small dot in the corner: something waits behind this segment. */
  badge?: boolean;
  /** Read instead of the label (e.g. to say what the dot means). */
  accessibilityLabel?: string;
}

interface Props<T extends string> {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  /** Separate opaque buttons. Selected styling matches the in-track pill (blue shell). */
  solid?: boolean;
  /** Softer outline glow (session setup grids). */
  quiet?: boolean;
  /** Icon without visible label (accessibility label stays on the segment). */
  iconOnly?: boolean;
  /** Shorter segments for dense toolbars. */
  compact?: boolean;
}

/** One outlined track; the selected segment is a raised, glowing pill inside it. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  solid = false,
  quiet = false,
  iconOnly = false,
  compact = false,
}: Props<T>) {
  const { colors: theme } = useTheme();
  const accentSelected = {
    borderColor: theme.borderStrong,
    boxShadow: quiet
      ? `0 0 6px ${withAlpha(theme.borderStrong, 0.22)}`
      : `0 0 12px ${withAlpha(theme.borderStrong, 0.45)}`,
    backgroundColor: theme.selected,
  };
  return (
    <View
      style={[
        styles.track,
        { borderColor: theme.cellBorder, backgroundColor: theme.night },
        compact && styles.trackCompact,
        solid && styles.trackSolid,
      ]}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              playUiEffect(solid ? 'filterLarge' : 'filterSmall');
              onChange(option.value);
            }}
            style={[
              styles.segment,
              compact && styles.segmentCompact,
              solid && styles.segmentSolid,
              option.icon != null && !iconOnly && styles.segmentWithIcon,
              option.icon != null && !iconOnly && compact && styles.segmentWithIconCompact,
              solid && { backgroundColor: theme.night, borderColor: theme.border },
              selected && [solid ? styles.segmentSolidSelected : styles.segmentSelected, accentSelected],
            ]}
            accessibilityRole="tab"
            aria-selected={selected}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
          >
            {option.badge ? <View style={[styles.badge, { backgroundColor: theme.danger, borderColor: theme.night }]} /> : null}
            {option.icon != null ? (
              iconOnly ? (
                <MaterialCommunityIcons
                  name={option.icon}
                  size={compact ? 18 : 20}
                  color={selected ? theme.text : theme.textMuted}
                />
              ) : (
                <View style={[styles.iconStack, compact && styles.iconStackCompact]}>
                  <MaterialCommunityIcons
                    name={option.icon}
                    size={compact ? 18 : 20}
                    color={selected ? theme.text : theme.textMuted}
                  />
                  <Text
                    style={[
                      styles.label,
                      compact && styles.labelCompact,
                      { color: selected ? theme.text : theme.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                </View>
              )
            ) : (
              <Text
                style={[
                  styles.label,
                  compact && styles.labelCompact,
                  { color: selected ? theme.text : theme.textMuted },
                ]}
                numberOfLines={1}
              >
                {option.label}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderWidth: border.thin,
    borderRadius: radius.md,
    overflow: 'visible',
  },
  trackCompact: {
    flex: 1,
    minHeight: questUi.filterRowHeight,
    alignItems: 'stretch',
  },
  trackSolid: {
    gap: 8,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  segmentWithIcon: {
    minHeight: touch.min + 14,
    paddingVertical: 6,
  },
  segmentWithIconCompact: {
    minHeight: 0,
    paddingVertical: 0,
  },
  segmentCompact: {
    minHeight: 0,
    paddingHorizontal: space.sm + 4,
  },
  iconStack: {
    alignItems: 'center',
    gap: 4,
  },
  iconStackCompact: {
    flexDirection: 'row',
    gap: 4,
  },
  segment: {
    flex: 1,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: touch.min,
    borderWidth: border.thin,
    borderColor: 'transparent',
    borderRadius: radius.md,
    margin: -border.thin,
  },
  segmentSelected: {},
  badge: {
    position: 'absolute',
    top: 4,
    right: 5,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  segmentSolid: {
    margin: 0,
  },
  segmentSolidSelected: {},
  // One weight whatever the state: a bolder selected label grew wider and shifted the segment's content.
  label: { fontSize: 13, lineHeight: 16, fontWeight: '600', fontFamily: rpgFont.hudMedium },
  labelCompact: { fontSize: 12, lineHeight: 15 },
});
