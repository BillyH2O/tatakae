import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { PRODUCT } from '../../config/product';
import type { IconName } from '../components/HabitBadge';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';

const GATE_ART = require('../../../assets/images/training/block.webp') as ImageSource;

/** The icon a seal shows on its card: its own, or the default seal icon. */
export function sealIconOf(family: { icon: string | null }): string {
  return family.icon ?? PRODUCT.blocker.defaultSealIcon;
}

/**
 * A round frame ringed by the block's progress (Forest's tree-in-a-pot idea). With `icon` it holds
 * the seal's own icon, white on an accent-lit tile while it seals and muted while open; without, the sealed
 * gate art (the big stage). `progress` null shows an idle, unlit ring.
 */
export function SealMedallion({
  size,
  progress,
  icon,
  dimmed,
}: {
  size: number;
  progress: number | null;
  /** MaterialCommunityIcons name shown in place of the gate art. */
  icon?: string;
  dimmed?: boolean;
}) {
  const { colors, palette } = useTheme();
  // Thin ring on small medallions (family cards), so the art keeps most of the circle.
  const stroke = size < 100 ? 3 : 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = progress === null ? 0 : Math.min(1, Math.max(0, progress));
  const inner = size - stroke * 4;
  const frame = { width: inner, height: inner, borderRadius: inner / 2, top: stroke * 2, left: stroke * 2 };
  return (
    <View style={{ width: size, height: size }} accessible={false}>
      {icon ? (
        <View
          style={[
            styles.tile,
            frame,
            dimmed
              ? { backgroundColor: withAlpha(colors.text, 0.06), borderColor: withAlpha(colors.text, 0.16) }
              : {
                  backgroundColor: withAlpha(palette.secondary, 0.18),
                  borderColor: withAlpha(palette.secondary, 0.5),
                  boxShadow: `0 0 14px ${withAlpha(palette.secondary, 0.45)}`,
                },
          ]}
        >
          <MaterialCommunityIcons
            name={icon as IconName}
            size={Math.round(inner * 0.52)}
            color={dimmed ? withAlpha(colors.text, 0.72) : colors.text}
          />
        </View>
      ) : (
        <View style={[styles.art, frame, dimmed && styles.dimmed]}>
          <Image source={GATE_ART} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '72%', top: '60%' }} />
        </View>
      )}
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={withAlpha(colors.text, 0.14)} strokeWidth={stroke} fill="none" />
        {clamped > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={palette.secondary}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - clamped)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'hidden' },
  dimmed: { opacity: 0.45 },
  tile: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
