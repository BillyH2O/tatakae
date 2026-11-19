import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { getProfile, listDailyGoalVersions, listWeeklyGoalVersions } from '../../db/repositories';
import type { SqlDb } from '../../db/SqlDb';
import { resolveWeekGoal } from '../../domain/goals';
import { dailyDraftsFromVersions, type DailyGoalDraft } from '../../domain/onboardingGoals';
import type { IsoWeekday } from '../../domain/types';
import { isoWeekday, weekStart } from '../../domain/time/localDate';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { useToday } from '../../hooks/useToday';
import { PRODUCT } from '../../config/product';
import { en, formatDuration } from '../../i18n/en';
import { saveDailyGoals, saveWeeklyGoal } from '../../services/goalService';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { DailyGoalEditor } from '../../ui/components/DailyGoalEditor';
import { FeatureScreenHeader, HeaderChip } from '../../ui/components/FeatureScreenHeader';
import { ListGroup } from '../../ui/components/ListRow';
import { NumberStepper } from '../../ui/components/NumberStepper';
import { SettingsSection } from '../../ui/components/SettingsSection';
import { useSettingsScreenStyles } from '../../ui/settings/useSettingsScreenStyles';
import { withAlpha } from '../../ui/theme/color';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { border, radius, rpgFont, space, type } from '../../ui/theme/tokens';
import { goBackOr } from '../../ui/navigation/goBackOr';

const loadGoals = async (db: SqlDb) => ({
  profile: await getProfile(db),
  daily: await listDailyGoalVersions(db),
  weekly: await listWeeklyGoalVersions(db),
});

