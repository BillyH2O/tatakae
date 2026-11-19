import { StyleSheet, Text } from 'react-native';

import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { type } from '../theme/tokens';

/** Placeholder of a part left empty on a validated day. */
export function JournalNoNote() {
  const { colors } = useTheme();
  return <Text style={[styles.note, { color: colors.textFaint }]}>{en.journal.noNote}</Text>;
}

const styles = StyleSheet.create({
  note: { ...type.body, fontStyle: 'italic' },
});
