import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { stepValue } from '../../domain/stepValue';
import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, rpgFont, space, touch } from '../theme/tokens';
import { Chip } from './Chip';

const REPEAT_MS = 80;

interface Props {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step: number;
  /** Names the value for screen readers ("Duration", "Daily goal"…). */
  label: string;
  format?: (value: number) => string;
  /** One-tap values shown as chips under the stepper. */
  presets?: readonly number[];
  /** Smaller figure, for dense rows. */
  compact?: boolean;
  /** The figure is also a field: type any whole value, clamped to min / max when the field is left. */
  editable?: boolean;
}

/**
 * A number chosen with − and + (typed too when `editable`). Hold a button to run through the values. Screen
 * readers get an adjustable control (swipe up / down).
 */
export function NumberStepper({ value, onChange, min, max, step, label, format = String, presets, compact = false, editable = false }: Props) {
  const { colors: theme } = useTheme();
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // Text being typed; null while the field is not being edited.
  const [typed, setTyped] = useState<string | null>(null);
  const commitTyped = () => {
    if (typed === null) return;
    const parsed = Number.parseInt(typed, 10);
    setTyped(null);
    if (!Number.isFinite(parsed)) return;
    const next = Math.min(max, Math.max(min, parsed));
    if (next !== value) onChange(next);
  };
  // The hold-to-repeat timer reads the latest props through these refs.
  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
  });

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  const move = (direction: 1 | -1) => {
    const next = stepValue(valueRef.current, direction, step, min, max);
    if (next === valueRef.current) return stop();
    valueRef.current = next;
    onChangeRef.current(next);
  };

  const button = (direction: 1 | -1) => {
    const disabled = direction === 1 ? value >= max : value <= min;
    return (
      <Pressable
        onPress={() => {
          playUiEffect('button');
          move(direction);
        }}
        onLongPress={() => {
          stop();
          timer.current = setInterval(() => move(direction), REPEAT_MS);
        }}
        onPressOut={stop}
        delayLongPress={350}
        disabled={disabled}
        hitSlop={6}
        style={({ pressed }) => [
          styles.button,
          {
            borderColor: withAlpha(theme.secondary, 0.45),
            backgroundColor: withAlpha(theme.secondary, pressed ? 0.24 : 0.1),
          },
          disabled && styles.disabled,
        ]}
        accessibilityRole="button"
        accessibilityLabel={direction === 1 ? en.inputs.increase(label) : en.inputs.decrease(label)}
        aria-disabled={disabled}
      >
        <MaterialCommunityIcons name={direction === 1 ? 'plus' : 'minus'} size={22} color={theme.text} />
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View
        style={[styles.row, { borderColor: theme.cellBorder, backgroundColor: withAlpha(theme.nightRaised, 0.6) }]}
        // Editable: the field and the buttons stay reachable on their own.
        accessible={!editable}
        accessibilityRole={editable ? undefined : 'adjustable'}
        accessibilityLabel={label}
        accessibilityValue={{ text: format(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => move(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        {button(-1)}
        {editable ? (
          <TextInput
            value={typed ?? String(value)}
            onFocus={() => setTyped(String(value))}
            onChangeText={(text) => setTyped(text.replace(/[^0-9]/g, '').slice(0, String(max).length))}
            onBlur={commitTyped}
            onSubmitEditing={commitTyped}
            keyboardType="number-pad"
            returnKeyType="done"
            selectTextOnFocus
            accessibilityLabel={label}
            style={[styles.value, styles.input, compact && styles.valueCompact, { color: theme.figure }]}
          />
        ) : (
          <Text
            style={[styles.value, compact && styles.valueCompact, { color: theme.figure }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {format(value)}
          </Text>
        )}
        {button(1)}
      </View>
      {presets && presets.length > 0 ? (
        <View style={styles.presets}>
          {presets.map((preset) => (
            <Chip
              key={preset}
              size="compact"
              label={format(preset)}
              selected={preset === value}
              onPress={() => onChange(preset)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.xs,
    borderWidth: border.thin,
    borderRadius: radius.md,
  },
  button: {
    width: touch.min,
    height: touch.min,
    borderRadius: touch.min / 2,
    borderWidth: border.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
  value: {
    flex: 1,
    textAlign: 'center',
    fontFamily: rpgFont.button,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
  },
  valueCompact: { fontSize: 18 },
  input: { minWidth: 0, paddingVertical: 0 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
