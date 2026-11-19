import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import {
  joinLeaderboard,
  type LeaderboardMembership,
  leaveLeaderboard,
  setLeaderboardPhotoShared,
} from '../../services/leaderboardService';
import { joinRefusal } from '../../services/leaderboardModerationService';
import { Button } from '../components/Button';
import { ProfileAvatarFrame } from '../components/ProfileAvatarFrame';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { leaderboardUi, rpgFont, space } from '../theme/tokens';
import { LeaderboardAvatar } from './LeaderboardAvatar';
import { LeaderboardSheet } from './LeaderboardSheet';

const s = en.leaderboard.sheet;
const PUBLIC_ICONS = ['account-outline', 'timer-sand', 'cellphone'] as const;

/** What joining makes public, the photo switch, and join / leave. */
export function JoinLeaderboardSheet({
  visible,
  membership,
  avatarUri,
  pseudo,
  onClose,
  onChanged,
}: {
  visible: boolean;
  membership: LeaderboardMembership | undefined;
  /** The local profile photo, to preview what others will see. */
  avatarUri: string | null;
  pseudo: string;
  onClose: () => void;
  /** After a join or a leave, so the board is read again. */
  onChanged: () => void;
}) {
  const db = useDb();
  const { colors, palette } = useTheme();
  const [busy, run] = useSingleFlight();
  const [error, setError] = useState<string | null>(null);
  const joined = membership?.joined ?? false;
  const [sharePhoto, setSharePhoto] = useState(membership?.sharePhoto ?? true);
  const shown = joined ? (membership?.sharePhoto ?? true) : sharePhoto;

  const attempt = (action: () => Promise<void>) =>
    run(async () => {
      setError(null);
      try {
        await action();
        onChanged();
        onClose();
      } catch (err) {
        const refusal = joinRefusal(err);
        setError(refusal === 'pseudo_rejected' ? s.pseudoRejected : refusal === 'banned' ? s.banned : s.failed);
      }
    });

  return (
    <LeaderboardSheet visible={visible} onClose={onClose}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {s.title}
      </Text>

      <View style={styles.preview}>
        <ProfileAvatarFrame size={leaderboardUi.meAvatar + 18}>
          <LeaderboardAvatar url={shown ? avatarUri : null} size={leaderboardUi.meAvatar + 18} />
        </ProfileAvatarFrame>
        <Text style={[styles.pseudo, { color: colors.text }]} numberOfLines={1}>
          {pseudo}
        </Text>
      </View>

      <Text style={[styles.body, { color: colors.textMuted }]}>{s.body}</Text>
      <View style={styles.list}>
        {s.public.map((item, index) => (
          <View key={item} style={styles.item}>
            <MaterialCommunityIcons name={PUBLIC_ICONS[index] ?? 'circle-small'} size={16} color={palette.secondary} />
            <Text style={[styles.itemText, { color: colors.text }]}>{item}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.note, { color: colors.textFaint }]}>{s.notPublic}</Text>

      <View style={[styles.toggle, { borderColor: colors.cellBorder }]}>
        <View style={styles.toggleText}>
          <Text style={[styles.toggleLabel, { color: colors.text }]}>{s.sharePhoto}</Text>
          <Text style={[styles.note, { color: colors.textFaint }]}>{s.sharePhotoHint}</Text>
        </View>
        <Switch
          value={shown}
          disabled={busy}
          onValueChange={(next) => {
            if (!joined) setSharePhoto(next);
            else void run(() => setLeaderboardPhotoShared(db, systemClock, next));
          }}
          trackColor={{ true: palette.secondary, false: colors.track }}
          accessibilityLabel={s.sharePhoto}
        />
      </View>

      {joined ? null : (
        <View style={styles.rules}>
          <Text style={[styles.rulesTitle, { color: colors.text }]}>{s.rulesTitle}</Text>
          <Text style={[styles.note, { color: colors.textMuted }]}>{s.rules}</Text>
        </View>
      )}

      {error ? (
        <Text style={[styles.error, { color: colors.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      {joined ? (
        <>
          <Button label={s.close} onPress={onClose} />
          <Button
            label={s.leave}
            variant="danger"
            loading={busy}
            onPress={() => void attempt(() => leaveLeaderboard(db, systemClock))}
          />
          <Text style={[styles.note, styles.center, { color: colors.textFaint }]}>{s.leaveHint}</Text>
        </>
      ) : (
        <>
          <Button
            label={s.join}
            icon="trophy-outline"
            large
            loading={busy}
            onPress={() => void attempt(() => joinLeaderboard(db, systemClock, { sharePhoto }))}
          />
          <Button label={s.close} variant="ghost" onPress={onClose} />
        </>
      )}
    </LeaderboardSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: rpgFont.display, fontSize: 28, lineHeight: 32 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pseudo: { flex: 1, fontFamily: font.bodyMedium, fontSize: 17 },
  body: { fontFamily: font.body, fontSize: 14, lineHeight: 20 },
  list: { gap: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  itemText: { flex: 1, fontFamily: font.body, fontSize: 14, lineHeight: 19 },
  note: { fontFamily: font.body, fontSize: 12, lineHeight: 16 },
  center: { textAlign: 'center' },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: space.md,
  },
  toggleText: { flex: 1, gap: 2 },
  toggleLabel: { fontFamily: font.bodyMedium, fontSize: 15 },
  error: { fontFamily: font.body, fontSize: 13 },
  rules: { gap: 4 },
  rulesTitle: { fontFamily: font.bodyMedium, fontSize: 14 },
});
