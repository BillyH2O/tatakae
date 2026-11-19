import { Text, View } from 'react-native';

import { en, formatDuration } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { homeStyles } from './homeStyles';

/**
 * The week's focus time as the score of Home: a short line, then the time in large accent type,
 * both with a dark halo so they read on the illustration. Announced as one sentence.
 */
export function WeekScore({ weekFocusSec }: { weekFocusSec: number | undefined }) {
  const { colors, palette } = useTheme();
  const value = weekFocusSec === undefined ? '…' : formatDuration(weekFocusSec);
  return (
    <View accessible accessibilityLabel={en.home.weekSentence(value)}>
      <Text style={[homeStyles.weekKicker, { color: colors.text }]}>{en.home.weekKicker}</Text>
      <Text style={[homeStyles.weekScore, { color: palette.secondary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}
