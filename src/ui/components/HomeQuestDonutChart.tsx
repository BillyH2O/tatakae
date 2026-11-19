import { type Href, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PieChart, type pieDataItem } from 'react-native-gifted-charts';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';

import type { DailyQuestProgress } from '../../domain/quests';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { colors, space, type } from '../theme/tokens';

const SIZE = 132;
const OUTER_R = 54;
const OUTER_STROKE = 10;
const INNER_R = 38;
const INNER_STROKE = 8;

function ringSlices(done: number, remaining: number, fill: string, track: string): pieDataItem[] {
  const total = done + remaining;
  if (total === 0) return [{ value: 1, color: track }];
  const slices: pieDataItem[] = [];
  if (done > 0) slices.push({ value: done, color: fill });
  if (remaining > 0) slices.push({ value: remaining, color: track });
  return slices;
}

function CompassBackdrop() {
  const { colors: theme } = useTheme();
  const c = SIZE / 2;
  const r = OUTER_R + 6;
  const tick = (angle: number, dist: number) => ({
    x: c + Math.cos(angle) * dist,
    y: c + Math.sin(angle) * dist,
  });
  const diamond = (angle: number) => {
    const p = tick(angle, r);
    const s = 4;
    return `${p.x},${p.y - s} ${p.x + s},${p.y} ${p.x},${p.y + s} ${p.x - s},${p.y}`;
  };
  const stroke = withAlpha(theme.actionBright, 0.22);
  const faint = withAlpha(theme.actionBright, 0.1);
  return (
    <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
      <Circle cx={c} cy={c} r={r} stroke={stroke} strokeWidth={1} fill="none" />
      <Line x1={c} y1={c - r} x2={c} y2={c + r} stroke={faint} strokeWidth={1} />
      <Line x1={c - r} y1={c} x2={c + r} y2={c} stroke={faint} strokeWidth={1} />
      <Polygon points={diamond(-Math.PI / 2)} fill={stroke} />
      <Polygon points={diamond(Math.PI / 2)} fill={stroke} />
      <Polygon points={diamond(0)} fill={stroke} />
      <Polygon points={diamond(Math.PI)} fill={stroke} />
    </Svg>
  );
}

function ProgressRing({
  radius,
  stroke,
  data,
}: {
  radius: number;
  stroke: number;
  data: pieDataItem[];
}) {
  return (
    <PieChart
      data={data}
      donut
      radius={radius}
      innerRadius={radius - stroke}
      isAnimated={false}
      innerCircleColor="transparent"
      strokeWidth={0}
    />
  );
}

function LegendChip({
  color,
  title,
  done,
  total,
  remaining,
}: {
  color: string;
  title: string;
  done: number;
  total: number;
  remaining: number;
}) {
  return (
    <View style={styles.legendChip}>
      <View style={styles.legendChipHead}>
        <View style={[styles.bullet, { backgroundColor: color }]} />
        <Text style={styles.legendTitle}>
          {title}{' '}
          <Text style={[styles.legendRatio, { color }]}>{en.home.questProgress.ratio(done, total)}</Text>
        </Text>
      </View>
      <Text style={styles.legendSub}>{en.home.questProgress.remaining(remaining)}</Text>
    </View>
  );
}

interface Props {
  progress: DailyQuestProgress;
}

/** Today's quests: twin radial rings with missions/habits legend on the right. */
export function HomeQuestDonutChart({ progress }: Props) {
  const router = useRouter();
  const { colors: theme } = useTheme();
  const track = withAlpha(theme.actionBright, 0.22);
  const missions = progress.missions;
  const habits = progress.habits;
  const doneTotal = missions.done + habits.done;
  const questTotal = missions.done + missions.remaining + habits.done + habits.remaining;

  const a11y = en.home.questProgress.cardA11y(
    doneTotal,
    questTotal,
    missions.done,
    missions.done + missions.remaining,
    habits.done,
    habits.done + habits.remaining,
  );

  return (
    <View style={styles.root} accessible accessibilityLabel={a11y}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {en.home.questProgress.title}
        </Text>
        <Pressable
          onPress={() => router.push('/quests' as Href)}
          hitSlop={10}
          style={styles.seeAll}
          accessibilityRole="button"
        >
          <Text style={[styles.seeAllText, { color: theme.actionBright }]}>{en.home.questProgress.seeAll}</Text>
          <MaterialCommunityIcons name="arrow-right" size={16} color={theme.actionBright} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={styles.chartBox}>
          <CompassBackdrop />
          <View style={styles.ringLayer}>
            <ProgressRing
              radius={OUTER_R}
              stroke={OUTER_STROKE}
              data={ringSlices(missions.done, missions.remaining, theme.barBright, track)}
            />
          </View>
          <View style={styles.ringLayer}>
            <ProgressRing
              radius={INNER_R}
              stroke={INNER_STROKE}
              data={ringSlices(habits.done, habits.remaining, theme.figure, track)}
            />
          </View>
          <View style={styles.center}>
            <Text style={styles.centerMain} maxFontSizeMultiplier={1.2}>
              {en.home.questProgress.center(doneTotal, questTotal)}
            </Text>
            <Text style={styles.centerSub}>{en.home.questProgress.completed}</Text>
          </View>
        </View>

        <View style={styles.aside}>
          <LegendChip
            color={theme.barBright}
            title={en.home.questProgress.missions}
            done={missions.done}
            total={missions.done + missions.remaining}
            remaining={missions.remaining}
          />
          <LegendChip
            color={theme.figure}
            title={en.home.questProgress.habits}
            done={habits.done}
            total={habits.done + habits.remaining}
            remaining={habits.remaining}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...type.h2, fontSize: 18, fontWeight: '700', color: colors.text },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { ...type.caption, color: colors.actionBright, fontWeight: '600' },
  body: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  chartBox: {
    width: SIZE,
    height: SIZE,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 0 },
  centerMain: { ...type.h2, fontSize: 22, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  centerSub: { ...type.caption, color: colors.textMuted, marginTop: -2 },
  aside: { flex: 1, minWidth: 0, justifyContent: 'center', gap: space.md },
  legendChip: { gap: 2 },
  legendChipHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bullet: { width: 10, height: 10, borderRadius: 5 },
  legendTitle: { ...type.caption, color: colors.text, fontWeight: '700', flexShrink: 1 },
  legendRatio: { color: colors.actionBright, fontWeight: '600' },
  legendSub: { ...type.caption, color: colors.textMuted, marginLeft: 18 },
});
