import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch } from '../theme/tokens';

const t = en.onboarding.launcher;

/**
 * Run progress at the top of each setup stage: back, then how far through the run the player is.
 * Without `onBack` there is no way back: the choices behind this stage are already saved.
 */
export function StageHud({
  stage,
  total,
  onBack,
  trailing,
}: {
  stage: number;
  total: number;
  onBack?: () => void;
  /** Right of the bar (the admin's layout switch); an empty slot otherwise, so the bar stays centred. */
  trailing?: ReactNode;
}) {
  const { colors, palette } = useTheme();

  return (
    <View style={styles.row}>
      {onBack ? (
        <Pressable
          onPress={() => {
            playUiEffect('back');
            onBack();
          }}
          hitSlop={8}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel={t.back}
        >
          <MaterialCommunityIcons name="chevron-left" size={26} color={colors.text} />
        </Pressable>
      ) : (
        <View style={styles.back} />
      )}
      <View
        style={[styles.track, { backgroundColor: withAlpha(colors.text, 0.28) }]}
        accessibilityRole="progressbar"
        accessibilityLabel={t.stage(stage, total)}
        accessibilityValue={{ min: 0, max: total, now: stage }}
      >
        <View style={[styles.fill, { width: `${(Math.min(stage, total) / total) * 100}%`, backgroundColor: palette.secondary }]} />
      </View>
      {trailing ?? <View style={styles.back} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  // One continuous bar: the run has too many stages for a segment each.
  track: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
});
