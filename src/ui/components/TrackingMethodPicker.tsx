import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TRACKING_METHODS, type TrackingMethod } from '../../domain/tracking';
import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space, type } from '../theme/tokens';
import { TRACKING_METHOD_ICONS } from './TrackingMethodList';

interface Props {
  value: TrackingMethod;
  onChange: (method: TrackingMethod) => void;
}

/** Inline method selector for the habit form: a grid of chips, the chosen method explained below. */
export function TrackingMethodPicker({ value, onChange }: Props) {
  const { colors } = useTheme();
  const copy = en.quests.tracking.methods[value];

  return (
    <View style={styles.wrap}>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={en.quests.tracking.title}>
        {TRACKING_METHODS.map((method) => {
          const selected = method === value;
          const label = en.quests.tracking.methods[method].title;
          return (
            <Pressable
              key={method}
              onPress={() => {
                if (selected) return;
                playUiEffect('filterLarge');
                onChange(method);
              }}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={en.quests.tracking.optionA11y(label, selected)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: selected ? withAlpha(colors.action, 0.14) : colors.cell,
                  borderColor: selected ? colors.borderStrong : colors.border,
                  boxShadow: selected ? `0 0 10px ${withAlpha(colors.borderStrong, 0.3)}` : undefined,
                },
                pressed && styles.pressed,
              ]}
            >
              <MaterialCommunityIcons
                name={TRACKING_METHOD_ICONS[method]}
                size={20}
                color={selected ? colors.figure : colors.textMuted}
              />
              <Text
                style={[styles.chipLabel, { color: selected ? colors.text : colors.textMuted }]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.body, { color: colors.textMuted }]}>{copy.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexBasis: '30%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    paddingVertical: space.sm,
    paddingHorizontal: space.xs,
    borderWidth: border.thin,
    borderRadius: radius.md,
    minHeight: 64,
  },
  chipLabel: { ...type.caption, textAlign: 'center' },
  pressed: { opacity: 0.86 },
  body: { ...type.caption },
});
