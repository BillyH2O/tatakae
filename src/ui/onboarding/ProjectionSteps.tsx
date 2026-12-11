import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DISCIPLINE_AXES, type DisciplineAxis, type DisciplineAxisId } from '../../domain/discipline';
import { screenDaysPerYear, weeklyMinutesFromPace } from '../../domain/onboardingPlan';
import {
  AVERAGE_SCREEN_MIN,
  PROJECTION_CARDS,
  afterSnapshot,
  beforeSnapshot,
  blendSnapshots,
  cardFill,
  hoursReclaimedPerYear,
  projectionVerdict,
  type ProjectionCardId,
  type ProjectionInput,
  type ProjectionSnapshot,
} from '../../domain/onboardingProjection';
import { en, formatDurationCompact } from '../../i18n/en';
import { DisciplineRadar } from '../components/DisciplineRadar';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { glowRoom, radius, rpgFont, space, type } from '../theme/tokens';
import { useDemoClock } from './features/demoMotion';

const t = en.onboarding.projection;
/** Bars fill (before) or count up from the "before" figures (after) over this long. */
const GROW_MS = 1400;
const RADAR_SIZE = 220;
/** The scores a one-screen board keeps: the rest is said by the radar and the headline. */
const BRIEF_CARDS: readonly ProjectionCardId[] = ['discipline', 'phone', 'focus', 'regularity'];
const BRIEF_RADAR = 190;
const easeOut = (x: number) => 1 - (1 - x) ** 3;

/** Red for bad news, the realm's own colour for good news, green for the projection. */
type Tone = 'before' | 'ahead' | 'after';
type Props = ProjectionInput & {
  reducedMotion: boolean;
  /** One screen, no scroll: the four key scores (discipline, phone, focus, regularity), no footnote. */
  brief?: boolean;
};

function valueOf(id: ProjectionCardId, snapshot: ProjectionSnapshot): string {
  switch (id) {
    case 'discipline':
      return String(snapshot.discipline);
    case 'phone':
      return formatDurationCompact(snapshot.screenMinPerDay * 60);
    case 'focus':
      return formatDurationCompact(snapshot.focusMinPerWeek * 60);
    case 'regularity':
      return String(snapshot.regularity);
    case 'organisation':
      return String(snapshot.organisation);
    case 'level':
      return t.levelValue(snapshot.level);
  }
}

function useToneColor(tone: Tone): string {
  const { colors, palette } = useTheme();
  if (tone === 'ahead') return palette.secondary;
  return tone === 'before' ? (colors.danger ?? colors.trend.declining) : colors.trend.improving;
}

/** A title with one word lit in the page's tone, and one line under it. */
function Headline({ tone, title, line}: { tone: Tone; title: { before: string; strong: string }; line: string }) {
  const { colors } = useTheme();
  const accent = useToneColor(tone);
  return (
    <View style={styles.headline}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {title.before}
        <Text style={[styles.strong, { color: accent, textShadowColor: withAlpha(accent, 0.6) }]}>{title.strong}</Text>
      </Text>
      <Text style={[styles.line, { color: colors.textMuted }]}>{line}</Text>
    </View>
  );
}

/** One score: its name, the figure in big, one bar in the page's tone. */
function ScoreCard({ label, value, fill, tone }: { label: string; value: string; fill: number; tone: Tone }) {
  const { colors } = useTheme();
  const accent = useToneColor(tone);
  return (
    <View
      style={[styles.card, { backgroundColor: withAlpha(colors.night, 0.72), borderColor: withAlpha(colors.text, 0.12) }]}
      accessible
      accessibilityLabel={t.cardA11y(label, value)}
    >
      <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.value, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <View style={[styles.track, { backgroundColor: withAlpha(colors.text, 0.12) }]}>
        <View
          style={[
            styles.fill,
            { width: `${Math.max(4, fill * 100)}%`, backgroundColor: accent, boxShadow: `0 0 10px ${withAlpha(accent, 0.7)}` },
          ]}
        />
      </View>
    </View>
  );
}

