import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { TatakaeScreenTimeView } from '../../../modules/tatakae-blocking';
import { PRODUCT } from '../../config/product';
import { categoryOf, SCREEN_TIME_CATEGORIES, type ScreenTimeCategory } from '../../domain/screenTime';
import { hasAnyFocus, type PeriodRange } from '../../domain/stats';
import { startOfLocalDay, startOfNextLocalDay } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { type ScreenTimeAppShare, useScreenTimeSource, useScreenTimeStats } from '../../hooks/useScreenTime';
import { en, formatDuration } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { requestScreenTimePermission, setAppScreenTimeCategory } from '../../services/screenTimeService';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, touch, type } from '../theme/tokens';
import { BarChart } from './BarChart';
import { Button } from './Button';
import { FilterChips } from './FilterChips';
import { Panel } from './Panel';
import { StatsSummaryMetricCard } from './StatsSummaryMetricCard';

interface Props {
  today: LocalDate;
  range: PeriodRange;
  periodLabel: string;
}

const REPORT_HEIGHT = 720;
const copy = en.stats.screenTime;

export const categoryLabel = (category: ScreenTimeCategory): string => copy.categories[category];

/** One stable color per category, from the theme's category hues. */
function useCategoryColor(): (category: ScreenTimeCategory) => string {
  const { colors } = useTheme();
  return (category) => colors.category[SCREEN_TIME_CATEGORIES.indexOf(category) % colors.category.length] ?? colors.bar;
}

/**
 * Screen tab of Statistics. Android: measured screen time per day, per category and per app, with
 * the app's category editable. iOS: the report drawn by iOS (the minutes never reach the app).
 * Anywhere else, or without permission, it says so instead of showing a made-up 0.
 */
export function StatsScreenTimeMode({ today, range, periodLabel }: Props) {
  const source = useScreenTimeSource();
  const text = useText();

  if (source === undefined) return <Text style={text.caption}>{en.stats.loading}</Text>;
  if (source.kind === 'measured') return <MeasuredScreenTime today={today} range={range} periodLabel={periodLabel} />;
  if (source.kind === 'systemReport') return <IosReport range={range} today={today} />;
  if (source.kind === 'needsPermission') {
    const usage = source.permission === 'usageAccess';
    return (
      <Panel variant="cell" style={styles.cell}>
        <Text style={text.title} accessibilityRole="header">
          {usage ? copy.permission.usageAccessTitle : copy.permission.screenTimeTitle}
        </Text>
        <Text style={text.body}>{usage ? copy.permission.usageAccessBody : copy.permission.screenTimeBody}</Text>
        <Button label={copy.permission.allow} onPress={() => void requestScreenTimePermission(source.permission)} />
      </Panel>
    );
  }
  return (
    <Panel variant="cell" style={styles.cell}>
      <Text style={text.body}>{copy.unavailable}</Text>
    </Panel>
  );
}

