import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import type { PomodoroPlan } from '../../../domain/timer/pomodoroCycle';
import { en } from '../../../i18n/en';
import { playUiEffect } from '../../audio/playUiEffect';
import { withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space } from '../../theme/tokens';
import { chronoLine } from '../running/ChronoParts';

const CYCLE = PRODUCT.pomodoro;

interface Field {
  key: keyof PomodoroPlan;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
}

const FIELDS: readonly Field[] = [
  {
    key: 'focusMin',
    label: en.focus.setup.cycleFocus,
    min: PRODUCT.timer.minFocusMin,
    max: PRODUCT.timer.maxFocusMin,
    step: PRODUCT.timer.customStepMin,
    format: en.focus.setup.cycleMinutes,
  },
  {
    key: 'rounds',
    label: en.focus.setup.cycleRounds,
    min: CYCLE.minRounds,
    max: CYCLE.maxRounds,
    step: 1,
    format: en.focus.setup.cycleRoundsValue,
  },
  {
    key: 'shortBreakMin',
    label: en.focus.setup.cycleShortBreak,
    min: CYCLE.minBreakMin,
    max: CYCLE.maxShortBreakMin,
    step: CYCLE.breakStepMin,
    format: en.focus.setup.cycleMinutes,
  },
  {
    key: 'longBreakMin',
    label: en.focus.setup.cycleLongBreak,
    min: CYCLE.minBreakMin,
    max: CYCLE.maxLongBreakMin,
    step: CYCLE.longBreakStepMin,
    format: en.focus.setup.cycleMinutes,
  },
];

function Step({ icon, label, disabled, onPress }: { icon: 'minus' | 'plus'; label: string; disabled: boolean; onPress: () => void }) {
  const { colors: theme, palette } = useTheme();
  const line = chronoLine(palette);
  return (
    <Pressable
      onPress={() => {
        playUiEffect('button');
        onPress();
      }}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [
        styles.step,
        { borderColor: withAlpha(line, 0.45), backgroundColor: withAlpha(line, pressed ? 0.22 : 0.08) },
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
    >
      <MaterialCommunityIcons name={icon} size={16} color={theme.text} />
    </Pressable>
  );
}

/** Four tiles (focus, sessions, break, long break), each a figure between − and +. */
export function CyclePlanEditor({ plan, onChange }: { plan: PomodoroPlan; onChange: (next: PomodoroPlan) => void }) {
  const { colors: theme, palette } = useTheme();
  const line = chronoLine(palette);
  return (
    <View style={styles.grid}>
      {FIELDS.map((field) => {
        const value = plan[field.key];
        const set = (next: number) =>
          onChange({ ...plan, [field.key]: Math.min(field.max, Math.max(field.min, next)) });
        return (
          <View
            key={field.key}
            style={[styles.tile, { borderColor: withAlpha(line, 0.25), backgroundColor: withAlpha(palette.abyss, 0.45) }]}
          >
            <Text style={[styles.label, { color: theme.textMuted }]} numberOfLines={1}>
              {field.label}
            </Text>
            <View style={styles.controls}>
              <Step
                icon="minus"
                label={en.focus.setup.cycleDecreaseA11y(field.label)}
                disabled={value <= field.min}
                onPress={() => set(value - field.step)}
              />
              <Text
                style={[styles.value, { color: theme.figure }]}
                numberOfLines={1}
                accessibilityLabel={en.focus.setup.cycleStepA11y(field.label, field.format(value))}
              >
                {field.format(value)}
              </Text>
              <Step
                icon="plus"
                label={en.focus.setup.cycleIncreaseA11y(field.label)}
                disabled={value >= field.max}
                onPress={() => set(value + field.step)}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: space.md, paddingBottom: space.md },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 8,
    alignItems: 'center',
  },
  label: { fontFamily: rpgFont.hud, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' },
  value: { flex: 1, textAlign: 'center', fontFamily: rpgFont.button, fontSize: 17, fontVariant: ['tabular-nums'] },
  step: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
});
