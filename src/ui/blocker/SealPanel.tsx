import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import type { BlockerSession } from '../../domain/blocker/types';
import { useDb } from '../../hooks/useDb';
import { useNow } from '../../hooks/useNow';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en, formatClock, formatDuration, formatTimeOfDay } from '../../i18n/en';
import { endManualBlock, type StartBlockError, startManualBlock } from '../../services/blockerService';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { playUiEffect } from '../audio/playUiEffect';
import { Button } from '../components/Button';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch, type } from '../theme/tokens';
import { ConfirmDialog } from './ConfirmDialog';
import { SealMedallion } from './SealMedallion';

const PRESETS = PRODUCT.blocker.durationPresetsMin;
const MS_PER_SEC = 1000;

/**
 * Sized so the whole stage (header, medallion, clock, presets, action) fits above the tab bar:
 * 260 on a 932 pt tall phone, smaller on shorter ones, never under 150.
 */
function useMedallionSize(): number {
  const { width, height } = useWindowDimensions();
  return Math.max(150, Math.min(260, width - space.md * 2 - 48, height - 672));
}

/** One centred stage, top to bottom: an optional line, the medallion, the chosen apps, then `children`. */
export function SealStage({
  line,
  progress,
  dimmed,
  selection,
  children,
}: {
  line?: string;
  progress: number | null;
  dimmed?: boolean;
  selection: ReactNode;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const size = useMedallionSize();
  return (
    <View style={styles.stage}>
      {line ? (
        <Text style={[styles.line, { color: colors.text }]} accessibilityRole="header">
          {line}
        </Text>
      ) : null}
      <SealMedallion size={size} progress={progress} dimmed={dimmed} />
      {selection}
      {children}
    </View>
  );
}

/** Idle: the duration as a big clock, a row of presets under it (the last one opens more), one action. */
export function QuickSeal({
  selectionId,
  selection,
  defaultMin,
  disabledReason,
  onOtherDuration,
}: {
  /** The family to block. */
  selectionId: string;
  selection: ReactNode;
  defaultMin: number;
  disabledReason: string | null;
  onOtherDuration: () => void;
}) {
  const db = useDb();
  const { colors, palette } = useTheme();
  const [busy, run] = useSingleFlight();
  const initial = Math.max(0, PRESETS.indexOf(defaultMin as (typeof PRESETS)[number]));
  const [index, setIndex] = useState(initial);
  const [error, setError] = useState<StartBlockError | null>(null);
  const minutes = PRESETS[index] ?? PRESETS[0];

  const start = () =>
    run(async () => {
      setError(null);
      const result = await startManualBlock(db, systemClock, newId, { kind: 'preset', minutes }, selectionId);
      if (!result.ok) setError(result.error);
    });

  return (
    <SealStage progress={null} selection={selection}>
      <Text style={[styles.clock, { color: colors.text }]} accessibilityLabel={en.blocker.hub.durationA11y(en.blocker.durationLabel(minutes))}>
        {formatClock(minutes * 60)}
      </Text>
      <View style={styles.ruler} accessibilityRole="radiogroup">
        {PRESETS.map((value, i) => {
          const selected = i === index;
          return (
            <Pressable
              key={value}
              onPress={() => {
                if (selected) return;
                playUiEffect('filterSmall');
                setIndex(i);
              }}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={en.blocker.durationLabel(value)}
              style={[styles.tick, selected && { backgroundColor: withAlpha(palette.secondary, 0.16) }]}
            >
              <Text style={[styles.tickText, { color: selected ? palette.secondary : colors.textMuted }]}>
                {en.blocker.hub.shortDuration(value)}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={onOtherDuration}
          accessibilityRole="button"
          accessibilityLabel={en.blocker.hub.otherDuration}
          style={styles.tick}
        >
          <MaterialCommunityIcons name="dots-horizontal" size={22} color={colors.textMuted} />
        </Pressable>
      </View>
      <View style={styles.action}>
        <Button label={en.blocker.start.button} onPress={start} disabled={busy || disabledReason !== null} />
      </View>
      {disabledReason ? <Text style={[styles.hint, { color: colors.textMuted }]}>{disabledReason}</Text> : null}
      {error ? <Text style={[styles.hint, { color: colors.danger }]}>{en.blocker.start.errors[error]}</Text> : null}
    </SealStage>
  );
}

/** A block in progress: the ring fills, the clock counts down, one quiet stop button. */
export function ActiveSeal({
  line,
  selection,
  session,
  enforced,
}: {
  line?: string;
  selection: ReactNode;
  session: BlockerSession;
  enforced: boolean;
}) {
  const db = useDb();
  const { colors } = useTheme();
  const now = useNow(MS_PER_SEC);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, run] = useSingleFlight();

  const totalMs = session.plannedEndAt - session.startedAt;
  const elapsedMs = Math.min(totalMs, Math.max(0, now - session.startedAt));
  const remainingSec = Math.max(0, (session.plannedEndAt - now) / MS_PER_SEC);
  const progress = totalMs > 0 ? elapsedMs / totalMs : 1;

  return (
    <SealStage line={line} progress={progress} selection={selection}>
      <Text
        style={[styles.clock, { color: enforced ? colors.text : colors.warning }]}
        accessibilityLabel={`${en.blocker.session.remaining} ${formatDuration(remainingSec)}`}
      >
        {formatClock(remainingSec)}
      </Text>
      <Text style={[styles.hint, { color: colors.textMuted }]}>
        {enforced ? en.blocker.hub.until(formatTimeOfDay(session.plannedEndAt)) : en.blocker.statusDetail.notEnforced}
      </Text>
      <Pressable
        onPress={() => setConfirmOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={en.blocker.hub.endEarly}
        style={({ pressed }) => [
          styles.stop,
          { borderColor: withAlpha(colors.text, 0.28) },
          pressed && { transform: [{ scale: 0.95 }] },
        ]}
      >
        <MaterialCommunityIcons name="stop" size={24} color={colors.text} />
      </Pressable>
      <ConfirmDialog
        visible={confirmOpen}
        icon="shield-off-outline"
        title={en.blocker.session.endTitle}
        body={en.blocker.session.endBody}
        keepLabel={en.blocker.session.keep}
        confirmLabel={en.blocker.session.endConfirm}
        busy={busy}
        onKeep={() => setConfirmOpen(false)}
        onConfirm={() =>
          void run(async () => {
            await endManualBlock(db, systemClock, newId, session.id);
            setConfirmOpen(false);
          })
        }
      />
    </SealStage>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', gap: space.md, paddingTop: space.sm },
  line: { fontFamily: font.titleMedium, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  // Cinzel has lining figures; Cormorant's old-style "1" reads as an "I" at this size.
  clock: { fontFamily: font.button, fontSize: 52, lineHeight: 62, fontVariant: ['tabular-nums'] },
  ruler: { flexDirection: 'row', gap: space.xs },
  tick: {
    minWidth: touch.min,
    minHeight: touch.min - 8,
    paddingHorizontal: space.sm,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickText: { fontFamily: font.bodyMedium, fontSize: 16, fontVariant: ['tabular-nums'] },
  action: { alignSelf: 'stretch', paddingHorizontal: space.xl },
  hint: { ...type.body, fontSize: 15, textAlign: 'center' },
  stop: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
