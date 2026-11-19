import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';

interface Props {
  /** Peak darkness at the centre (0–1). */
  strength?: number;
  /** How far the shade spills past its parent, in points. */
  spread?: number;
}

/** Feathered dark glow behind floating text: fades to nothing, so no edge ever shows. */
export function SoftShade({ strength = 0.55, spread = 36 }: Props) {
  const { colors } = useTheme();
  const id = `softShade${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" style={[styles.fill, { top: -spread, bottom: -spread, left: -spread, right: -spread }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={colors.abyss} stopOpacity={strength} />
            <Stop offset="0.55" stopColor={colors.abyss} stopOpacity={strength * 0.7} />
            <Stop offset="1" stopColor={colors.abyss} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute' },
});
