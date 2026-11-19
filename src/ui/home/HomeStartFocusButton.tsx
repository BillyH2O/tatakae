import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { homeStage, rpg } from '../theme/tokens';
import { homeStyles } from './homeStyles';

type Props = {
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
  compact?: boolean;
};

/** Clear ice over the dock wash. Web blurs what sits behind the capsule. */
const webFrost: ViewStyle =
  Platform.OS === 'web'
    ? ({
        backdropFilter: 'blur(16px) saturate(1.45)',
        WebkitBackdropFilter: 'blur(16px) saturate(1.45)',
      } as ViewStyle)
    : {};

/** Home dock CTA drawn as a clear ice capsule: frost, a top glint, and a cool rim. */
export function HomeStartFocusButton({ label, hint, onPress, disabled, accessibilityLabel, compact }: Props) {
  const { colors } = useTheme();
  const essentiel = Boolean(hint);
  const [pressed, setPressed] = useState(false);
  const radius = essentiel ? homeStage.button.radius : 30;
  const ink = colors.text;

  return (
    <View
      style={[styles.glowShell, essentiel && styles.glowShellEssentiel, compact && styles.glowShellCompact]}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={[
          homeStyles.start,
          compact && homeStyles.startCompact,
          essentiel && homeStyles.startEssentiel,
          styles.surface,
          webFrost,
          {
            borderRadius: radius,
            borderColor: withAlpha('#F4FCFF', pressed ? 0.95 : 0.72),
            boxShadow: iceShadow(pressed),
          },
          disabled && homeStyles.disabled,
        ]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={frostColors(pressed)}
          locations={[0, 0.42, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
        <LinearGradient
          pointerEvents="none"
          colors={[withAlpha('#FFFFFF', pressed ? 0.7 : 0.5), withAlpha('#FFFFFF', 0)]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[styles.sheen, { borderTopLeftRadius: radius, borderTopRightRadius: radius }]}
        />
        <LinearGradient
          pointerEvents="none"
          colors={[withAlpha(rpg.ice, 0), withAlpha(rpg.iceLight, pressed ? 0.38 : 0.24)]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[styles.floor, { borderBottomLeftRadius: radius, borderBottomRightRadius: radius }]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.innerRim,
            { borderRadius: Math.max(0, radius - 3), borderColor: withAlpha('#FFFFFF', pressed ? 0.55 : 0.32) },
          ]}
        />
        <View pointerEvents="none" style={styles.glint} />
        {essentiel || !compact ? (
          <MaterialCommunityIcons name="play" size={essentiel ? homeStage.button.play : 22} color={ink} />
        ) : null}
        <View style={hint ? homeStyles.startCopy : undefined}>
          <Text
            style={[
              homeStyles.startLabel,
              (compact || hint) && homeStyles.startLabelPlain,
              hint && homeStyles.startEssentielTitle,
              styles.label,
              { color: ink, textShadowColor: withAlpha(colors.abyss, 0.7) },
            ]}
          >
            {label}
          </Text>
          {hint ? (
            <Text style={[homeStyles.startEssentielHint, { color: withAlpha(ink, 0.78) }]}>{hint}</Text>
          ) : null}
        </View>
        {compact && !hint ? <MaterialCommunityIcons name="arrow-right" size={20} color={ink} /> : null}
      </Pressable>
    </View>
  );
}

function frostColors(pressed: boolean): readonly [string, string, string] {
  return pressed
    ? [withAlpha('#FFFFFF', 0.42), withAlpha(rpg.iceLight, 0.24), withAlpha(rpg.ice, 0.14)]
    : [withAlpha('#FFFFFF', 0.26), withAlpha(rpg.iceLight, 0.14), withAlpha(rpg.ice, 0.07)];
}

function iceShadow(pressed: boolean): string {
  const glow = pressed ? 0.55 : 0.36;
  return `0 0 18px ${withAlpha(rpg.ice, glow)}, 0 10px 18px ${withAlpha('#03121E', 0.35)}`;
}

const styles = StyleSheet.create({
  glowShell: {
    overflow: 'visible',
    alignSelf: 'stretch',
  },
  glowShellEssentiel: {
    marginHorizontal: homeStage.button.marginHorizontal,
    marginBottom: homeStage.button.marginBottom,
  },
  glowShellCompact: { alignSelf: 'stretch' },
  surface: {
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '46%',
  },
  floor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '34%',
  },
  innerRim: {
    ...StyleSheet.absoluteFill,
    borderWidth: 1,
    margin: 3,
  },
  glint: {
    position: 'absolute',
    top: 7,
    left: '14%',
    right: '14%',
    height: 1,
    borderRadius: 1,
    backgroundColor: withAlpha('#FFFFFF', 0.82),
  },
  label: {
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
