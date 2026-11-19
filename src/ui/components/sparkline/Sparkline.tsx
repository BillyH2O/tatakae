import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useEffect, useId, useMemo, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { colors } from '../../theme/tokens';
import { areaPath, layoutSparkline, smoothPath } from './geometry';

/** `ready` draws `values`; the others replace the curve with a quiet placeholder. */
export type SparklineStatus = 'ready' | 'loading' | 'error' | 'unavailable' | 'denied';

export const SPARKLINE_WIDTH = 112;
export const SPARKLINE_HEIGHT = 50;

const STROKE = 2;
const PADDING = 7; // room for the marker halo
const FADE_MS = 220;

const STATUS_ICON = {
  error: 'alert-circle-outline',
  unavailable: 'cellphone-off',
  denied: 'lock-outline',
} as const;

interface Props {
  /** One value per interval, oldest first; null = not recorded. */
  values: readonly (number | null)[];
  /** Performance color: stroke, marker and gradient. */
  color: string;
  status?: SparklineStatus;
  width?: number;
  height?: number;
  /** Join measurements across days with nothing to measure (quests); default breaks the line. */
  connectGaps?: boolean;
}

/**
 * Compact trend curve for statistic cards: transparent, no axes, smooth monotone line, soft gradient,
 * and a marker on the latest measurement. One measurement is a dot, constant data a flat line, gaps
 * break the line. Layout is memoized; the only animation is one short fade-in (skipped with reduced motion).
 */
function SparklineBase({
  values,
  color,
  status = 'ready',
  width = SPARKLINE_WIDTH,
  height = SPARKLINE_HEIGHT,
  connectGaps = false,
}: Props) {
  const gradientId = `spark${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0));

  const layout = useMemo(
    () => layoutSparkline(values, width, height, PADDING, connectGaps),
    [values, width, height, connectGaps],
  );
  const paths = useMemo(
    () =>
      layout.segments.map((segment) => ({
        line: smoothPath(segment),
        area: areaPath(segment, height - PADDING / 2),
      })),
    [layout, height],
  );

  useEffect(() => {
    if (status !== 'ready' || reducedMotion) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0);
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: FADE_MS,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [status, reducedMotion, opacity]);

  const box = { width, height };
  const baseline = (
    <Line
      x1={PADDING}
      x2={width - PADDING}
      y1={height / 2}
      y2={height / 2}
      stroke={colors.textFaint}
      strokeWidth={1}
      strokeDasharray="3 5"
      strokeLinecap="round"
      opacity={status === 'loading' ? 0.35 : 0.55}
    />
  );

  if (status !== 'ready' || layout.kind === 'empty') {
    const icon = status === 'ready' || status === 'loading' ? null : STATUS_ICON[status];
    return (
      <View style={[styles.box, box]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {icon ? null : (
          <Svg width={width} height={height}>
            {baseline}
          </Svg>
        )}
        {icon ? (
          <View style={styles.iconLayer}>
            <MaterialCommunityIcons name={icon} size={20} color={colors.textMuted} />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <Animated.View
      style={[styles.box, box, { opacity }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.2} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {layout.kind === 'line'
          ? paths.map((path, index) => <Path key={`area${index}`} d={path.area} fill={`url(#${gradientId})`} />)
          : null}
        {paths.map((path, index) => (
          <Path
            key={`glow${index}`}
            d={path.line}
            stroke={color}
            strokeWidth={STROKE + 3}
            strokeOpacity={0.14}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
        {paths.map((path, index) => (
          <Path
            key={`line${index}`}
            d={path.line}
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
        {layout.dots.map((dot, index) => (
          <Circle key={`dot${index}`} cx={dot.x} cy={dot.y} r={1.75} fill={color} />
        ))}
        {layout.marker ? (
          <>
            <Circle cx={layout.marker.x} cy={layout.marker.y} r={6} fill={color} fillOpacity={0.18} />
            <Circle
              cx={layout.marker.x}
              cy={layout.marker.y}
              r={3.5}
              fill={color}
              stroke={colors.nightRaised}
              strokeWidth={1.5}
            />
          </>
        ) : null}
      </Svg>
    </Animated.View>
  );
}

export const Sparkline = memo(SparklineBase);

const styles = StyleSheet.create({
  box: { backgroundColor: 'transparent' },
  iconLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
