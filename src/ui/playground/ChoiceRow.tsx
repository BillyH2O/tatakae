import { StyleSheet, Text, View } from 'react-native';

import { Chip } from '../components/Chip';
import { useTheme } from '../theme/ThemeProvider';
import { questUi, rpgFont, space } from '../theme/tokens';

/** Labelled row of exclusive chips for a lab's menu. */
export function ChoiceRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.choices}>
        {options.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={option.value === value}
            onPress={() => onChange(option.value)}
            size="compact"
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.xs },
  label: {
    fontFamily: rpgFont.hudMedium,
    fontSize: questUi.font.rowMeta,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
});