/** The five discipline axes on the Stats pentagon; the dashed outline is what they are compared with. */
function DisciplineChart({
  axes,
  compared,
  legend,
  brief = false,
  tone,
}: {
  axes: Readonly<Record<DisciplineAxisId, number>>;
  compared: Readonly<Record<DisciplineAxisId, number>>;
  legend: { solid: string; dashed: string };
  brief?: boolean;
  /** Paints the shape and its legend swatch: red today on bad news, green in eight weeks. */
  tone: Tone;
}) {
  const { colors } = useTheme();
  const accent = useToneColor(tone);
  const [selected, setSelected] = useState<DisciplineAxisId | null>(null);
  const rows: DisciplineAxis[] = DISCIPLINE_AXES.map((axis) => ({
    axis,
    value: axes[axis],
    previous: compared[axis],
    source: null,
    counts: null,
  }));
  const picked = selected ? rows.find((row) => row.axis === selected) : undefined;
  return (
    <View style={styles.radar}>
      {!brief ? <Text style={[styles.radarTitle, { color: colors.textMuted }]}>{t.disciplineTitle}</Text> : null}
      <DisciplineRadar axes={rows} selected={selected} onSelect={(id) => setSelected((current) => (current === id ? null : id))} size={brief ? BRIEF_RADAR : RADAR_SIZE}
        color={accent}
      />
      {picked ? (
        <Text style={[styles.legendText, { color: colors.text }]}>
          {`${en.discipline.axes[picked.axis]}: ${picked.value ?? 0} · ${legend.dashed} ${picked.previous ?? 0}`}
        </Text>
      ) : null}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSolid, { backgroundColor: accent }]} />
          <Text style={[styles.legendText, { color: colors.textMuted }]}>{legend.solid}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDashed, { borderColor: colors.textMuted }]} />
          <Text style={[styles.legendText, { color: colors.textMuted }]}>{legend.dashed}</Text>
        </View>
      </View>
    </View>
  );
}

function ScoreGrid({
  snapshot,
  tone,
  scale,
  grow,
  compact,
}: {
  snapshot: ProjectionSnapshot;
  tone: Tone;
  scale: Parameters<typeof cardFill>[2];
  grow: number;
  compact?: boolean;
}) {
  return (
    <View style={styles.grid}>
      {(compact ? BRIEF_CARDS : PROJECTION_CARDS).map((id) => (
        <ScoreCard key={id} label={t.cards[id]} value={valueOf(id, snapshot)} fill={cardFill(id, snapshot, scale) * grow} tone={tone} />
      ))}
    </View>
  );
}

function useProjection({ screenMin, paceMin, restDays, fights, foe }: ProjectionInput) {
  return useMemo(() => {
    const input = { screenMin, paceMin, restDays, fights, foe };
    const before = beforeSnapshot(input);
    const after = afterSnapshot(input);
    // One scale for both pages, so the same bar means the same thing before and after.
    const scale = { weeklyGoalMin: weeklyMinutesFromPace(paceMin, restDays), maxLevel: after.level };
    return { before, after, scale, verdict: projectionVerdict(before) };
  }, [screenMin, paceMin, restDays, fights, foe]);
}

/**
 * Life today, from the player's answers, against the average player: good news (ahead, and the plan
 * pushes further) or bad news (behind) decides the headline and the colour.
 */
export function BeforeStep({ reducedMotion, brief, ...input }: Props) {
  const { before, scale, verdict } = useProjection(input);
  const grow = easeOut(useDemoClock(GROW_MS, { loop: false, reducedMotion }) / GROW_MS);
  const good = verdict.kind === 'good';
  const tone: Tone = good ? 'ahead' : 'before';
  const line = good
    ? t.before.good.line(
        verdict.discipline,
        verdict.average,
        formatDurationCompact(before.screenMinPerDay * 60),
        formatDurationCompact(AVERAGE_SCREEN_MIN * 60),
      )
    : t.before.bad.line(verdict.discipline, verdict.average, screenDaysPerYear(before.screenMinPerDay));
  return (
    <>
      <Headline tone={tone} title={good ? t.before.good.title : t.before.bad.title} line={line} />
      <DisciplineChart
        axes={before.axes}
        compared={verdict.averageAxes}
        legend={{ solid: t.legend.you, dashed: t.legend.average }}
        tone={tone}
        brief={brief}
      />
      <ScoreGrid snapshot={before} tone={tone} scale={scale} grow={grow} compact={brief} />
    </>
  );
}

