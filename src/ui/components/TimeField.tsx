import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatMinuteOfDay } from '../../domain/blocker/schedule';
import { minuteOfDay } from '../../domain/stepValue';
import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, rpgFont, space, touch, type } from '../theme/tokens';
import { NumberStepper } from './NumberStepper';
import { SessionFocusModal } from './SessionFocusModal';

const DEFAULT_MINUTE = 9 * 60;

interface Props {
  /** Minute of day (0–1439), or `null` for "no time" when `emptyLabel` is set. */
  value: number | null;
  onChange: (minute: number | null) => void;
  /** Field name, used as the picker title and for screen readers. */
  label: string;
  /** Shown when there is no time; also offers a clear button. */
  emptyLabel?: string;
  /** Time offered first when the field is empty. */
  defaultMinute?: number;
  minuteInterval?: 1 | 5 | 15;
}

/** A clock-face date of the given minute of day: only its hours and minutes matter. */
function dateFor(minute: number): Date {
  return new Date(2000, 0, 1, Math.floor(minute / 60), minute % 60);
}

function minuteOf(date: Date): number {
  return minuteOfDay(date.getHours(), date.getMinutes());
}

/**
 * Time of day picked on the system clock, never typed: the Android clock dialog, the iOS wheel in
 * a popup, and hour / minute steppers on the web (which has no native time picker here).
 */
export function TimeField({ value, onChange, label, emptyLabel, defaultMinute = DEFAULT_MINUTE, minuteInterval = 1 }: Props) {
  const { colors: theme } = useTheme();
  const [draft, setDraft] = useState<number | null>(null);
  const start = value ?? defaultMinute;

  const open = () => {
    playUiEffect('button');
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: dateFor(start),
        mode: 'time',
        is24Hour: true,
        title: label,
        onValueChange: (_event, date) => onChange(minuteOf(date)),
      });
      return;
    }
    setDraft(start);
  };

  const commit = () => {
    if (draft !== null) onChange(draft);
    setDraft(null);
  };

  const empty = value === null;
  return (
    <>
      <Pressable
        onPress={open}
        style={({ pressed }) => [
          styles.field,
          {
            borderColor: theme.cellBorder,
            backgroundColor: withAlpha(theme.nightRaised, pressed ? 0.85 : 0.6),
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={en.inputs.chooseTime(label)}
        accessibilityValue={{ text: empty ? (emptyLabel ?? '') : formatMinuteOfDay(value) }}
      >
        <MaterialCommunityIcons name="clock-outline" size={20} color={empty ? theme.textFaint : theme.secondary} />
        <Text
          style={[empty ? styles.placeholder : styles.time, { color: empty ? theme.textFaint : theme.figure }]}
          numberOfLines={1}
        >
          {empty ? emptyLabel : formatMinuteOfDay(value)}
        </Text>
        {emptyLabel && !empty ? (
          <Pressable
            onPress={() => onChange(null)}
            hitSlop={10}
            style={styles.clear}
            accessibilityRole="button"
            accessibilityLabel={en.inputs.clear(label)}
          >
            <MaterialCommunityIcons name="close-circle" size={20} color={theme.textMuted} />
          </Pressable>
        ) : (
          <MaterialCommunityIcons name="chevron-down" size={20} color={theme.textMuted} />
        )}
      </Pressable>

      {Platform.OS === 'android' ? null : (
        <SessionFocusModal
          visible={draft !== null}
          onClose={() => setDraft(null)}
          wide
          badgeIcon="clock-outline"
          title={label}
          actions={[
            { label: en.common.done, variant: 'primary', onPress: commit },
            { label: en.common.cancel, variant: 'ghost', onPress: () => setDraft(null) },
          ]}
        >
          {draft === null ? null : Platform.OS === 'ios' ? (
            <DateTimePicker
              value={dateFor(draft)}
              mode="time"
              display="spinner"
              locale="en_GB"
              minuteInterval={minuteInterval}
              themeVariant="dark"
              textColor={theme.text}
              onValueChange={(_event, date) => setDraft(minuteOf(date))}
              style={styles.wheel}
            />
          ) : (
            <View style={styles.web}>
              <Text style={[styles.webTime, { color: theme.figure }]}>{formatMinuteOfDay(draft)}</Text>
              <Text style={[styles.webLabel, { color: theme.textMuted }]}>{en.inputs.hours}</Text>
              <NumberStepper
                value={Math.floor(draft / 60)}
                onChange={(hours) => setDraft(minuteOfDay(hours, draft % 60))}
                min={0}
                max={23}
                step={1}
                label={en.inputs.hours}
                format={(hours) => String(hours).padStart(2, '0')}
                compact
              />
              <Text style={[styles.webLabel, { color: theme.textMuted }]}>{en.inputs.minutes}</Text>
              <NumberStepper
                value={draft % 60}
                onChange={(minutes) => setDraft(minuteOfDay(Math.floor(draft / 60), minutes))}
                min={0}
                max={60 - Math.max(minuteInterval, 5)}
                step={Math.max(minuteInterval, 5)}
                label={en.inputs.minutes}
                format={(minutes) => String(minutes).padStart(2, '0')}
                compact
              />
            </View>
          )}
        </SessionFocusModal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: touch.min + 8,
    paddingHorizontal: space.md,
    borderWidth: border.thin,
    borderRadius: radius.md,
  },
  time: { flex: 1, fontFamily: rpgFont.button, fontSize: 22, fontVariant: ['tabular-nums'] },
  placeholder: { ...type.body, flex: 1 },
  clear: { padding: 2 },
  wheel: { alignSelf: 'stretch', height: 200 },
  web: { gap: space.xs, alignSelf: 'stretch' },
  webTime: { textAlign: 'center', fontFamily: rpgFont.button, fontSize: 40, fontVariant: ['tabular-nums'] },
  webLabel: { ...type.label, marginTop: space.xs },
});
