import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isOpenEnded } from '../../domain/blocker/duration';
import { useNow } from '../../hooks/useNow';
import { en } from '../../i18n/en';
import type { BlockerFamilyView } from '../../services/blockerService';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { QuestCardGlow } from '../components/QuestCardGlow';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, touch, type } from '../theme/tokens';
import { FamilyApps } from './FamilyApps';
import { familyProgress, familyStatus, familyTriggers } from './familyText';
import { SealMedallion, sealIconOf } from './SealMedallion';

/**
 * What the round button of a seal does: lock it until opened, open it again, stop a timed block,
 * or stop the scheduled occurrence that seals it now. `null` when there is nothing to toggle.
 */
export type SealAction = 'seal' | 'open' | 'stop' | 'release' | null;

/** The lock of a seal: closed padlock to seal, open padlock while it is sealed. */
export function sealActionOf(family: BlockerFamilyView, scheduleActive: boolean): SealAction {
  if (family.manual) return isOpenEnded(family.manual) ? 'open' : 'stop';
  if (scheduleActive) return 'release';
  if (family.activeUntil !== null) return null;
  return family.count > 0 ? 'seal' : null;
}

/**
 * One family on the App Blocker screen (Opal's rule card, AppBlock's schedule card): the sealed
 * gate lit when it blocks, its name, what it does now, what else seals it, its apps as icons, and
 * its lock.
 */
export function FamilyCard({
  family,
  action,
  canSeal,
  busy,
  onOpen,
  onAction,
}: {
  family: BlockerFamilyView;
  action: SealAction;
  /** False while another manual block runs, or blocking is not ready. */
  canSeal: boolean;
  busy: boolean;
  onOpen: () => void;
  onAction: () => void;
}) {
  const { colors, palette } = useTheme();
  const now = useNow(family.manual ? 1000 : 30_000);
  const active = family.activeUntil !== null;
  const progress = familyProgress(family, now);
  const triggers = familyTriggers(family);

  // The card opens the family; the round action is a sibling, never a button inside a button.
  // Same glow frame as the quest cards: a soft corner light while open, and once sealed the
  // finished look (lit border, halo) with a light travelling round it.
  return (
    <QuestCardGlow color={palette.secondary} paint={colors} done={active} effect={active ? 'travel' : 'pulsar'}>
    <View style={styles.card}>
      <Pressable
        onPress={() => {
          playUiEffect('button');
          onOpen();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${family.name}, ${familyStatus(family, now)}`}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <SealMedallion size={64} progress={progress} icon={sealIconOf(family)} dimmed={!active} />
        <View style={styles.body}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {family.name}
          </Text>
          <Text style={[styles.status, { color: active ? palette.secondary : colors.textMuted }]} numberOfLines={1}>
            {familyStatus(family, now)}
          </Text>
          {triggers.length > 0 ? (
            <View style={styles.tags}>
              {triggers.map((tag) => (
                <View key={tag.icon} style={[styles.tag, { borderColor: withAlpha(colors.text, 0.16) }]}>
                  <MaterialCommunityIcons name={tag.icon} size={13} color={colors.textMuted} />
                  <Text style={[styles.tagText, { color: colors.textMuted }]} numberOfLines={1}>
                    {tag.label}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          <FamilyApps selectionId={family.id} selection={family.selection} />
        </View>
      </Pressable>
      {action === null ? (
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textFaint} />
      ) : (
        <SealToggle action={action} disabled={busy || (action === 'seal' && !canSeal)} onPress={onAction} />
      )}
    </View>
    </QuestCardGlow>
  );
}

/** The round lock: closed padlock = seal now, open padlock (lit) = sealed, tap to open. */
export function SealToggle({ action, disabled, onPress }: { action: Exclude<SealAction, null>; disabled: boolean; onPress: () => void }) {
  const icon = action === 'seal' ? 'lock' : action === 'stop' ? 'stop' : 'lock-open-variant';
  const label =
    action === 'seal'
      ? en.blocker.families.sealNow
      : action === 'open'
        ? en.blocker.families.openSeal
        : action === 'stop'
          ? en.blocker.families.stop
          : en.blocker.schedules.skip;
  return <RoundAction icon={icon} label={label} disabled={disabled} onPress={onPress} accent={action !== 'seal'} />;
}

export function RoundAction({
  icon,
  label,
  disabled,
  accent,
  onPress,
}: {
  icon: 'lock' | 'stop' | 'lock-open-variant';
  label: string;
  disabled: boolean;
  accent?: boolean;
  onPress: () => void;
}) {
  const { colors, palette } = useTheme();
  const tint = accent ? palette.secondary : colors.text;
  return (
    <Pressable
      onPress={() => {
        playUiEffect('filterSmall');
        onPress();
      }}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.action,
        { borderColor: withAlpha(tint, 0.5), backgroundColor: withAlpha(tint, accent ? 0.12 : 0.04) },
        disabled && styles.disabled,
        pressed && { transform: [{ scale: 0.94 }] },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={tint} />
    </Pressable>
  );
}

/** Dashed "new family" row closing the list. */
export function NewFamilyRow({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.newRow,
        { borderColor: withAlpha(colors.text, 0.22) },
        pressed && { backgroundColor: withAlpha(colors.text, 0.05) },
        disabled && styles.disabled,
      ]}
    >
      <MaterialCommunityIcons name="plus" size={22} color={colors.textMuted} />
      <Text style={[styles.newLabel, { color: colors.textMuted }]}>{en.blocker.families.add}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
  },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  pressed: { opacity: 0.75 },
  body: { flex: 1, gap: 4 },
  name: { fontFamily: font.title, fontSize: 22, lineHeight: 26 },
  status: { ...type.caption, fontVariant: ['tabular-nums'] },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  tagText: { ...type.caption, fontSize: 12, flexShrink: 1 },
  action: {
    width: touch.min,
    height: touch.min,
    borderRadius: touch.min / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
  newRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    minHeight: 56,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  newLabel: { fontFamily: font.titleMedium, fontSize: 20 },
});
