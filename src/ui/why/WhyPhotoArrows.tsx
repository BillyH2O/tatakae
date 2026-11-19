import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

const SIZE = 40;

/** Round previous / next buttons on both edges, vertically centred over a photo strip. */
export function WhyPhotoArrows({ onPrev, onNext }: { onPrev: () => void; onNext: () => void }) {
  return (
    <View pointerEvents="box-none" style={styles.layer}>
      <Arrow icon="chevron-left" label={en.whyPage.previousPhoto} onPress={onPrev} />
      <Arrow icon="chevron-right" label={en.whyPage.nextPhoto} onPress={onNext} />
    </View>
  );
}

function Arrow({
  icon,
  label,
  onPress,
}: {
  icon: 'chevron-left' | 'chevron-right';
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('button');
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.arrow,
        {
          borderColor: withAlpha(colors.text, 0.25),
          backgroundColor: withAlpha(colors.abyss, pressed ? 0.75 : 0.5),
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <MaterialCommunityIcons name={icon} size={28} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.sm,
  },
  arrow: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
