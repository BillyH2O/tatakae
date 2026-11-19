import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import { DEFAULT_SELECTION_ID } from '../../../domain/blocker/rules';
import { type DurationChoice, plannedEndAt } from '../../../domain/blocker/duration';
import { useDb } from '../../../hooks/useDb';
import { useNow } from '../../../hooks/useNow';
import { useSingleFlight } from '../../../hooks/useSingleFlight';
import { en, formatClock, formatTimeOfDay } from '../../../i18n/en';
import { type StartBlockError, startManualBlock } from '../../../services/blockerService';
import { systemClock } from '../../../services/clock';
import { newId } from '../../../services/ids';
import { unavailableReason } from '../../../ui/blocker/blockerText';
import { CommandChoice } from '../../../ui/blocker/CommandRow';
import { useBlockerOverview } from '../../../ui/blocker/useBlockerOverview';
import { Button } from '../../../ui/components/Button';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { NumberStepper } from '../../../ui/components/NumberStepper';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { font } from '../../../ui/theme/fonts';
import { useTheme } from '../../../ui/theme/ThemeProvider';
import { space, type } from '../../../ui/theme/tokens';

type Kind = 'preset' | 'endOfDay' | 'custom';

/**
 * Every duration, as a game command menu: the chosen length as a big clock, the end time under it,
 * then one action. Success only when the system confirms the block.
 */
export default function StartBlockScreen() {
  const db = useDb();
  const router = useRouter();
  const { family } = useLocalSearchParams<{ family?: string }>();
  const familyId = family || DEFAULT_SELECTION_ID;
  const styles = useSettingsScreenStyles();
  const { colors } = useTheme();
  const overview = useBlockerOverview().data;
  const now = useNow(15_000);
  const [busy, run] = useSingleFlight();
  const [kind, setKind] = useState<Kind>('preset');
  const [preset, setPreset] = useState<number | null>(null);
  const [customMin, setCustomMin] = useState<number>(PRODUCT.blocker.defaultDurationMin);
  const [error, setError] = useState<StartBlockError | null>(null);

  if (!overview) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.start.title} showBack />
        <Text style={styles.muted}>…</Text>
      </ScrollView>
    );
  }

  const presetMin = preset ?? overview.config.defaultDurationMin;
  const choice: DurationChoice =
    kind === 'endOfDay'
      ? { kind: 'endOfDay' }
      : kind === 'custom'
        ? { kind: 'custom', hours: Math.floor(customMin / 60), minutes: customMin % 60 }
        : { kind: 'preset', minutes: presetMin };
  const plan = plannedEndAt(choice, now);
  const enabledSchedules = overview.schedules.filter((schedule) => schedule.enabled).length;
  const schedulesOn = overview.config.schedulesEnabled && enabledSchedules > 0;

  const start = () =>
    run(async () => {
      setError(null);
      const result = await startManualBlock(db, systemClock, newId, choice, familyId);
      if (result.ok) {
        if (router.canGoBack()) router.back();
        return;
      }
      setError(result.error);
    });

  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled">
      <FeatureScreenHeader title={en.blocker.start.title} showBack />
      {!overview.capabilities.available ? (
        <Text style={styles.warning}>{unavailableReason(overview.capabilities)}</Text>
      ) : null}

      <View style={local.face}>
        <Text style={[local.clock, { color: plan.ok ? colors.text : colors.textFaint }]}>
          {plan.ok ? formatClock((plan.endAt - now) / 1000) : '—'}
        </Text>
        <Text style={[local.end, { color: colors.textMuted }]}>
          {plan.ok ? en.blocker.hub.until(formatTimeOfDay(plan.endAt)) : en.blocker.start.errors[plan.error]}
        </Text>
      </View>

      <View accessibilityRole="radiogroup">
        {PRODUCT.blocker.durationPresetsMin.map((value) => (
          <CommandChoice
            key={value}
            label={en.blocker.durationLabel(value)}
            selected={kind === 'preset' && presetMin === value}
            onPress={() => {
              setKind('preset');
              setPreset(value);
            }}
          />
        ))}
        <CommandChoice label={en.blocker.start.endOfDay} selected={kind === 'endOfDay'} onPress={() => setKind('endOfDay')} />
        <CommandChoice label={en.blocker.start.custom} selected={kind === 'custom'} onPress={() => setKind('custom')} />
      </View>

      {kind === 'custom' ? (
        <NumberStepper
          value={customMin}
          onChange={setCustomMin}
          min={PRODUCT.blocker.minDurationMin}
          max={PRODUCT.blocker.maxDurationMin}
          step={PRODUCT.blocker.customStepMin}
          label={en.blocker.start.custom}
          format={en.blocker.durationLabel}
        />
      ) : null}

      <View style={local.footer}>
        <Text style={[styles.note, local.center]}>
          {en.blocker.general.appsValue(overview.families.find((item) => item.id === familyId)?.count ?? 0)}
          {schedulesOn ? ` · ${en.blocker.start.summarySchedule} ${en.blocker.start.scheduleOn(enabledSchedules)}` : ''}
        </Text>
        {error ? <Text style={[styles.error, local.center]}>{en.blocker.start.errors[error]}</Text> : null}
        <Button
          label={en.blocker.start.button}
          loading={busy}
          disabled={busy || !plan.ok || !overview.capabilities.available}
          onPress={() => void start()}
        />
      </View>
    </ScrollView>
  );
}

const local = StyleSheet.create({
  face: { alignItems: 'center', gap: space.xs, paddingVertical: space.sm },
  clock: { fontFamily: font.button, fontSize: 52, lineHeight: 62, fontVariant: ['tabular-nums'] },
  end: { ...type.body, fontSize: 15 },
  footer: { gap: space.sm },
  center: { textAlign: 'center' },
});
