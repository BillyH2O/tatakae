import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import type { PomodoroPlan } from '../../../domain/timer/pomodoroCycle';
import { en, formatDuration } from '../../../i18n/en';
import { ListGroup } from '../../components/ListRow';
import { NumberStepper } from '../../components/NumberStepper';
import { SessionFocusModal } from '../../components/SessionFocusModal';
import { SegmentedControl } from '../../components/SegmentedControl';
import { SettingsSection } from '../../components/SettingsSection';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space } from '../../theme/tokens';
import { CyclePlanEditor } from './CyclePlanEditor';
import { CyclePreview } from './CyclePreview';

export type TimerChoice =
  | { mode: 'fixed'; minutes: number }
  | { mode: 'free' }
  | { mode: 'cycle'; plan: PomodoroPlan };

export const DEFAULT_CYCLE_PLAN: PomodoroPlan = {
  focusMin: PRODUCT.pomodoro.focusMin,
  shortBreakMin: PRODUCT.pomodoro.shortBreakMin,
  longBreakMin: PRODUCT.pomodoro.longBreakMin,
  rounds: PRODUCT.pomodoro.rounds,
};

interface Props {
  value: TimerChoice;
  onChange: (next: TimerChoice) => void;
  /** Plan offered when switching to the cycle mode (the set in progress, else the defaults). */
  cyclePlanDefault?: PomodoroPlan;
  /** Set in progress that the cycle option would carry on. */
  cycleProgress?: { round: number; rounds: number } | null;
  onRestartCycle?: () => void;
}

function isPresetMinutes(minutes: number): boolean {
  return (PRODUCT.timer.focusPresetsMin as readonly number[]).includes(minutes);
}

function clampMinutes(minutes: number): number {
  return Math.min(PRODUCT.timer.maxFocusMin, Math.max(PRODUCT.timer.minFocusMin, minutes));
}

type Mode = 'single' | 'cycle';

