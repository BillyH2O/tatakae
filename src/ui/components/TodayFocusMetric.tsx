import { StyleSheet, Text, View } from 'react-native';

import { en, formatDuration } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { colors, type } from '../theme/tokens';

interface Props {
  focusSec: number;
}

/** Today's total focus time (separate from daily quests). */
export function TodayFocusMetric({ focusSec }: Props) {
  const { colors: theme } = useTheme();
  return (
    <View accessible accessibilityLabel={en.home.todayFocus.a11y(formatDuration(focusSec))}>
      <Text style={styles.label} accessibilityRole="header">
        {en.home.todayFocus.label}
      </Text>
      <Text style={[styles.value, { color: theme.figure }]}>{formatDuration(focusSec)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { ...type.caption, color: colors.textMuted, fontWeight: '600' },
  value: { ...type.h2, fontSize: 32, lineHeight: 36, fontWeight: '800', color: colors.figure, fontVariant: ['tabular-nums'] },
});
