import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { usePomodoroTheme } from '../../theme/pomodoroTheme';

/** Thin horizontal rule with a center diamond, as on the reference setup screen. */
export function RpgDivider() {
  const { colors } = usePomodoroTheme();
  return (
    <View style={styles.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.line, { backgroundColor: colors.border }]} />
      <View style={styles.gem}>
        <Svg width={8} height={8} viewBox="0 0 8 8">
          <Polygon points="4,0 8,4 4,8 0,4" fill={colors.border} />
          <Polygon points="4,1.2 6.2,4 4,6.8 1.8,4" fill={colors.paleCyan} fillOpacity={0.5} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 14, justifyContent: 'center', marginVertical: 4 },
  line: { height: 1, opacity: 0.85 },
  gem: { position: 'absolute', left: '50%', marginLeft: -4 },
});
