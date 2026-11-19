import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius } from '../theme/tokens';
import type { TrainingIconName } from './catalog';
import type { TrainingView } from './useTrainingView';

const OPTIONS: readonly { view: TrainingView; icon: TrainingIconName; label: string }[] = [
  { view: 'cards', icon: 'format-list-bulleted', label: en.training.showCards },
  { view: 'immersive', icon: 'earth', label: en.training.showImmersive },
];

/** List / world switch: both icons always shown, the active mode lit. */
export function TrainingViewToggle({ value, onChange }: { value: TrainingView; onChange: (next: TrainingView) => void }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.track, { borderColor: colors.border, backgroundColor: withAlpha(colors.nightRaised, 0.72) }]}
      accessibilityRole="radiogroup"
    >
      {OPTIONS.map((option) => {
        const selected = option.view === value;
        return (
          <Pressable
            key={option.view}
            onPress={() => {
              if (selected) return;
              playUiEffect('button');
              onChange(option.view);
            }}
            hitSlop={4}
            style={({ pressed }) => [
              styles.option,
              selected && {
                backgroundColor: colors.selected,
                borderColor: colors.borderStrong,
                boxShadow: `0 0 10px ${withAlpha(colors.borderStrong, 0.6)}`,
              },
              pressed && !selected && styles.pressed,
            ]}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            aria-selected={selected} aria-checked={selected}
          >
            <MaterialCommunityIcons name={option.icon} size={18} color={selected ? colors.text : colors.textMuted} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', gap: 2, padding: 2, borderWidth: 1, borderRadius: radius.md },
  option: {
    width: 34,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: radius.md - 2,
  },
  pressed: { opacity: 0.7 },
});
