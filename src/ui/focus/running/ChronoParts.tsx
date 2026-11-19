import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { withAlpha } from '../../theme/color';
import type { Palette } from '../../theme/palettes';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont } from '../../theme/tokens';

/** Linework of the focus screen: the palette's secondary hue (no gold accent). */
export function chronoLine(palette: Palette): string {
  return palette.secondary;
}

/** Focus glows in the primary hue; a break switches the whole screen to the secondary one. */
export type ChronoTone = 'focus' | 'break';

/** Light of the arc, the halo and the digits for the tone. */
export function chronoGlow(palette: Palette, tone: ChronoTone): string {
  return tone === 'break' ? palette.secondary : palette.primaryBright;
}

const DIGIT_WIDTH = 0.7;
const COLON_WIDTH = 0.32;

/**
 * Big serif clock ("24:59"). Each character sits in a fixed-width cell so the face does not
 * jitter as the seconds tick (the display face has proportional figures).
 */
export function ChronoDigits({
  value,
  fontSize: largest,
  maxWidth,
  accessibilityLabel,
  dim = false,
  tone = 'focus',
}: {
  value: string;
  fontSize: number;
  /** Shrinks the face so longer values ("1:05:00") still fit. */
  maxWidth: number;
  accessibilityLabel: string;
  dim?: boolean;
  tone?: ChronoTone;
}) {
  const { palette, colors } = useTheme();
  const colons = value.split(':').length - 1;
  const units = (value.length - colons) * DIGIT_WIDTH + colons * COLON_WIDTH;
  const fontSize = Math.min(largest, maxWidth / units);
  const glowRadius = fontSize * 0.28;
  // Android clips a text shadow to its Text box: pad every cell by the glow radius and pull it
  // back with a negative margin, so the halo fades out instead of ending on a hard edge.
  const glowRoom = Math.ceil(glowRadius);
  return (
    <View style={styles.digits} accessible accessibilityRole="timer" accessibilityLabel={accessibilityLabel}>
      {value.split('').map((char, index) => {
        const colon = char === ':';
        return (
          <Text
            key={index}
            maxFontSizeMultiplier={1}
            style={[
              styles.digit,
              {
                width: fontSize * (colon ? COLON_WIDTH : DIGIT_WIDTH) + glowRoom * 2,
                padding: glowRoom,
                margin: -glowRoom,
                fontSize,
                lineHeight: fontSize * 1.18,
                color: dim ? colors.textMuted : colors.text,
                textShadowColor: withAlpha(chronoGlow(palette, tone), dim ? 0.2 : 0.75),
                textShadowRadius: glowRadius,
              },
              colon && styles.colon,
            ]}
          >
            {char}
          </Text>
        );
      })}
    </View>
  );
}

function Sparkle({ size, color }: { size: number; color: string }) {
  const m = size / 2;
  return (
    <Svg width={size} height={size}>
      <Path d={`M ${m} 0 Q ${m} ${m} ${size} ${m} Q ${m} ${m} ${m} ${size} Q ${m} ${m} 0 ${m} Q ${m} ${m} ${m} 0 Z`} fill={color} />
    </Svg>
  );
}

/** Thin rule with a star in the middle. Memoized: the running screen renders every second. */
export const StarDivider = memo(function StarDivider({ width = 150 }: { width?: number }) {
  const { palette } = useTheme();
  const line = chronoLine(palette);
  const rule = { backgroundColor: withAlpha(line, 0.55) };
  return (
    <View style={[styles.divider, { width }]}>
      <View style={[styles.rule, rule]} />
      <Sparkle size={14} color={line} />
      <View style={[styles.rule, rule]} />
    </View>
  );
});

/** Small-caps kicker between two rules: "— FOCUS SESSION —". Memoized like `StarDivider`. */
export const OrnamentLabel = memo(function OrnamentLabel({ label }: { label: string }) {
  const { palette } = useTheme();
  const line = chronoLine(palette);
  const rule = { backgroundColor: withAlpha(line, 0.5) };
  return (
    <View style={styles.ornament}>
      <View style={[styles.ornamentRule, rule]} />
      <Sparkle size={8} color={line} />
      <Text style={[styles.ornamentText, { color: line }]} numberOfLines={1}>
        {label}
      </Text>
      <Sparkle size={8} color={line} />
      <View style={[styles.ornamentRule, rule]} />
    </View>
  );
});

/** Row of small figures under the dial ("08:11 / FOCUSED"), split by thin rules. */
export function ChronoReadouts({ items }: { items: readonly { label: string; value: string }[] }) {
  const { palette, colors } = useTheme();
  const line = chronoLine(palette);
  return (
    <View style={[styles.readouts, { borderColor: withAlpha(line, 0.28), backgroundColor: withAlpha(palette.abyss, 0.45) }]}>
      {items.map((item, index) => (
        <View key={item.label} style={styles.readoutCell}>
          {index > 0 ? <View style={[styles.readoutRule, { backgroundColor: withAlpha(line, 0.3) }]} /> : null}
          <View style={styles.readout}>
            <Text style={[styles.readoutValue, { color: colors.figure }]} maxFontSizeMultiplier={1.2}>
              {item.value}
            </Text>
            <Text style={[styles.readoutLabel, { color: colors.textMuted }]}>{item.label}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  digits: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  digit: {
    fontFamily: rpgFont.button,
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 0 },
    includeFontPadding: false,
  },
  colon: { transform: [{ translateY: -3 }] },
  readouts: { flexDirection: 'row', alignItems: 'stretch', borderWidth: 1, borderRadius: 14, paddingVertical: 12 },
  readoutCell: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  readoutRule: { width: 1, alignSelf: 'stretch', marginVertical: 4 },
  readout: { flex: 1, alignItems: 'center', gap: 2 },
  readoutValue: { fontFamily: rpgFont.button, fontSize: 17, lineHeight: 22, fontVariant: ['tabular-nums'] },
  readoutLabel: { fontFamily: rpgFont.hud, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  ornament: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'stretch', justifyContent: 'center' },
  ornamentRule: { flexShrink: 1, width: 44, minWidth: 12, height: StyleSheet.hairlineWidth * 2 },
  ornamentText: {
    fontFamily: rpgFont.button,
    fontSize: 13,
    letterSpacing: 2.4,
    textTransform: 'uppercase',
  },
});