/** The same cards after eight weeks at the chosen pace, counting up from the "before" ones in green. */
export function AfterStep({ reducedMotion, brief, ...input }: Props) {
  const { colors } = useTheme();
  const { before, after, scale, verdict } = useProjection(input);
  const k = easeOut(useDemoClock(GROW_MS, { loop: false, reducedMotion }) / GROW_MS);
  const shown = useMemo(() => blendSnapshots(before, after, k), [before, after, k]);
  const lead = Math.max(0, after.discipline - verdict.average);
  const hours = hoursReclaimedPerYear(input.paceMin, input.restDays);
  return (
    <>
      <Headline tone="after" title={t.after.title} line={t.after.line[verdict.kind](lead, hours)} />
      <DisciplineChart axes={shown.axes} compared={before.axes} legend={{ solid: t.legend.after, dashed: t.legend.today }} brief={brief} tone="after" />
      <ScoreGrid snapshot={shown} tone="after" scale={scale} grow={1} compact={brief} />
      {!brief ? <Text style={[styles.note, { color: colors.textFaint }]}>{t.after.note}</Text> : null}
    </>
  );
}

/**
 * The v4 run's single projection page: today against eight weeks on, counting up in green, said
 * plainly to be an estimate from the answers (no comparison with an invented "most people").
 */
export function ProjectionStep({ reducedMotion, ...input }: Props) {
  const { colors } = useTheme();
  const { before, after, scale } = useProjection(input);
  const k = easeOut(useDemoClock(GROW_MS, { loop: false, reducedMotion }) / GROW_MS);
  const shown = useMemo(() => blendSnapshots(before, after, k), [before, after, k]);
  const hours = hoursReclaimedPerYear(input.paceMin, input.restDays);
  const v4 = en.onboardingV4.projection;
  return (
    <>
      <Headline tone="after" title={v4.title} line={v4.line(before.discipline, after.discipline, hours)} />
      <DisciplineChart axes={shown.axes} compared={before.axes} legend={{ solid: t.legend.after, dashed: t.legend.today }} tone="after" />
      <ScoreGrid snapshot={shown} tone="after" scale={scale} grow={1} />
      <Text style={[styles.note, { color: colors.textFaint }]}>{v4.note}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  headline: { alignSelf: 'stretch', gap: space.sm, alignItems: 'center', paddingHorizontal: space.sm },
  title: { fontFamily: font.titleMedium, fontSize: 32, lineHeight: 38, ...glowRoom(14) },
  strong: { fontFamily: font.title, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14 },
  line: { ...type.body, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm },
  card: { width: '48.5%', borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 2 },
  label: { fontFamily: rpgFont.hudMedium, fontSize: 13, lineHeight: 17 },
  radar: { alignItems: 'center', gap: space.xs },
  radarTitle: { fontFamily: rpgFont.hudMedium, fontSize: 13, letterSpacing: 1 },
  legend: { flexDirection: 'row', gap: space.lg, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  legendSolid: { width: 16, height: 4, borderRadius: 2 },
  legendDashed: { width: 16, height: 0, borderTopWidth: 2, borderStyle: 'dashed' },
  legendText: { ...type.caption },
  // Cinzel has lining figures; Cormorant's old-style "1" reads as an "I".
  value: { fontFamily: font.button, fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: space.xs },
  fill: { height: '100%', borderRadius: 4 },
  note: { ...type.caption, textAlign: 'center' },
});
