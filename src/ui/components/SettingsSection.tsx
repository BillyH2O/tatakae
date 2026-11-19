import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';

/** Grouped settings block with a section title from the active palette. */
export function SettingsSection({
  title,
  trailing,
  children,
}: {
  title: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: colors.secondary }]} accessibilityRole="header">
          {title}
        </Text>
        {trailing}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 24 },
  title: {
    flex: 1,
    ...type.h2,
    fontSize: 13.5,
    lineHeight: 17,
    fontFamily: rpgFont.hud,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