export default function SettingsGoalsScreen() {
  const db = useDb();
  const router = useRouter();
  const today = useToday();
  const styles = useSettingsScreenStyles();
  const { data, loading } = useQuery(['goals', 'profile'], loadGoals);
  const [drafts, setDrafts] = useState<Record<IsoWeekday, DailyGoalDraft> | null>(null);
  /** Weekly goal in minutes; 0 = none. `null` until the user touches it. */
  const [weekly, setWeekly] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const todayWeekday = isoWeekday(today);
  /** Day whose editor is unfolded; today's by default so the first tap edits something. */
  const [openDay, setOpenDay] = useState<IsoWeekday | null>(todayWeekday);

  const initialDrafts = useMemo(() => {
    if (!data?.profile) return null;
    return dailyDraftsFromVersions(data.daily, data.profile.startLocalDate, today);
  }, [data, today]);

  const initialWeekly = useMemo(() => {
    if (!data) return 0;
    return resolveWeekGoal(weekStart(today), data.weekly) ?? 0;
  }, [data, today]);

  const dailyState = drafts ?? initialDrafts;
  const weeklyState = weekly ?? initialWeekly;

  const save = async () => {
    if (!dailyState) return;
    setBusy(true);
    await saveDailyGoals(db, systemClock, newId, today, dailyState);
    await saveWeeklyGoal(db, systemClock, today, weeklyState > 0 ? weeklyState : null);
    setSaved(true);
    setBusy(false);
    setTimeout(() => goBackOr(router, '/settings' as Href), 400);
  };

  if (loading || !dailyState) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>…</Text>
      </View>
    );
  }

  const plan = Object.values(dailyState);
  const plannedMin = plan.reduce((sum, draft) => sum + (draft.kind === 'goal' ? draft.minutes : 0), 0);
  const trainingDays = plan.filter((draft) => draft.kind === 'goal').length;
  const restDays = plan.filter((draft) => draft.kind === 'rest').length;

  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <FeatureScreenHeader
        title={en.settings.goalsTitle}
        showBack
        trailing={
          <HeaderChip
            icon="check"
            label={en.settings.save}
            accessibilityLabel={en.settings.save}
            effect="confirm"
            disabled={busy || !dailyState}
            onPress={() => void save()}
          />
        }
      />
      <WeekPlanCard
        plannedMin={plannedMin}
        summary={trainingDays > 0 ? en.settings.weekPlanSummary(trainingDays, restDays) : en.settings.weekPlanEmpty}
        plan={WEEKDAYS.map((weekday) => dailyState[weekday].kind)}
        todayWeekday={todayWeekday}
      />
      <SettingsSection title={en.onboarding.dailyGoals}>
        <ListGroup>
          {WEEKDAYS.map((weekday, index) => (
            <DailyGoalEditor
              key={weekday}
              weekday={weekday}
              value={dailyState[weekday]}
              separated={index > 0}
              isToday={weekday === todayWeekday}
              expanded={openDay === weekday}
              onToggle={() => setOpenDay((prev) => (prev === weekday ? null : weekday))}
              onChange={(draft) => setDrafts((prev) => ({ ...(prev ?? dailyState), [weekday]: draft }))}
            />
          ))}
        </ListGroup>
      </SettingsSection>
      <SettingsSection title={en.settings.weeklyGoalMin}>
        <ListGroup>
          <View style={styles.block}>
            <NumberStepper
              value={weeklyState}
              onChange={setWeekly}
              min={0}
              max={PRODUCT.goals.weeklyMaxMin}
              step={PRODUCT.goals.weeklyStepMin}
              label={en.settings.weeklyGoalMin}
              format={(min) => (min === 0 ? en.settings.noWeeklyGoal : formatDuration(min * 60))}
              compact
            />
          </View>
        </ListGroup>
      </SettingsSection>
      <Text style={styles.note}>{en.settings.appliesFromToday}</Text>
      {saved ? <Text style={styles.saved}>{en.settings.saved}</Text> : null}
    </ScrollView>
  );
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Top of the page: the week the plan adds up to, one pip per day. */
function WeekPlanCard({
  plannedMin,
  summary,
  plan,
  todayWeekday,
}: {
  plannedMin: number;
  summary: string;
  plan: DailyGoalDraft['kind'][];
  todayWeekday: IsoWeekday;
}) {
  const { colors: theme } = useTheme();
  return (
    <View
      style={[cardStyles.card, { borderColor: theme.border, backgroundColor: theme.cell }]}
      accessible
      accessibilityLabel={`${en.settings.weekPlan}, ${formatDuration(plannedMin * 60)}, ${summary}`}
    >
      <View style={cardStyles.head}>
        <View style={cardStyles.headText}>
          <Text style={[cardStyles.kicker, { color: theme.secondary }]}>{en.settings.weekPlan}</Text>
          <Text style={[cardStyles.summary, { color: theme.textMuted }]} numberOfLines={1}>
            {summary}
          </Text>
        </View>
        <Text style={[cardStyles.figure, { color: theme.figure }]} numberOfLines={1}>
          {formatDuration(plannedMin * 60)}
        </Text>
      </View>
      <View style={cardStyles.pips}>
        {plan.map((kind, index) => {
          const weekday = (index + 1) as IsoWeekday;
          const goal = kind === 'goal';
          return (
            <View key={weekday} style={cardStyles.pipCol}>
              <View
                style={[
                  cardStyles.pip,
                  {
                    borderColor: goal ? theme.borderStrong : theme.cellBorder,
                    backgroundColor: goal ? withAlpha(theme.borderStrong, 0.22) : 'transparent',
                  },
                  goal && { boxShadow: `0 0 8px ${withAlpha(theme.borderStrong, 0.4)}` },
                ]}
              >
                <MaterialCommunityIcons
                  name={goal ? 'target' : kind === 'rest' ? 'weather-night' : 'minus'}
                  size={14}
                  color={goal ? theme.text : theme.textFaint}
                />
              </View>
              <Text
                style={[
                  cardStyles.pipDay,
                  { color: weekday === todayWeekday ? theme.secondary : theme.textMuted },
                ]}
              >
                {en.weekdays.short[index]?.charAt(0)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: { borderWidth: border.thin, borderRadius: radius.lg, padding: space.md, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  headText: { flex: 1, gap: 2 },
  kicker: { ...type.label, fontFamily: rpgFont.hud, fontWeight: '600' },
  summary: { ...type.caption },
  figure: { fontFamily: rpgFont.button, fontSize: 26, fontVariant: ['tabular-nums'] },
  pips: { flexDirection: 'row', justifyContent: 'space-between' },
  pipCol: { alignItems: 'center', gap: 4 },
  pip: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: border.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipDay: { ...type.caption, fontWeight: '700' },
});
