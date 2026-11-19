import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { TRACKING_METHODS, type TrackingMethod } from '../../domain/tracking';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space, type } from '../theme/tokens';

export const TRACKING_METHOD_ICONS = {
  counter: 'chart-bar',
  duration: 'timer-sand',
  yes_no: 'check-circle-outline',
  custom: 'bullseye-arrow',
  levels: 'stairs',
  checklist: 'format-list-checks',
} as const satisfies Record<TrackingMethod, string>;

interface Props {
  value: TrackingMethod;
  onChange: (method: TrackingMethod) => void;
}

/** One card per tracking method. Surfaces match settings cells; selection matches the rest of the app. */
export function TrackingMethodList({ value, onChange }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.list}>
      {TRACKING_METHODS.map((method) => {
        const copy = en.quests.tracking.methods[method];
        const selected = method === value;
        return (
          <Pressable
            key={method}
            onPress={() => {
              playUiEffect('filterLarge');
              onChange(method);
            }}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={en.quests.tracking.optionA11y(copy.title, selected)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: selected ? withAlpha(colors.action, 0.14) : colors.cell,
                borderColor: selected ? colors.borderStrong : colors.border,
                boxShadow: selected ? `0 0 12px ${withAlpha(colors.borderStrong, 0.35)}` : undefined,
              },
              pressed && styles.pressed,
            ]}
          >
            <View
              style={[
                styles.iconBox,
                {
                  backgroundColor: selected ? withAlpha(colors.selected, 0.85) : withAlpha(colors.nightRaised, 0.55),
                  borderColor: selected ? colors.borderStrong : colors.cellBorder,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={TRACKING_METHOD_ICONS[method]}
                size={22}
                color={selected ? colors.figure : colors.textMuted}
              />
            </View>
            <View style={styles.copy}>
              <Text style={[styles.title, { color: colors.text }]}>{copy.title}</Text>
              <Text style={[styles.body, { color: colors.textMuted }]}>{copy.body}</Text>
              <Text style={[styles.example, { color: colors.textFaint }]}>{copy.example}</Text>
            </View>
            <View
              style={[
                styles.radio,
                { borderColor: selected ? colors.borderStrong : colors.textFaint },
                selected && { backgroundColor: colors.borderStrong },
              ]}
            >
              {selected ? <MaterialCommunityIcons name="check" size={14} color={colors.bg} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    minHeight: 72,
    borderWidth: border.thin,
    borderRadius: radius.lg,
  },
  pressed: { opacity: 0.86 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: border.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 2 },
  title: { ...type.body },
  body: { ...type.caption },
  example: { ...type.caption },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: border.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
