import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SqlDb } from '../../db/SqlDb';
import { hasAnyFocus, type PeriodRange } from '../../domain/stats';
import type { LocalDate } from '../../domain/types';
import { useBlockerStats } from '../../hooks/useBlockerStats';
import { useQuery } from '../../hooks/useQuery';
import { useScreenTimeSource, useScreenTimeStats } from '../../hooks/useScreenTime';
import { en, formatDuration } from '../../i18n/en';
import { loadBlockerHistory } from '../../services/blockerService';
import { systemClock } from '../../services/clock';
import { blockerHistoryParts } from '../blocker/blockerHistoryRow';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch, type } from '../theme/tokens';
import { BarChart } from './BarChart';
import { Button } from './Button';
import { type DurationRow, DurationBars } from './CategoryBars';
import { Panel } from './Panel';
import { StatsSummaryMetricCard } from './StatsSummaryMetricCard';

const loadLastBlock = (db: SqlDb) => loadBlockerHistory(db, systemClock, 1);

interface Props {
  today: LocalDate;
  range: PeriodRange;
  periodLabel: string;
}

/**
 * Blocker tab of Statistics, built like the Pomodoro tab: blocked time, screen time and blocks,
 * the blocked time per day, the split by source, then the last block and the history.
 * Screen time is measured on Android only; elsewhere it shows "—", never a simulated figure.
 */
export function StatsBlockerMode({ today, range, periodLabel }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const { status, unavailable, data } = useBlockerStats(range, today);
  const last = useQuery(['blocker', 'sessions'], loadLastBlock).data?.[0];
  const copy = en.stats.blocker;
  const text = {
    title: { ...type.h2, color: colors.text },
    caption: { ...type.caption, color: colors.textMuted },
    empty: { ...type.body, color: colors.textMuted },
  };

  const none = en.home.screenTime.unavailable;
  const screenSource = useScreenTimeSource();
  const screen = useScreenTimeStats(range, today, null);
  const screenMeasured = screenSource?.kind === 'measured';
  const screenValue = !screenMeasured ? none : screen ? formatDuration(screen.totalSec) : '…';
  const timeValue = unavailable ? none : data ? formatDuration(data.blockedSec) : '…';
  const blocksValue = unavailable ? none : data ? String(data.completed) : '…';
  const sparkStatus = unavailable ? 'unavailable' : status;

  const sources = useMemo<DurationRow[]>(() => {
    if (!data) return [];
    const rows = [
      { key: 'manual', name: en.blocker.history.source.manual, sec: data.bySource.manual },
      { key: 'pomodoro', name: en.blocker.history.source.pomodoro, sec: data.bySource.pomodoro },
    ].filter((row) => row.sec > 0);
    const max = Math.max(0, ...rows.map((row) => row.sec));
    return rows.sort((a, b) => b.sec - a.sec).map((row) => ({ ...row, ratio: max > 0 ? row.sec / max : 0 }));
  }, [data]);

  const lastBlock = last ? blockerHistoryParts(last) : null;
  const openHistory = () => router.push('/settings/blocker/stats');

  return (
    <View style={styles.stack}>
      <View style={styles.metrics}>
        <StatsSummaryMetricCard
          label={en.stats.summary.features.blocker}
          value={timeValue}
          spark={unavailable ? null : (data?.timeSpark ?? null)}
          sparkStatus={sparkStatus}
          showChange={!unavailable}
          note={unavailable ? en.stats.summary.features.blockerUnavailable : undefined}
          hint={copy.timeInfo}
        />
        <StatsSummaryMetricCard
          label={en.home.screenTime.label}
          value={screenValue}
          spark={screenMeasured ? (screen?.spark ?? null) : null}
          sparkStatus={screenMeasured && screen?.spark ? 'ready' : 'unavailable'}
          showChange={screenMeasured && Boolean(screen?.spark)}
          hint={screenMeasured ? en.stats.summary.screenInfo : en.stats.summary.screenUnavailableInfo}
        />
        <StatsSummaryMetricCard
          label={copy.blocks}
          value={blocksValue}
          spark={unavailable ? null : (data?.countSpark ?? null)}
          sparkStatus={sparkStatus}
          showChange={!unavailable}
          hint={copy.blocksInfo}
        />
      </View>

      <Panel variant="cell" style={styles.cell}>
        <Text style={text.title} accessibilityRole="header">
          {en.stats.histogram.title}
        </Text>
        {unavailable ? (
          <Text style={text.empty}>{en.blocker.start.errors.unavailable}</Text>
        ) : data ? (
          <>
            <BarChart bars={data.bars} today={today} />
            {hasAnyFocus(data.bars) ? null : <Text style={text.empty}>{copy.perDayEmpty}</Text>}
          </>
        ) : (
          <Text style={text.caption}>{en.stats.loading}</Text>
        )}
      </Panel>

      {unavailable ? null : (
        <Panel variant="cell" style={styles.cell}>
          <Text style={text.title} accessibilityRole="header">
            {copy.bySource}
          </Text>
          <Text style={text.caption}>{periodLabel}</Text>
          {!data ? (
            <Text style={text.caption}>{en.stats.loading}</Text>
          ) : sources.length === 0 ? (
            <Text style={text.empty}>{copy.perDayEmpty}</Text>
          ) : (
            <DurationBars rows={sources} />
          )}
        </Panel>
      )}

      <Panel variant="cell" style={styles.cell}>
        {lastBlock ? (
          <Pressable
            onPress={openHistory}
            style={({ pressed }) => [styles.last, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${copy.last}: ${lastBlock.source}, ${lastBlock.when}, ${lastBlock.outcome}, ${lastBlock.duration}`}
          >
            <MaterialCommunityIcons name="shield-check-outline" size={28} color={colors.actionBright} />
            <View style={styles.lastMain}>
              <Text style={text.caption}>{copy.last}</Text>
              <Text style={[styles.lastTitle, { color: colors.text }]} numberOfLines={1}>
                {lastBlock.source}
              </Text>
            </View>
            <View style={styles.lastSide}>
              <Text style={text.caption} numberOfLines={1}>
                {lastBlock.when}
              </Text>
              <Text style={[styles.lastDuration, { color: colors.figure }]}>{lastBlock.duration}</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
          </Pressable>
        ) : (
          <Text style={text.empty}>{en.blocker.history.empty}</Text>
        )}
      </Panel>

      <View style={styles.actions}>
        <Button label={copy.history} variant="ghost" onPress={openHistory} />
        {unavailable ? null : <Button label={copy.start} onPress={() => router.push('/settings/blocker/start')} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
  metrics: { flexDirection: 'row', alignItems: 'stretch', gap: space.sm },
  cell: { gap: space.sm },
  actions: { gap: space.sm },
  pressed: { opacity: 0.7 },
  last: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touch.min },
  lastMain: { flex: 1, minWidth: 0, gap: 2 },
  lastSide: { alignItems: 'flex-end', gap: 2, flexShrink: 1 },
  lastTitle: { ...type.body, fontWeight: '600' },
  lastDuration: { ...type.body, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