/** Session setup: single session (fixed length or free stopwatch) or a pomodoro cycle. */
export function DurationSelector({
  value,
  onChange,
  cyclePlanDefault = DEFAULT_CYCLE_PLAN,
  cycleProgress = null,
  onRestartCycle,
}: Props) {
  const { colors: theme } = useTheme();
  const freeSelected = value.mode === 'free';
  const isCycle = value.mode === 'cycle';
  // Each mode keeps what was picked in it, so switching back and forth loses nothing.
  const [lastSingle, setLastSingle] = useState<TimerChoice | null>(null);
  const [lastPlan, setLastPlan] = useState<PomodoroPlan | null>(null);
  const [lastFixed, setLastFixed] = useState<number>(PRODUCT.timer.defaultFocusMin);
  const fixedMinutes = value.mode === 'fixed' ? value.minutes : lastFixed;
  const customActive = value.mode === 'fixed' && !isPresetMinutes(fixedMinutes);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState(fixedMinutes);

  const openPicker = () => {
    const start = customActive ? fixedMinutes : PRODUCT.timer.defaultFocusMin;
    setDraft(start);
    if (value.mode !== 'fixed' || !customActive) onChange({ mode: 'fixed', minutes: start });
    setPickerOpen(true);
  };

  const commitAndClose = () => {
    pickFixed(clampMinutes(draft));
    setPickerOpen(false);
  };

  const presetValue = freeSelected
    ? 'free'
    : customActive
      ? 'other'
      : value.mode === 'fixed'
        ? String(value.minutes)
        : '';
  const durationOptions = [
    ...PRODUCT.timer.focusPresetsMin.map((minutes) => ({
      value: String(minutes),
      label: `${minutes} ${en.focus.setup.min}`,
    })),
    {
      value: 'other',
      label: customActive ? `${fixedMinutes} ${en.focus.setup.min}` : en.focus.setup.otherDuration,
    },
    // Free stopwatch sits with the lengths: one tap, no extra row.
    { value: 'free', label: '∞', accessibilityLabel: en.focus.setup.freeTimerA11y },
  ];

  const switchMode = (mode: Mode) => {
    if (mode === (isCycle ? 'cycle' : 'single')) return;
    if (value.mode === 'cycle') {
      setLastPlan(value.plan);
      onChange(lastSingle ?? { mode: 'fixed', minutes: lastFixed });
    } else {
      setLastSingle(value);
      onChange({ mode: 'cycle', plan: lastPlan ?? cyclePlanDefault });
    }
  };

  const pickFixed = (minutes: number) => {
    setLastFixed(minutes);
    onChange({ mode: 'fixed', minutes });
  };

  return (
    <>
      <SettingsSection title={en.focus.setup.mode}>
        <ListGroup>
          <View style={styles.presets}>
            <SegmentedControl<Mode>
              compact
              options={[
                { value: 'single', label: en.focus.setup.modeSingle, icon: 'timer-outline' },
                { value: 'cycle', label: en.focus.setup.modeCycle, icon: 'sync' },
              ]}
              value={isCycle ? 'cycle' : 'single'}
              onChange={switchMode}
              accessibilityLabel={en.focus.setup.mode}
            />
          </View>
        </ListGroup>
      </SettingsSection>

      {value.mode === 'cycle' ? (
        <SettingsSection title={en.focus.setup.cycleSection}>
          <ListGroup>
            <CyclePreview plan={value.plan} />
            <CyclePlanEditor plan={value.plan} onChange={(plan) => onChange({ mode: 'cycle', plan })} />
            {cycleProgress ? (
              <View style={[styles.cycleNote, { borderTopColor: theme.cellBorder }]}>
                <Text style={[styles.cycleNoteText, { color: theme.textMuted }]}>
                  {en.focus.setup.cycleContinue(cycleProgress.round, cycleProgress.rounds)}
                </Text>
                {onRestartCycle ? (
                  <Pressable onPress={onRestartCycle} accessibilityRole="button" hitSlop={8}>
                    <Text style={[styles.cycleRestart, { color: theme.secondary }]}>{en.focus.setup.cycleRestart}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </ListGroup>
        </SettingsSection>
      ) : (
        <SettingsSection title={en.focus.setup.duration}>
          <ListGroup>
            <View style={styles.presets}>
              <SegmentedControl
                options={durationOptions}
                value={presetValue}
                onChange={(next) => {
                  if (next === 'other') openPicker();
                  else if (next === 'free') onChange({ mode: 'free' });
                  else pickFixed(Number(next));
                }}
                accessibilityLabel={en.focus.setup.duration}
              />
            </View>
          </ListGroup>
        </SettingsSection>
      )}
      <SessionFocusModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        wide
        badgeIcon="timer-sand"
        title={en.focus.setup.customDuration}
        actions={[
          { label: en.focus.setup.done, variant: 'primary', onPress: commitAndClose },
          { label: en.common.cancel, variant: 'ghost', onPress: () => setPickerOpen(false) },
        ]}
      >
        <View style={styles.modalBody}>
          <NumberStepper
            value={draft}
            onChange={setDraft}
            min={PRODUCT.timer.minFocusMin}
            max={PRODUCT.timer.maxFocusMin}
            step={PRODUCT.timer.customStepMin}
            label={en.focus.setup.customDurationA11y}
            format={(min) => formatDuration(min * 60)}
          />
          <Text style={[styles.customRange, { color: theme.textFaint }]}>
            {en.focus.setup.customRange(PRODUCT.timer.minFocusMin, PRODUCT.timer.maxFocusMin)}
          </Text>
        </View>
      </SessionFocusModal>
    </>
  );
}

const styles = StyleSheet.create({
  presets: { padding: space.md, gap: space.sm },
  cycleNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: space.md,
    paddingVertical: space.sm,
  },
  cycleNoteText: { flex: 1, fontSize: 13, fontFamily: rpgFont.hud },
  cycleRestart: { fontSize: 13, fontFamily: rpgFont.hudMedium },
  modalBody: { gap: 12, paddingBottom: 8 },
  customRange: { fontSize: 12, fontFamily: rpgFont.hud, textAlign: 'center' },
});
