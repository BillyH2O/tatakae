import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSyncExternalStore } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { mixHex } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';
import { chronoLine } from '../running/ChronoParts';
import { focusCustomUri, subscribeFocusCustomUri } from '../sessionChrome';
import { TIME_RIFT_MAP_ID, type FocusMapId } from './maps';

/** Miniature of the abstract time décor: palette glow and a few clock rings. */
function TimeRiftArt() {
  const { palette } = useTheme();
  const line = chronoLine(palette);
  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[mixHex(palette.bg, palette.primary, 0.35), palette.bg, palette.abyss]}
        style={StyleSheet.absoluteFill}
      />
      <Svg width="100%" height="100%" viewBox="0 0 100 64" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Circle cx={50} cy={32} r={34} fill={palette.primaryBright} opacity={0.12} />
        <Circle cx={50} cy={32} r={20} stroke={palette.primaryBright} strokeWidth={2.5} fill="none" opacity={0.9} />
        <Circle cx={50} cy={32} r={27} stroke={line} strokeWidth={0.8} fill="none" opacity={0.6} />
        <Circle cx={50} cy={32} r={42} stroke={line} strokeWidth={0.6} strokeDasharray="1.5 4" fill="none" opacity={0.5} />
        <Path d="M 82 10 Q 82 14 86 14 Q 82 14 82 18 Q 82 14 78 14 Q 82 14 82 10 Z" fill={line} />
        <Path d="M 16 48 Q 16 51 19 51 Q 16 51 16 54 Q 16 51 13 51 Q 16 51 16 48 Z" fill={palette.text} opacity={0.8} />
      </Svg>
    </View>
  );
}

/** Backdrop art for a focus map: the drawn time décor or the user's own photo. */
export function MapArt({ id, style }: { id: FocusMapId; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const uri = useSyncExternalStore(subscribeFocusCustomUri, focusCustomUri, focusCustomUri);
  return (
    <View style={[styles.frame, style]} pointerEvents="none">
      {id === TIME_RIFT_MAP_ID ? (
        <TimeRiftArt />
      ) : uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.empty, { backgroundColor: colors.cell }]}>
          <MaterialCommunityIcons name="image-plus" size={20} color={colors.textMuted} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  empty: { alignItems: 'center', justifyContent: 'center' },
});
