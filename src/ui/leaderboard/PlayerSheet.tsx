import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LeaderboardEntry } from '../../domain/leaderboard';
import { REPORT_NOTE_MAX, REPORT_REASONS, type ReportReason } from '../../domain/leaderboardModeration';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { systemClock } from '../../services/clock';
import { blockPlayer, reportPlayer, type ReportOutcome } from '../../services/leaderboardModerationService';
import { AppTextInput } from '../components/AppTextInput';
import { levelFromXp } from '../../domain/xp';
import { en, formatDurationCompact } from '../../i18n/en';
import { Button } from '../components/Button';
import { LevelXpBar } from '../components/LevelXpBar';
import { ProfileAvatarFrame } from '../components/ProfileAvatarFrame';
import { ProgressBar } from '../components/ProgressBar';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { border, leaderboardUi, rpgFont, space } from '../theme/tokens';
import { LeaderboardAvatar } from './LeaderboardAvatar';
import { LeaderboardSheet } from './LeaderboardSheet';

const t = en.leaderboard;
const p = t.player;
const m = t.moderation;

const percent = (ratio: number) => `${Math.round(ratio * 100)} %`;

/**
 * A player's card: portrait, level, Power and what it is made of, the measured facts. Another
 * player's card can report or block them (`canModerate`: not me, not a demo player).
 */
export function PlayerSheet({
  entry,
  isMe,
  canModerate,
  onClose,
}: {
  entry: LeaderboardEntry | null;
  isMe: boolean;
  canModerate: boolean;
  onClose: () => void;
}) {
  const { colors, palette } = useTheme();
  const metal = entry && entry.rank <= 3 ? leaderboardUi.tiers[entry.rank - 1] : undefined;
  const accent = metal ?? palette.secondary;
  // The report form opens in place of the card; reset each time another player is opened.
  const [reporting, setReporting] = useState<string | null>(null);
  const db = useDb();
  const [busy, run] = useSingleFlight();
  const close = () => {
    setReporting(null);
    onClose();
  };
  const block = (target: LeaderboardEntry) =>
    run(async () => {
      await blockPlayer(db, systemClock, { playerId: target.playerId, pseudo: target.pseudo });
      close();
    });

  return (
    <LeaderboardSheet visible={entry !== null} onClose={close} accent={accent}>
      {entry && reporting === entry.playerId ? (
        <ReportForm entry={entry} onBlock={() => void block(entry)} onDone={close} onCancel={() => setReporting(null)} />
      ) : entry ? (
        <>
          <View style={styles.head}>
            <ProfileAvatarFrame size={leaderboardUi.sheetAvatar} accent={accent}>
              <LeaderboardAvatar url={entry.avatarUrl} size={leaderboardUi.sheetAvatar} />
            </ProfileAvatarFrame>
            <View style={styles.identity}>
              <Text style={[styles.rank, { color: accent, textShadowColor: withAlpha(accent, 0.6) }]}>
                {t.rank(entry.rank)}
              </Text>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={2} accessibilityRole="header">
                {entry.pseudo}
                {isMe ? <Text style={{ color: palette.secondary }}>{` · ${t.you}`}</Text> : null}
              </Text>
              <Text style={[styles.xp, { color: colors.textMuted }]}>
                {`${t.level(entry.level)} · ${p.xp(entry.totalXp)}`}
              </Text>
              <LevelXpBar progress={levelFromXp(entry.totalXp).progress} />
            </View>
          </View>

          <View style={[styles.power, { borderColor: withAlpha(accent, 0.35) }]}>
            <View style={styles.powerHead}>
              <Text style={[styles.powerLabel, { color: colors.textMuted }]}>{p.power}</Text>
              <Text style={[styles.powerValue, { color: colors.text }]}>
                {entry.power}
                <Text style={[styles.powerMax, { color: colors.textFaint }]}> / 1000</Text>
              </Text>
            </View>
            <Part label={p.breakdown.focus} ratio={entry.parts.focus} color={accent} />
            <Part label={p.breakdown.consistency} ratio={entry.parts.consistency} color={accent} />
            <Part label={p.breakdown.screen} ratio={entry.parts.screen} color={accent} />
          </View>

          <View style={styles.facts}>
            <Fact label={p.focus} value={formatDurationCompact(entry.focusSec)} />
            <View style={[styles.divider, { backgroundColor: colors.divider }]} />
            <Fact label={p.activeDays} value={t.days(entry.activeDays, entry.periodDays)} />
            <View style={[styles.divider, { backgroundColor: colors.divider }]} />
            <Fact
              label={p.screen}
              value={entry.screenAvgSec === null ? t.noScreen : formatDurationCompact(entry.screenAvgSec)}
            />
          </View>

          {isMe && entry.moderated ? (
            <Text style={[styles.note, { color: colors.warning }]}>{m.youModerated}</Text>
          ) : null}

          {canModerate && !isMe ? (
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button label={m.report} icon="flag-outline" variant="ghost" onPress={() => setReporting(entry.playerId)} />
              </View>
              <View style={styles.action}>
                <Button
                  label={m.block}
                  icon="account-cancel-outline"
                  variant="ghost"
                  loading={busy}
                  onPress={() => void block(entry)}
                />
              </View>
            </View>
          ) : null}
          {canModerate && !isMe ? <Text style={[styles.note, { color: colors.textFaint }]}>{m.blockHint}</Text> : null}

          <Button label={p.close} variant="ghost" onPress={close} />
        </>
      ) : null}
    </LeaderboardSheet>
  );
}

