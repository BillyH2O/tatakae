import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Polygon } from "react-native-svg";

import type { DisciplineAxis, DisciplineAxisId } from "../../domain/discipline";
import { en } from "../../i18n/en";
import { withAlpha } from "../theme/color";
import { useTheme } from "../theme/ThemeProvider";
import type { IconName } from "./HabitBadge";

const VIEW = 240;
const CENTER = VIEW / 2;
const RADIUS = 76;
/** Compact (Home corner): no icons around, so the shape fills the whole box. */
const COMPACT_RADIUS = 108;
const LABEL_RADIUS = RADIUS + 24;
const RINGS = [0.25, 0.5, 0.75, 1] as const;
/** Icon and touch circle at the tips; smaller when the chart sits beside its rows. */
const tipSizes = (size: number) =>
  size < 200 ? { icon: 16, hit: 32 } : { icon: 20, hit: 40 };

/** One icon per axis, at the tip on the radar and in front of each row. */
export const DISCIPLINE_ICONS: Record<DisciplineAxisId, IconName> = {
  focus: "timer-outline",
  habits: "repeat",
  missions: "sword-cross",
  regularity: "calendar-check",
  followThrough: "flag-checkered",
};

type Point = { x: number; y: number };

const at = (index: number, count: number, radius: number): Point => {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  return {
    x: CENTER + Math.cos(angle) * radius,
    y: CENTER + Math.sin(angle) * radius,
  };
};

const asPoints = (points: readonly Point[]) =>
  points.map((p) => `${p.x},${p.y}`).join(" ");

/**
 * Pure helper (tested): vertices of the current and previous windows. An axis without data has no
 * vertex (never a fake 0); a polygon needs at least three vertices.
 */
export function disciplineRadarShape(
  axes: readonly Pick<DisciplineAxis, "value" | "previous">[],
  radius: number = RADIUS,
) {
  const vertices = (
    pick: (axis: Pick<DisciplineAxis, "value" | "previous">) => number | null,
  ) =>
    axes.flatMap((axis, index) => {
      const value = pick(axis);
      return value === null
        ? []
        : [
            {
              index,
              ...at(index, axes.length, (Math.min(100, value) / 100) * radius),
            },
          ];
    });
  const current = vertices((axis) => axis.value);
  const previous = vertices((axis) => axis.previous);
  return {
    current,
    previous,
    currentPolygon: current.length >= 3 ? asPoints(current) : null,
    previousPolygon: previous.length >= 3 ? asPoints(previous) : null,
  };
}

interface Props {
  axes: readonly DisciplineAxis[];
  selected: DisciplineAxisId | null;
  onSelect: (axis: DisciplineAxisId) => void;
  size?: number;
  /**
   * Small version drawn over the Home art: no axis icons (they crowd a small chart), a dark backdrop
   * and a brighter grid so the shape reads on any illustration. Tapping anywhere calls `onPress`.
   */
  compact?: boolean;
  onPress?: () => void;
  /** The shape's colour; the realm's accent by default (red / green on the onboarding's before / after). */
  color?: string;
}

/** Discipline on a pentagon: solid shape for the last 14 days, dashed outline for the 14 before. Icons mark the axes. */
export function DisciplineRadar({
  axes,
  selected,
  onSelect,
  size = 230,
  compact = false,
  onPress,
  color,
}: Props) {
  const tips = tipSizes(size);
  const { colors: theme } = useTheme();
  const accent = color ?? theme.secondary;
  const count = axes.length;
  const radius = compact ? COMPACT_RADIUS : RADIUS;
  const shape = disciplineRadarShape(axes, radius);
  const gridStroke = compact ? withAlpha(theme.text, 0.28) : theme.border;
  const spokeStroke = compact ? withAlpha(theme.text, 0.2) : theme.cellBorder;
  // Thicker lines in the compact chart: its viewBox is scaled down about half.
  const line = compact ? 2 : 1;

  const chart = (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW} ${VIEW}`}>
      <Polygon
        points={asPoints(axes.map((_, index) => at(index, count, radius)))}
        fill={
          compact ? withAlpha(theme.bg, 0.62) : withAlpha(theme.selected, 0.3)
        }
        stroke={compact ? withAlpha(theme.text, 0.35) : "none"}
        strokeWidth={line}
      />
      {RINGS.map((ring) => (
        <Polygon
          key={ring}
          points={asPoints(
            axes.map((_, index) => at(index, count, radius * ring)),
          )}
          fill="none"
          stroke={gridStroke}
          strokeWidth={line}
        />
      ))}
      {axes.map((axis, index) => {
        const end = at(index, count, radius);
        return (
          <Line
            key={axis.axis}
            x1={CENTER}
            y1={CENTER}
            x2={end.x}
            y2={end.y}
            stroke={spokeStroke}
            strokeWidth={line}
          />
        );
      })}
      {shape.previousPolygon ? (
        <Polygon
          points={shape.previousPolygon}
          fill="none"
          stroke={theme.textMuted}
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />
      ) : null}
      {shape.currentPolygon ? (
        <>
          <Polygon
            points={shape.currentPolygon}
            fill="none"
            stroke={accent}
            strokeOpacity={0.25}
            strokeWidth={8}
            strokeLinejoin="round"
          />
          <Polygon
            points={shape.currentPolygon}
            fill={accent}
            fillOpacity={compact ? 0.75 : 0.65}
            stroke={accent}
            strokeWidth={compact ? 4 : 2}
            strokeLinejoin="round"
          />
        </>
      ) : null}
      {shape.current.map((vertex) => {
        const isSelected = axes[vertex.index]?.axis === selected;
        return (
          <Circle
            key={vertex.index}
            cx={vertex.x}
            cy={vertex.y}
            r={compact ? 7 : isSelected ? 5 : 3.5}
            fill={theme.text}
          />
        );
      })}
    </Svg>
  );

  if (compact) {
    return (
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={en.discipline.chartA11y}
        style={[styles.box, { width: size }]}
      >
        {chart}
      </Pressable>
    );
  }

  return (
    <View
      style={[styles.box, { width: size }]}
      accessibilityLabel={en.discipline.chartA11y}
    >
      {chart}
      {axes.map((axis, index) => {
        const label = at(index, count, LABEL_RADIUS);
        const isSelected = selected === axis.axis;
        const missing = axis.value === null;
        return (
          <Pressable
            key={axis.axis}
            accessibilityRole="button"
            aria-selected={isSelected}
            accessibilityLabel={en.discipline.axes[axis.axis]}
            onPress={() => onSelect(axis.axis)}
            style={[
              styles.hit,
              hitBox(tips.hit),
              {
                left: `${(label.x / VIEW) * 100}%`,
                top: `${(label.y / VIEW) * 100}%`,
              },
              isSelected && {
                backgroundColor: withAlpha(accent, 0.18),
                borderColor: accent,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={DISCIPLINE_ICONS[axis.axis]}
              size={tips.icon}
              color={
                missing ? theme.textFaint : isSelected ? theme.text : accent
              }
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const hitBox = (hit: number) => ({
  width: hit,
  height: hit,
  marginLeft: -hit / 2,
  marginTop: -hit / 2,
  borderRadius: hit / 2,
});

const styles = StyleSheet.create({
  box: { aspectRatio: 1, alignSelf: "center" },
  hit: {
    position: "absolute",
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
});
