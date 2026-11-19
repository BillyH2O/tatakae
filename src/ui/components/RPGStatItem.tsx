import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';

import { withAlpha } from '../theme/color';
import { colors, rpg, rpgFont, rpgType, space, touch } from '../theme/tokens';

const ICON = 28;

export interface RPGStatItemProps {
  title: string;
  value: string;
  icon: ReactNode;
  accentColor: string;
  showNotification?: boolean;
  showDivider?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

interface IconProps {
  color: string;
  highlight: string;
}

/** Fantasy parchment. Gold on the daily-quests row. */
export function RpgScrollIcon({ color, highlight }: IconProps) {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 48 48">
      <Path
        d="M13 14h22c1.5 0 2.6 1.1 2.6 2.4v14.6c0 2.5-1.7 4.4-3.8 5.3-2.3 1-4.8 1.2-7.4.4-2.5-.7-4.3-.2-6.4.9-1.9 1-4 .4-5.2-.7-1.1-.9-1.8-2.2-1.8-3.6V16.4c0-1.3 1.1-2.4 2.4-2.4z"
        stroke={color}
        strokeWidth={3.4}
        fill="none"
        opacity={0.28}
      />
      <Path
        d="M13 14h22c1.5 0 2.6 1.1 2.6 2.4v14.6c0 2.5-1.7 4.4-3.8 5.3-2.3 1-4.8 1.2-7.4.4-2.5-.7-4.3-.2-6.4.9-1.9 1-4 .4-5.2-.7-1.1-.9-1.8-2.2-1.8-3.6V16.4c0-1.3 1.1-2.4 2.4-2.4z"
        fill={color}
        fillOpacity={0.16}
        stroke={color}
        strokeWidth={1.3}
      />
      <Path d="M15.5 12.4c.5-2.5 2.6-3.8 5.6-3.8h13c2.8 0 4.6.9 5.4 2.8" stroke={highlight} strokeWidth={1.15} fill="none" strokeLinecap="round" />
      <Path d="M10.5 14.2h27" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={10.6} cy={14.2} r={2.15} fill={highlight} />
      <Circle cx={37.4} cy={14.2} r={2.15} fill={highlight} />
      <Path d="M17.5 20h13M17.5 24h9.5M17.5 28h12" stroke={highlight} strokeWidth={1.05} strokeLinecap="round" />
      <Path d="M16 35c2.4 1.7 5 2.4 8.4 2 3.3-.4 5.8.2 8.6 1.9" stroke={highlight} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <Circle cx={33.2} cy={30.2} r={2.15} fill={color} stroke={highlight} strokeWidth={0.7} />
    </Svg>
  );
}

/** Fantasy hourglass. Cyan on the daily-focus row. */
export function RpgHourglassIcon({ color, highlight }: IconProps) {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 48 48">
      <Path d="M15 11 L33 11 L25.2 23.4 L33 37 L15 37 L22.8 23.4 Z" stroke={color} strokeWidth={3.6} fill="none" opacity={0.28} />
      <Path d="M12 10h24" stroke={highlight} strokeWidth={1.7} strokeLinecap="square" />
      <Path d="M12 38h24" stroke={highlight} strokeWidth={1.7} strokeLinecap="square" />
      <Path
        d="M15 11 L33 11 L25.2 23.4 L33 37 L15 37 L22.8 23.4 Z"
        fill={color}
        fillOpacity={0.12}
        stroke={color}
        strokeWidth={1.3}
        strokeLinejoin="miter"
      />
      <Path d="M18.2 13.4 L29.8 13.4 L24.6 21.6 L29.8 34.6 L18.2 34.6 L23.4 21.6 Z" stroke={highlight} strokeWidth={0.55} fill="none" opacity={0.7} />
      <Path d="M21.2 13.6 L26.8 13.6 L24 18.4 Z" fill={highlight} opacity={0.4} />
      <Path d="M24 19.2 V25" stroke={highlight} strokeWidth={0.85} />
      <Path d="M18.6 35.2 L29.4 35.2 L24 27.2 Z" fill={highlight} opacity={0.9} />
      <Path d="M14 10.2 V12.4 M34 10.2 V12.4 M14 35.6 V37.8 M34 35.6 V37.8" stroke={highlight} strokeWidth={1.1} />
    </Svg>
  );
}