/** Reason, optional details, send; after sending, an offer to also block. */
function ReportForm({
  entry,
  onBlock,
  onDone,
  onCancel,
}: {
  entry: LeaderboardEntry;
  onBlock: () => void;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { colors, palette } = useTheme();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [outcome, setOutcome] = useState<ReportOutcome | null>(null);
  const [busy, run] = useSingleFlight();

  if (outcome === 'sent') {
    return (
      <>
        <Text style={[styles.formTitle, { color: colors.text }]} accessibilityRole="header">
          {m.reportTitle}
        </Text>
        <Text style={[styles.formBody, { color: colors.textMuted }]} accessibilityLiveRegion="polite">
          {m.sent}
        </Text>
        <Button label={m.sentAndBlock} icon="account-cancel-outline" onPress={onBlock} />
        <Button label={p.close} variant="ghost" onPress={onDone} />
      </>
    );
  }

  const send = () =>
    run(async () => {
      if (!reason) return;
      setOutcome(await reportPlayer(entry.playerId, reason, note));
    });

  return (
    <>
      <Text style={[styles.formTitle, { color: colors.text }]} accessibilityRole="header">
        {m.reportTitle}
      </Text>
      <Text style={[styles.formBody, { color: colors.textMuted }]}>
        {`${entry.pseudo} · ${m.reportBody}`}
      </Text>
      <View style={styles.reasons} accessibilityRole="radiogroup">
        {REPORT_REASONS.map((option) => {
          const picked = option === reason;
          return (
            <Pressable
              key={option}
              onPress={() => setReason(option)}
              accessibilityRole="radio"
              aria-checked={picked}
              style={[
                styles.reason,
                {
                  borderColor: picked ? palette.secondary : colors.cellBorder,
                  backgroundColor: picked ? withAlpha(palette.secondary, 0.14) : 'transparent',
                },
              ]}
            >
              <Text style={[styles.reasonText, { color: colors.text }]}>{m.reasons[option]}</Text>
            </Pressable>
          );
        })}
      </View>
      <AppTextInput
        value={note}
        onChangeText={setNote}
        placeholder={m.notePlaceholder}
        placeholderTextColor={colors.textFaint}
        maxLength={REPORT_NOTE_MAX}
        multiline
        style={[styles.noteInput, { color: colors.text, borderColor: colors.cellBorder }]}
        accessibilityLabel={m.notePlaceholder}
      />
      {outcome ? (
        <Text style={[styles.note, { color: colors.danger }]} accessibilityLiveRegion="polite">
          {m.errors[outcome]}
        </Text>
      ) : null}
      <Button label={m.send} icon="flag-outline" disabled={!reason} loading={busy} onPress={() => void send()} />
      <Button label={m.cancel} variant="ghost" onPress={onCancel} />
    </>
  );
}

function Part({ label, ratio, color }: { label: string; ratio: number | null; color: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.part}>
      <View style={styles.partHead}>
        <Text style={[styles.partLabel, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.partValue, { color: ratio === null ? colors.textFaint : colors.textMuted }]}>
          {ratio === null ? p.neutral : percent(ratio)}
        </Text>
      </View>
      <ProgressBar progress={ratio ?? 0.5} height={6} color={ratio === null ? colors.textFaint : color} />
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fact}>
      <Text style={[styles.factValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.factLabel, { color: colors.textMuted }]} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  identity: { flex: 1, minWidth: 0, gap: 4 },
  rank: {
    fontFamily: font.button,
    fontSize: 15,
    letterSpacing: 1.5,
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 0 },
  },
  name: { fontFamily: rpgFont.display, fontSize: 28, lineHeight: 32 },
  xp: { fontFamily: font.body, fontSize: 13, lineHeight: 17, marginBottom: 2 },
  power: { borderWidth: border.thin, borderRadius: 14, padding: space.md, gap: space.sm },
  powerHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  powerLabel: { fontFamily: font.button, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase' },
  powerValue: { fontFamily: rpgFont.display, fontSize: 34, lineHeight: 38, fontVariant: ['lining-nums', 'tabular-nums'] },
  powerMax: { fontFamily: font.body, fontSize: 13 },
  part: { gap: 4 },
  partHead: { flexDirection: 'row', justifyContent: 'space-between' },
  partLabel: { fontFamily: font.bodyMedium, fontSize: 13 },
  partValue: { fontFamily: font.body, fontSize: 12, fontVariant: ['lining-nums', 'tabular-nums'] },
  facts: { flexDirection: 'row', alignItems: 'stretch' },
  fact: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: space.xs },
  factValue: { fontFamily: rpgFont.display, fontSize: 22, lineHeight: 26, fontVariant: ['lining-nums', 'tabular-nums'] },
  factLabel: { fontFamily: font.body, fontSize: 11, lineHeight: 14, textAlign: 'center' },
  divider: { width: border.hairline },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1 },
  note: { fontFamily: font.body, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  formTitle: { fontFamily: rpgFont.display, fontSize: 26, lineHeight: 30 },
  formBody: { fontFamily: font.body, fontSize: 14, lineHeight: 20 },
  reasons: { gap: space.sm },
  reason: { borderWidth: border.thin, borderRadius: 12, paddingHorizontal: space.md, paddingVertical: space.sm },
  reasonText: { fontFamily: font.bodyMedium, fontSize: 15 },
  noteInput: {
    borderWidth: border.thin,
    borderRadius: 12,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    minHeight: 64,
    fontFamily: font.body,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