function MeasuredScreenTime({ today, range, periodLabel }: Props) {
  const db = useDb();
  const text = useText();
  const colorOf = useCategoryColor();
  const [category, setCategory] = useState<ScreenTimeCategory | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<ScreenTimeAppShare | null>(null);
  const stats = useScreenTimeStats(range, today, category);

  const filters = useMemo(() => {
    const present = (stats?.categories ?? []).map((share) => share.key);
    if (category !== null && !present.includes(category)) present.push(category);
    return [
      { value: 'all' as const, label: copy.allCategories },
      ...present.map((key) => ({ value: key, label: categoryLabel(key) })),
    ];
  }, [stats?.categories, category]);

  if (!stats) return <Text style={text.caption}>{en.stats.loading}</Text>;

  const top = stats.categories[0];
  const apps = showAll ? stats.apps : stats.apps.slice(0, PRODUCT.screenTime.topApps);
  const totalLabel = category === null ? copy.total : categoryLabel(category);

  return (
    <View style={styles.stack}>
      <View style={styles.metrics}>
        <StatsSummaryMetricCard
          label={totalLabel}
          value={formatDuration(stats.totalSec)}
          spark={stats.spark}
          sparkStatus={stats.spark ? 'ready' : 'unavailable'}
          showChange={stats.spark !== null}
          hint={copy.totalInfo}
        />
        <StatsSummaryMetricCard
          label={copy.average}
          value={stats.averageSec === null ? en.stats.tiles.none : formatDuration(stats.averageSec)}
          spark={null}
          sparkStatus="unavailable"
          showChange={false}
          hint={copy.averageInfo}
        />
        <StatsSummaryMetricCard
          label={copy.topCategory}
          value={top ? categoryLabel(top.key) : en.stats.tiles.none}
          spark={null}
          sparkStatus="unavailable"
          showChange={false}
          note={top ? formatDuration(top.sec) : undefined}
          hint={copy.topCategoryInfo}
        />
      </View>

      <FilterChips
        options={filters}
        value={category ?? 'all'}
        onChange={(value) => setCategory(value === 'all' ? null : value)}
        accessibilityLabel={copy.filterA11y}
        layout="scroll"
        size="compact"
      />

      <Panel variant="cell" style={styles.cell}>
        <Text style={text.title} accessibilityRole="header">
          {en.stats.histogram.title}
        </Text>
        <BarChart bars={stats.bars} today={today} />
        {hasAnyFocus(stats.bars) ? null : <Text style={text.body}>{copy.perDayEmpty}</Text>}
      </Panel>

      <Panel variant="cell" style={styles.cell}>
        <View style={styles.head}>
          <Text style={text.title} accessibilityRole="header">
            {copy.byCategory}
          </Text>
          <Text style={text.caption}>{periodLabel}</Text>
        </View>
        {stats.categories.length === 0 ? (
          <Text style={text.body}>{copy.perDayEmpty}</Text>
        ) : (
          <>
            <Text style={text.caption}>{copy.byCategoryHint}</Text>
            <View style={styles.list}>
              {stats.categories.map((share) => (
                <ShareRow
                  key={share.key}
                  name={categoryLabel(share.key)}
                  sec={share.sec}
                  ratio={share.ratio}
                  color={colorOf(share.key)}
                  selected={category === share.key}
                  onPress={() => setCategory(category === share.key ? null : share.key)}
                  a11y={en.home.categories.rowA11y(categoryLabel(share.key), formatDuration(share.sec))}
                />
              ))}
            </View>
          </>
        )}
      </Panel>

      <Panel variant="cell" style={styles.cell}>
        <Text style={text.title} accessibilityRole="header">
          {category === null ? copy.apps : `${copy.apps} · ${categoryLabel(category)}`}
        </Text>
        {stats.apps.length === 0 ? (
          <Text style={text.body}>{copy.perDayEmpty}</Text>
        ) : (
          <View style={styles.list}>
            {apps.map((share) => {
              const appCategory = share.app ? categoryOf(share.app) : 'other';
              const name = share.app?.label ?? share.key;
              return (
                <ShareRow
                  key={share.key}
                  name={name}
                  detail={categoryLabel(appCategory)}
                  sec={share.sec}
                  ratio={share.ratio}
                  color={colorOf(appCategory)}
                  onPress={share.app ? () => setEditing(share) : undefined}
                  a11y={copy.appRowA11y(name, categoryLabel(appCategory), formatDuration(share.sec))}
                />
              );
            })}
          </View>
        )}
        {stats.apps.length > PRODUCT.screenTime.topApps ? (
          <Button
            label={showAll ? copy.appsLess : copy.appsAll(stats.apps.length)}
            variant="ghost"
            onPress={() => setShowAll(!showAll)}
          />
        ) : null}
      </Panel>

      <Text style={text.caption}>{copy.firstMeasure}</Text>

      <CategorySheet
        share={editing}
        onClose={() => setEditing(null)}
        onPick={(next) => {
          const app = editing?.app;
          setEditing(null);
          if (app) void setAppScreenTimeCategory(db, systemClock, app.packageName, next);
        }}
      />
    </View>
  );
}

function ShareRow({
  name,
  detail,
  sec,
  ratio,
  color,
  selected = false,
  onPress,
  a11y,
}: {
  name: string;
  detail?: string;
  sec: number;
  ratio: number;
  color: string;
  selected?: boolean;
  onPress?: () => void;
  a11y: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        selected && { backgroundColor: colors.actionMuted, borderColor: colors.borderStrong },
        pressed && styles.pressed,
      ]}
      accessibilityRole={onPress ? 'button' : undefined}
      aria-selected={onPress ? selected : undefined}
      accessibilityLabel={a11y}
    >
      <View style={styles.line}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {name}
        </Text>
        {detail ? (
          <Text style={[styles.detail, { color: colors.textMuted }]} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
        <Text style={[styles.duration, { color: colors.text }]}>{formatDuration(sec)}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: withAlpha(colors.action, 0.22) }]}>
        <View style={[styles.fill, { width: `${Math.max(3, ratio * 100)}%`, backgroundColor: color }]} />
      </View>
    </Pressable>
  );
}

