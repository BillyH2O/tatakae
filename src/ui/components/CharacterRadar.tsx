import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { PRODUCT } from '../../config/product';
import { type CategoryStat, radarScaleMax } from '../../domain/categoryStats';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';

const VIEW = 240;
const CENTER = VIEW / 2;
const RADIUS = 82;
const ICON_RADIUS = RADIUS + 24;
/** Icon and touch circle at the tips; smaller when the chart sits beside its rows. */
const tipSizes = (size: number) => (size < 200 ? { icon: 16, hit: 32 } : { icon: 20, hit: 40 });

const angle = (index: number, count: number) => -Math.PI / 2 + (index * 2 * Math.PI) / count;

const at = (index: number, count: number, radius: number) => ({
  x: CENTER + Math.cos(angle(index, count)) * radius,
  y: CENTER + Math.sin(angle(index, count)) * radius,
});

const ring = (count: number, radius: number) =>
  Array.from({ length: count }, (_, index) => {
    const p = at(index, count, radius);
    return `${p.x},${p.y}`;
  }).join(' ');

/**
 * Pure helper (tested): polygon points of the current and previous levels on a shared scale.
 * A level-1 axis still gets a small radius so the shape never collapses to the centre.
 */
export function characterRadarShape(stats: readonly Pick<CategoryStat, 'level' | 'previousLevel'>[], scaleLevel?: number) {
  const max = radarScaleMax([...stats.map((stat) => stat.level), scaleLevel ?? 0]);
  const toRadius = (level: number) => (Math.min(level, max) / max) * RADIUS;
  const points = (pick: (stat: Pick<CategoryStat, 'level' | 'previousLevel'>) => number) =>
    stats.map((stat, index) => at(index, stats.length, toRadius(pick(stat))));
  const rings: number[] = [];
  for (let level = PRODUCT.categoryStats.ringStep; level <= max; level += PRODUCT.categoryStats.ringStep) {
    rings.push(level);
  }
  return {
    max,
    rings,
    current: points((stat) => stat.level),
    previous: points((stat) => stat.previousLevel),
  };
}

const asPoints = (points: readonly { x: number; y: number }[]) => points.map((p) => `${p.x},${p.y}`).join(' ');

interface Props {
  stats: readonly CategoryStat[];
  selected: string | null;
  onSelect: (categoryId: string) => void;
  size?: number;
  /** Keeps the outer ring at least this level, so two radars side by side share one scale. */
  scaleLevel?: number;
}

/** Character stats on an N-gon (8 categories → octagon). Category icons sit at the tips. */
export function CharacterRadar({ stats, selected, onSelect, size = 260, scaleLevel }: Props) {
  const tips = tipSizes(size);
  const { colors: theme } = useTheme();
  const accent = theme.secondary;
  const count = stats.length;
  const shape = characterRadarShape(stats, scaleLevel);
  const grew = stats.some((stat) => stat.level > stat.previousLevel);

  return (
    <View style={[styles.box, { width: size }]} accessibilityLabel={en.character.radarA11y}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW} ${VIEW}`}>
        <Defs>
          <RadialGradient id="characterFill" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={accent} stopOpacity={0.75} />
            <Stop offset="1" stopColor={accent} stopOpacity={0.6} />
          </RadialGradient>
        </Defs>
        <Polygon points={ring(count, RADIUS)} fill={withAlpha(theme.selected, 0.3)} />
        {shape.rings.map((level) => (
          <Polygon
            key={level}
            points={ring(count, (level / shape.max) * RADIUS)}
            fill="none"
            stroke={theme.border}
            strokeWidth={1}
          />
        ))}
        {stats.map((stat, index) => {
          const end = at(index, count, RADIUS);
          return <Line key={stat.categoryId} x1={CENTER} y1={CENTER} x2={end.x} y2={end.y} stroke={theme.cellBorder} strokeWidth={1} />;
        })}
        {grew ? (
          <Polygon
            points={asPoints(shape.previous)}
            fill="none"
            stroke={theme.textMuted}
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
        ) : null}
        {/* Glow: a wide faint stroke under the sharp one. */}
        <Polygon points={asPoints(shape.current)} fill="none" stroke={accent} strokeOpacity={0.25} strokeWidth={8} strokeLinejoin="round" />
        <Polygon points={asPoints(shape.current)} fill="url(#characterFill)" stroke={accent} strokeWidth={2} strokeLinejoin="round" />
        {stats.map((stat, index) => {
          const p = shape.current[index]!;
          const isSelected = selected === stat.categoryId;
          return (
            <Circle
              key={stat.categoryId}
              cx={p.x}
              cy={p.y}
              r={isSelected ? 5 : 3.5}
              fill={isSelected ? stat.color : theme.text}
            />
          );
        })}
      </Svg>
      {stats.map((stat, index) => {
        const tip = at(index, count, ICON_RADIUS);
        const isSelected = selected === stat.categoryId;
        return (
          <Pressable
            key={stat.categoryId}
            accessibilityRole="button"
            aria-selected={isSelected}
            accessibilityLabel={en.character.axisA11y(en.character.stats[stat.stat], stat.level, stat.name)}
            onPress={() => onSelect(stat.categoryId)}
            style={[
              styles.hit,
              hitBox(tips.hit),
              { left: `${(tip.x / VIEW) * 100}%`, top: `${(tip.y / VIEW) * 100}%` },
              isSelected && { backgroundColor: withAlpha(stat.color, 0.18), borderColor: stat.color },
            ]}
          >
            <MaterialCommunityIcons name={stat.icon as never} size={tips.icon} color={stat.color} />
          </Pressable>
        );
      })}
    </View>
  );
}

const hitBox = (hit: number) => ({ width: hit, height: hit, marginLeft: -hit / 2, marginTop: -hit / 2, borderRadius: hit / 2 });

const styles = StyleSheet.create({
  box: { aspectRatio: 1, alignSelf: 'center' },
  hit: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
