import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';

import { playUiEffect } from '../audio/playUiEffect';
import { useTheme } from '../theme/ThemeProvider';
import {
  rpgFont,
  trainingCardCopyVeil,
  trainingCardGlow,
  trainingCardWash,
  trainingIconColor,
  trainingIconGlow,
  trainingOrnamentColor,
  trainingUi,
} from '../theme/tokens';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const RADIUS = 12;
const CORNER = 38;
const BADGE = 64;
const ICON = 24;

export interface FeatureCardProps {
  title: string;
  subtitle: string;
  image: ImageSource;
  icon: IconName;
  featured?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
  /** Ornament, icon and halo color in place of the theme accent (banner lab). */
  accent?: string;
}

/** Illustrated training row: diamond mark, filigree corners, title, chevron. */
export function FeatureCard({
  title,
  subtitle,
  image,
  icon,
  featured,
  onPress,
  accessibilityLabel,
  disabled,
  accent,
}: FeatureCardProps) {
  const { colors: theme } = useTheme();
  const colors = accent ? { ...theme, secondary: accent } : theme;
  const wash = trainingCardWash(colors);
  const copyVeil = trainingCardCopyVeil(colors);
  const line = trainingOrnamentColor(colors);
  const iconTint = trainingIconColor(colors);
  const iconGlow = trainingIconGlow(colors);
  return (
    <View style={[styles.shell, { boxShadow: trainingCardGlow(colors, featured) }]}>
      <Pressable
        onPress={() => {
          if (disabled) return;
          playUiEffect('confirm');
          onPress();
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        aria-disabled={Boolean(disabled)}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: colors.nightRaised },
          pressed && !disabled && styles.pressed,
        ]}
      >
        <View style={styles.clip} pointerEvents="none">
          <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right" />
          <LinearGradient
            colors={[...wash.colors]}
            locations={[...wash.locations]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={[...copyVeil]}
            locations={[...trainingUi.copyVeil.locations]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.copyVeil}
          />
        </View>
        <View pointerEvents="none" style={[styles.frame, { borderColor: line }]} />
        <FrameCorners color={line} />
        <View style={styles.row}>
          <DiamondBadge name={icon} stroke={line} color={iconTint} glow={iconGlow} />
          <View style={styles.copy}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={2}>
              {subtitle}
            </Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={22}
            color={line}
            style={{ textShadowColor: iconGlow, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6 }}
          />
        </View>
      </Pressable>
    </View>
  );
}


function DiamondBadge({
  name,
  stroke,
  color,
  glow,
}: {
  name: IconName;
  stroke: string;
  color: string;
  glow: string;
}) {
  return (
    <View style={styles.badge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={BADGE} height={BADGE} viewBox="0 0 46 46" style={styles.diamond}>
        <Polygon
          points="23,3.5 42.5,23 23,42.5 3.5,23"
          fill="none"
          stroke={stroke}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </Svg>
      <MaterialCommunityIcons
        name={name}
        size={ICON}
        color={color}
        style={{ textShadowColor: glow, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6 }}
      />
    </View>
  );
}

/** Top-left knot. The other corners mirror this mark. */
function CornerFiligree({ color }: { color: string }) {
  return (
    <Svg width={CORNER} height={CORNER} viewBox="0 0 38 38">
      <Path
        d="M3 25 C3 11 9 3 25 3"
        stroke={color}
        strokeWidth={1.7}
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M8 20 C8 13 13 8 20 8"
        stroke={color}
        strokeWidth={1.15}
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M6.2 6.2 C8.8 3.2 13.4 3.8 14 7.6 C14.6 11.2 10.2 12.6 7.8 10.2 C6 8.4 6.6 6.6 8.4 6.1"
        stroke={color}
        strokeWidth={1.2}
        fill="none"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Filigree knots on the four corners of a card. */
export function FrameCorners({ color }: { color: string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.corner, styles.tl]}>
        <CornerFiligree color={color} />
      </View>
      <View style={[styles.corner, styles.tr, styles.flipX]}>
        <CornerFiligree color={color} />
      </View>
      <View style={[styles.corner, styles.bl, styles.flipY]}>
        <CornerFiligree color={color} />
      </View>
      <View style={[styles.corner, styles.br, styles.flipXY]}>
        <CornerFiligree color={color} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, borderRadius: RADIUS },
  card: {
    flex: 1,
    borderRadius: RADIUS,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  clip: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  copyVeil: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: trainingUi.copyVeil.width,
  },
  frame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: RADIUS,
    borderWidth: 1.25,
  },
  pressed: { opacity: 0.9 },
  corner: { position: 'absolute', width: CORNER, height: CORNER },
  tl: { top: 0, left: 0 },
  tr: { top: 0, right: 0 },
  bl: { bottom: 0, left: 0 },
  br: { bottom: 0, right: 0 },
  flipX: { transform: [{ scaleX: -1 }] },
  flipY: { transform: [{ scaleY: -1 }] },
  flipXY: { transform: [{ scaleX: -1 }, { scaleY: -1 }] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 12,
    gap: 12,
  },
  badge: {
    width: BADGE,
    height: BADGE,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diamond: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: BADGE,
    height: BADGE,
  },
  copy: { flex: 1, gap: 2 },
  title: { fontSize: 20, lineHeight: 24, fontFamily: rpgFont.display },
  subtitle: { fontSize: 13, lineHeight: 17, fontFamily: rpgFont.hud },
});