/** Picks the category of one app (or goes back to the one Android declares). */
function CategorySheet({
  share,
  onClose,
  onPick,
}: {
  share: ScreenTimeAppShare | null;
  onClose: () => void;
  onPick: (category: ScreenTimeCategory | null) => void;
}) {
  const { colors } = useTheme();
  const text = useText();
  const colorOf = useCategoryColor();
  const app = share?.app ?? null;
  const current = app ? categoryOf(app) : null;

  return (
    <Modal visible={app !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Pressable
          style={[styles.backdrop, { backgroundColor: withAlpha(colors.abyss, 0.65) }]}
          onPress={onClose}
          accessibilityLabel={copy.close}
        />
        <View
          style={[styles.sheet, { backgroundColor: colors.night, borderColor: colors.border }]}
          accessibilityViewIsModal
        >
          <View style={styles.sheetHead}>
            <Text style={text.title} accessibilityRole="header" numberOfLines={1}>
              {app ? copy.changeCategory(app.label) : ''}
            </Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={copy.close}>
              <MaterialCommunityIcons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          <Text style={text.caption}>{copy.changeCategoryHint}</Text>
          <ScrollView contentContainerStyle={styles.choices}>
            {SCREEN_TIME_CATEGORIES.map((category) => {
              const selected = category === current;
              return (
                <Pressable
                  key={category}
                  onPress={() => onPick(category === app?.systemCategory ? null : category)}
                  style={({ pressed }) => [
                    styles.choice,
                    { borderColor: selected ? colors.borderStrong : colors.cellBorder },
                    selected && { backgroundColor: colors.actionMuted },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="radio"
                  aria-checked={selected}
                  accessibilityLabel={categoryLabel(category)}
                >
                  <View style={[styles.dot, { backgroundColor: colorOf(category) }]} />
                  <Text style={[styles.name, { color: colors.text }]}>{categoryLabel(category)}</Text>
                  {selected ? <MaterialCommunityIcons name="check" size={20} color={colors.text} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
          {app?.categoryOverride ? (
            <Button
              label={copy.resetCategory(categoryLabel(app.systemCategory))}
              variant="ghost"
              onPress={() => onPick(null)}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

/** iOS: the system draws the report; the app only picks the period and passes its colors. */
function IosReport({ range, today }: { range: PeriodRange; today: LocalDate }) {
  const { colors } = useTheme();
  const text = useText();
  const to = range.to < today ? range.to : today;
  const reportStyle = useMemo(() => {
    const style: Record<string, string> = {
      text: colors.text,
      muted: colors.textMuted,
      figure: colors.figure,
      track: colors.track,
      divider: colors.divider,
    };
    // Every category hue: the report gives each category row its own, the chart its first ones.
    colors.category.forEach((color, index) => {
      style[`series${index}`] = color;
    });
    for (const [key, value] of Object.entries(copy.report)) style[`label.${key}`] = value;
    return style;
  }, [colors]);

  if (!TatakaeScreenTimeView) {
    return (
      <Panel variant="cell" style={styles.cell}>
        <Text style={text.body}>{copy.ios.missing}</Text>
      </Panel>
    );
  }
  const Report = TatakaeScreenTimeView;
  return (
    <View style={styles.stack}>
      <Panel variant="cell" style={styles.cell}>
        {range.from > today ? (
          <Text style={text.body}>{copy.perDayEmpty}</Text>
        ) : (
          <Report
            style={styles.report}
            fromMs={startOfLocalDay(range.from)}
            // The native host clamps the end to "now" (DeviceActivity refuses a future end).
            toMs={startOfNextLocalDay(to)}
            reportStyle={reportStyle}
          />
        )}
      </Panel>
      <Text style={text.caption}>{copy.ios.note}</Text>
    </View>
  );
}

function useText() {
  const { colors } = useTheme();
  return {
    title: { ...type.h2, color: colors.text, flexShrink: 1 },
    caption: { ...type.caption, color: colors.textMuted },
    body: { ...type.body, color: colors.textMuted },
  };
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
  metrics: { flexDirection: 'row', alignItems: 'stretch', gap: space.sm },
  cell: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  list: { gap: space.xs },
  row: {
    gap: 6,
    paddingVertical: space.xs,
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    minHeight: touch.min,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { ...type.label, flexShrink: 1 },
  detail: { ...type.caption, flex: 1 },
  duration: { ...type.label, fontWeight: '700', fontVariant: ['tabular-nums'], marginLeft: 'auto' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  report: { width: '100%', height: REPORT_HEIGHT },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: {
    maxHeight: '75%',
    borderTopWidth: 1,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    padding: space.md,
    gap: space.sm,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  choices: { gap: space.xs, paddingBottom: space.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: touch.min,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
});
