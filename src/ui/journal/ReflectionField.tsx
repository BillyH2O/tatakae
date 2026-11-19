import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import type { JournalField } from '../../domain/types';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';
import { JournalNoNote } from './JournalNoNote';
import { JournalSection } from './JournalSection';
import { AppTextInput } from '../components/AppTextInput';

/** The counter appears once the text uses this share of the limit. */
const COUNTER_FROM = 0.8;

interface Props {
  field: JournalField;
  title: string;
  placeholder: string;
  value: string;
  maxLength: number;
  /** Shows the text as a paragraph (validated day). */
  readOnly?: boolean;
  onChangeText: (value: string) => void;
  onBlur: () => void;
}

/** One written part of the day: section title, then a framed text area that lights up while typing. */
export function ReflectionField({
  field,
  title,
  placeholder,
  value,
  maxLength,
  readOnly,
  onChangeText,
  onBlur,
}: Props) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const filled = value.trim() !== '';
  const nearLimit = value.length >= maxLength * COUNTER_FROM;

  return (
    <JournalSection
      icon={field}
      title={title}
      trailing={
        filled && !readOnly ? <MaterialCommunityIcons name="check-circle" size={18} color={colors.secondary} /> : null
      }
    >
      {readOnly && !filled ? (
        <JournalNoNote />
      ) : readOnly ? (
        <Text style={[styles.read, { color: colors.text }]}>{value.trim()}</Text>
      ) : (
        <AppTextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur();
          }}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          style={[
            styles.input,
            {
              color: colors.text,
              borderColor: focused ? colors.borderStrong : colors.border,
              backgroundColor: withAlpha(colors.night, 0.55),
            },
            focused && {
              boxShadow: `0 0 12px ${withAlpha(colors.borderStrong, 0.45)}`,
            },
          ]}
          maxLength={maxLength}
          multiline
          textAlignVertical="top"
          accessibilityLabel={title}
        />
      )}
      {nearLimit && !readOnly ? (
        <Text style={[styles.counter, { color: colors.textMuted }]}>
          {value.length}/{maxLength}
        </Text>
      ) : null}
    </JournalSection>
  );
}

const styles = StyleSheet.create({
  input: {
    ...type.body,
    fontSize: 15,
    lineHeight: 22,
    minHeight: 84,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  read: { ...type.body, fontSize: 15, lineHeight: 23 },
  counter: { ...type.caption, alignSelf: 'flex-end', marginTop: -space.sm },
});
