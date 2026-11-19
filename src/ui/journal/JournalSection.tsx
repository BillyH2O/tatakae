import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Panel } from '../components/Panel';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { JournalIcon, type JournalSectionIcon } from './JournalIcons';

export const JOURNAL_ICON = 20;

interface Props {
  icon: JournalSectionIcon;
  title: string;
  /** Right side of the title row (value, check mark…). */
  trailing?: ReactNode;
  children: ReactNode;
}

/** One journal block, styled like the Stats cells: icon in the theme accent, white title, then its control. */
export function JournalSection({ icon, title, trailing, children }: Props) {
  const { colors } = useTheme();
  return (
    <Panel variant="cell" style={styles.cell}>
      <View style={styles.head}>
        <JournalIcon name={icon} size={JOURNAL_ICON} color={colors.secondary} />
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {trailing}
      </View>
      {children}
    </Panel>
  );
}

const styles = StyleSheet.create({
  cell: { gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { ...type.body, flex: 1, fontSize: 15 },
});
