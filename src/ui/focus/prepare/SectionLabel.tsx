import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont } from '../../theme/tokens';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Props {
  label: string;
  icon: IconName;
  /** Optional trailing control (e.g. carousel arrows). */
  right?: ReactNode;
}

export function SectionLabel({ label, icon, right }: Props) {
  const { palette } = useTheme();
  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name={icon} size={16} color={palette.secondary} />
      <Text style={[styles.text, { color: palette.secondary }]}>{label}</Text>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6, minHeight: 24 },
  right: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: {
    fontSize: 13.5,
    lineHeight: 17,
    fontWeight: '600',
    fontFamily: rpgFont.hud,
  },
});
