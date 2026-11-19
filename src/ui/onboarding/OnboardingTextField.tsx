import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch, type } from '../theme/tokens';
import { AppTextInput } from '../components/AppTextInput';

interface Props {
  value: string;
  onChangeText: (value: string) => void;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  maxLength: number;
  onSubmit?: () => void;
  autoCapitalize?: 'words' | 'sentences';
  /** Shows how many characters are used, for short values such as a name. */
  showCount?: boolean;
  /** A sentence instead of a word: smaller type that wraps over a few lines. */
  multiline?: boolean;
}

/**
 * Text entry written directly on the scene: large type on a single line, with no box.
 * Pattern from the Appllama name-entry references (Haven, flowkey, GymLevels): the line lights up
 * while typing and a small counter shows the limit before it is reached.
 */
export function OnboardingTextField({
  value,
  onChangeText,
  label,
  placeholder,
  autoFocus,
  maxLength,
  onSubmit,
  autoCapitalize,
  showCount,
  multiline,
}: Props) {
  const { colors, palette } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View>
      <AppTextInput
        style={[styles.input, multiline && styles.inputMultiline, { color: colors.text }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        selectionColor={palette.secondary}
        cursorColor={palette.secondary}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType={multiline ? 'done' : 'next'}
        multiline={multiline}
        submitBehavior={multiline ? 'blurAndSubmit' : undefined}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={label}
      />
      <View
        style={[
          styles.line,
          focused
            ? { height: 2, backgroundColor: palette.secondary }
            : { height: StyleSheet.hairlineWidth, backgroundColor: withAlpha(colors.text, 0.5) },
        ]}
      />
      {showCount ? (
        <Text style={[styles.count, { color: colors.textMuted }]} accessibilityElementsHidden>
          {`${value.length}/${maxLength}`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    fontFamily: font.title,
    fontSize: 30,
    lineHeight: 36,
    paddingVertical: space.sm,
    minHeight: touch.min,
    outlineWidth: 0,
  },
  // Two lines at most (the slogan is short): it scrolls inside instead of pushing the page up.
  inputMultiline: { fontSize: 22, lineHeight: 28, minHeight: 0, maxHeight: 28 * 2 + space.sm * 2, textAlignVertical: 'top' },
  // Same reserved height focused or not, so the screen does not shift when the keyboard opens.
  line: { marginBottom: 1 },
  count: { ...type.caption, textAlign: 'right', marginTop: space.xs },
});
