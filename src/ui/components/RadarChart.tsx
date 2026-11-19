import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Polygon, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';

import type { RadarAxisId, RadarAxisResult } from '../../domain/radar';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radarAxisA11y, radarValueText } from './radarText';

const VIEW = 200;
const CENTER = VIEW / 2;
const RADIUS = 62;
const LABEL_RADIUS = RADIUS + 20;
const RINGS = [1 / 3, 2 / 3, 1] as const;
const HIT_SIZE = 44;
/** SVG text does not inherit the app font on web (it falls back to a serif). */
const FONT_FAMILY = Platform.OS === 'web' ? 'system-ui, -apple-system, Segoe UI, sans-serif' : undefined;

// Fixed layout: Strength top, Endurance right, Mental bottom, Consistency left.
const ANGLES: Record<RadarAxisId, number> = {
  strength: -Math.PI / 2,
  endurance: 0,
  mental: Math.PI / 2,
  consistency: Math.PI,
};
const AXIS_ORDER: readonly RadarAxisId[] = ['strength', 'endurance', 'mental', 'consistency'];

const point = (axis: RadarAxisId, radius: number) => ({
  x: CENTER + Math.cos(ANGLES[axis]) * radius,
  y: CENTER + Math.sin(ANGLES[axis]) * radius,
});

const diamond = (radius: number) =>
  AXIS_ORDER.map((axis) => {
    const p = point(axis, radius);
    return `${p.x},${p.y}`;
  }).join(' ');

/**
 * Pure helper (tested): the vertices actually drawn. An axis without enough data has no vertex;
 * the polygon needs at least three, otherwise only the points are drawn.
 */
export function radarVertices(axes: readonly RadarAxisResult[]) {
  return axes.flatMap((axis) =>
    axis.value === null ? [] : [{ axis: axis.axis, ...point(axis.axis, (Math.min(100, axis.value) / 100) * RADIUS) }],
  );
}

interface Props {
  axes: readonly RadarAxisResult[];
  selected: RadarAxisId | null;
  onSelect: (axis: RadarAxisId) => void;
  /** Drawn size in points. The stats screen uses the default. */
  size?: number;
  /** Home pins the chart on the right gutter; stats keeps it centered. */
  align?: 'center' | 'end';
  /** Scores drawn inside the chart. Stats lists them under it instead. */
  showValues?: boolean;
}

/** Four-axis radar on a diamond grid. The values and explanations are given as text by `RadarLegend`. */
export function RadarChart({ axes, selected, onSelect, size = 150, align = 'center', showValues = true }: Props) {
  const { colors: theme } = useTheme();
  const accent = theme.secondary;
  const vertices = radarVertices(axes);
  const polygon = vertices.length >= 3 ? vertices.map((vertex) => `${vertex.x},${vertex.y}`).join(' ') : null;

  return (
    <View
      style={[styles.box, { width: size, alignSelf: align === 'end' ? 'flex-end' : 'center' }]}
      accessibilityLabel={en.home.form.chartA11y}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW} ${VIEW}`}>
        <Defs>
          <RadialGradient id="radarFill" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={accent} stopOpacity={0.75} />
            <Stop offset="1" stopColor={accent} stopOpacity={0.6} />
          </RadialGradient>
        </Defs>
        <Polygon points={diamond(RADIUS)} fill={withAlpha(theme.selected, 0.35)} />
        {RINGS.map((ring) => (
          <Polygon key={ring} points={diamond(RADIUS * ring)} fill="none" stroke={theme.border} strokeWidth={1} />
        ))}
        {AXIS_ORDER.map((axis) => {
          const end = point(axis, RADIUS);
          return (
            <Line key={axis} x1={CENTER} y1={CENTER} x2={end.x} y2={end.y} stroke={theme.cellBorder} strokeWidth={1} />
          );
        })}
        {polygon ? <Polygon points={polygon} fill="url(#radarFill)" stroke={accent} strokeWidth={2} /> : null}
        {axes.map((axis) => {
          const label = point(axis.axis, LABEL_RADIUS);
          const vertex = vertices.find((candidate) => candidate.axis === axis.axis);
          const isSelected = selected === axis.axis;
          const valueLabel =
            axis.value === null ? null : point(axis.axis, (Math.min(100, axis.value) / 100) * RADIUS * 0.72);
          return (
            <G key={axis.axis}>
              <SvgText
                x={label.x}
                y={label.y + 5}
                fontSize={13}
                fontFamily={FONT_FAMILY}
                fontWeight={isSelected ? '700' : '600'}
                textAnchor="middle"
                fill={isSelected ? theme.text : theme.textMuted}
              >
                {en.home.form.axesShort[axis.axis]}
              </SvgText>
              {showValues && valueLabel ? (
                <SvgText
                  x={valueLabel.x}
                  y={valueLabel.y + 4}
                  fontSize={12}
                  fontFamily={FONT_FAMILY}
                  fontWeight="700"
                  textAnchor="middle"
                  fill={isSelected ? accent : theme.text}
                >
                  {radarValueText(axis)}
                </SvgText>
              ) : null}
              {vertex ? (
                <>
                  <Circle cx={vertex.x} cy={vertex.y} r={isSelected ? 9 : 7} fill={accent} opacity={0.25} />
                  <Circle cx={vertex.x} cy={vertex.y} r={isSelected ? 5 : 4} fill={isSelected ? accent : theme.text} />
                </>
              ) : null}
            </G>
          );
        })}
      </Svg>
      {axes.map((axis) => {
        const label = point(axis.axis, LABEL_RADIUS);
        return (
          <Pressable
            key={axis.axis}
            accessibilityRole="button"
            accessibilityLabel={radarAxisA11y(axis)}
            onPress={() => onSelect(axis.axis)}
            style={[styles.hit, { left: `${(label.x / VIEW) * 100}%`, top: `${(label.y / VIEW) * 100}%` }]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 150, aspectRatio: 1, alignSelf: 'center' },
  hit: { position: 'absolute', width: HIT_SIZE, height: HIT_SIZE, marginLeft: -HIT_SIZE / 2, marginTop: -HIT_SIZE / 2 },
});