/** Flame for habit streak. */
export function RpgFlameIcon({ color, highlight }: IconProps) {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 48 48">
      <Path
        d="M24 6c-2 8-8 12-8 20a8 8 0 1 0 16 0c0-6-4-10-6-16 2 4 6 6 8 10 2-6 0-12-4-18-2 2-4 4-6 4z"
        stroke={color}
        strokeWidth={2.8}
        fill={color}
        fillOpacity={0.18}
        strokeLinejoin="round"
      />
      <Path
        d="M24 22c-1.5 4-4 6-4 10a4 4 0 1 0 8 0c0-3-2-5-3-8 1 2 2 3 3 5 1-3 0-6-2-9-1 1-2 2-3 2z"
        fill={highlight}
        fillOpacity={0.85}
      />
    </Svg>
  );
}

/** Chamfered handset. Violet on the screen-time row. */
export function RpgPhoneIcon({ color, highlight }: IconProps) {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 48 48">
      <Path d="M18 7h12l3 3v28l-3 3H18l-3-3V10z" stroke={color} strokeWidth={3.6} fill="none" opacity={0.28} />
      <Path
        d="M18 7h12l3 3v28l-3 3H18l-3-3V10z"
        fill={color}
        fillOpacity={0.12}
        stroke={color}
        strokeWidth={1.3}
        strokeLinejoin="miter"
      />
      <Path d="M19 13h10v20H19z" stroke={highlight} strokeWidth={0.8} fill={highlight} fillOpacity={0.08} />
      <Path d="M21 10h6" stroke={highlight} strokeWidth={1.15} strokeLinecap="round" />
      <Path d="M21.5 36.2h5" stroke={highlight} strokeWidth={1.25} strokeLinecap="round" />
      <Path d="M22 18.2h4M22 21.6h4M22 25h3" stroke={highlight} strokeWidth={0.75} strokeLinecap="round" opacity={0.75} />
    </Svg>
  );
}

function Chevron({ color }: { color: string }) {
  return (
    <Svg width={10} height={14} viewBox="0 0 14 20">
      <Path d="M3 2.5 L11 10 L3 17.5" stroke={color} strokeWidth={1.2} fill="none" strokeLinejoin="miter" />
    </Svg>
  );
}

function StatDivider({ color }: { color: string }) {
  return (
    <View style={styles.divider} pointerEvents="none">
      <View style={[styles.rule, { backgroundColor: color, boxShadow: `0 0 6px ${color}` }]} />
      <View style={styles.gem}>
        <Svg width={6} height={6} viewBox="0 0 8 8">
          <Polygon points="4,0 8,4 4,8 0,4" fill={color} />
          <Polygon points="4,1.4 6.1,4 4,6.6 1.9,4" fill={rpg.luminous} fillOpacity={0.7} />
        </Svg>
      </View>
    </View>
  );
}

/** One floating RPG HUD row: icon, label, value, chevron, and a luminous divider. */
export function RPGStatItem({
  title,
  value,
  icon,
  accentColor,
  showNotification,
  showDivider = true,
  onPress,
  accessibilityLabel,
}: RPGStatItemProps) {
  const label = accessibilityLabel ?? `${title}: ${value}`;
  const body = (
    <>
      <View style={styles.row}>
        <View style={styles.iconWrap}>
          {icon}
          {showNotification ? <View style={styles.dot} /> : null}
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: accentColor }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {value}
          </Text>
        </View>
        <Chevron color={accentColor} />
      </View>
      {showDivider ? <StatDivider color={accentColor} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityRole="text" accessibilityLabel={label} style={styles.hit}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.hit, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { minHeight: touch.min },
  pressed: { opacity: 0.72 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36, paddingRight: 2 },
  iconWrap: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: 0,
    right: -1,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: rpg.alert,
    boxShadow: `0 0 4px ${withAlpha(colors.danger, 0.9)}`,
  },
  copy: { flex: 1, justifyContent: 'center' },
  title: { ...rpgType.statLabel, fontFamily: rpgFont.hud },
  value: { ...rpgType.statValue, color: rpg.luminous, fontFamily: rpgFont.hud, fontVariant: ['tabular-nums'] },
  divider: { height: 8, justifyContent: 'center' },
  rule: { height: 1, opacity: 0.9 },
  gem: { position: 'absolute', left: '50%', marginLeft: -3 },
});
