import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { toLocalDate } from '../../domain/time/localDate';
import { useAccount } from '../../hooks/useAccount';
import { useDatabaseMode } from '../../hooks/useDatabaseMode';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { useSyncState } from '../../hooks/useSyncState';
import { en, formatDayShort, formatTimeOfDay } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { deleteCloudAccount, signOutOfCloud } from '../../services/sync/accountService';
import { AuthError } from '../../services/sync/authClient';
import { syncNow } from '../../services/sync/syncStatus';
import { ConfirmDialog } from '../../ui/blocker/ConfirmDialog';
import { Button } from '../../ui/components/Button';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { ListGroup, ListRow, ListValueRow } from '../../ui/components/ListRow';
import { SettingsSection } from '../../ui/components/SettingsSection';
import { useSettingsScreenStyles } from '../../ui/settings/useSettingsScreenStyles';
import { useTheme } from '../../ui/theme/ThemeProvider';

function formatSyncedAt(ms: number): string {
  const day = toLocalDate(ms);
  return day === toLocalDate(systemClock.now())
    ? formatTimeOfDay(ms)
    : `${formatDayShort(day)} ${formatTimeOfDay(ms)}`;
}

/** Settings › Account & backup: the optional account, the backup state, sign out, delete account. Same rows as the other settings pages. */
export default function SettingsAccountScreen() {
  const db = useDb();
  const router = useRouter();
  const { colors } = useTheme();
  const { isDemo } = useDatabaseMode();
  const styles = useSettingsScreenStyles();
  const sync = useSyncState();
  const { account, error } = useAccount();
  const [busy, run] = useSingleFlight();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const removeAccount = async () => {
    try {
      await deleteCloudAccount(db);
      setConfirmDelete(false);
      setDeleted(true);
    } catch (err) {
      setConfirmDelete(false);
      const code = err instanceof AuthError ? err.code : null;
      setDeleteError(
        code === 'network'
          ? en.cloud.deleteErrors.network
          : code === 'expired'
            ? en.cloud.deleteErrors.expired
            : en.cloud.deleteErrors.failed,
      );
    }
  };

  const status =
    sync.kind === 'syncing'
      ? en.cloud.syncing
      : sync.kind === 'done'
        ? `${en.cloud.synced} · ${formatSyncedAt(sync.at)}`
        : sync.kind === 'error'
          ? null
          : en.cloud.neverSynced;

  return (
    <ScrollView contentContainerStyle={styles.featurePage}>
      <FeatureScreenHeader title={en.cloud.title} showBack />

      {isDemo ? (
        <View style={styles.panelTight}>
          <Text style={styles.muted}>{en.cloud.demoUnavailable}</Text>
          <Button label={en.demo.leave} icon="database-check" onPress={() => router.push('/settings/data')} />
        </View>
      ) : account === undefined ? null : account ? (
        <>
          <SettingsSection title={en.cloud.accountSection}>
            <ListGroup>
              {account.name ? <ListValueRow icon="account-outline" label={en.cloud.name} value={account.name} /> : null}
              <ListValueRow icon="email-outline" label={en.cloud.email} value={account.email} separated={Boolean(account.name)} />
              <ListRow
                icon="lock-reset"
                label={en.cloud.changePassword}
                separated
                onPress={() => router.push('/auth/change-password')}
              />
            </ListGroup>
          </SettingsSection>

          <SettingsSection title={en.cloud.backupSection}>
            <ListGroup>
              <ListValueRow
                icon={sync.kind === 'error' ? 'cloud-alert-outline' : 'cloud-check-outline'}
                label={en.cloud.status}
                value={status ?? undefined}
              />
              <ListRow
                icon="cloud-upload-outline"
                label={en.cloud.syncNow}
                separated
                showChevron={false}
                trailing={sync.kind === 'syncing' ? <ActivityIndicator size="small" color={colors.secondary} /> : null}
                onPress={() => {
                  if (sync.kind !== 'syncing') void syncNow(db);
                }}
              />
            </ListGroup>
            {sync.kind === 'error' ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {en.cloud.errors[sync.code]}
              </Text>
            ) : null}
          </SettingsSection>

          <View style={styles.panelTight}>
            <ListGroup>
              <ListRow
                icon="logout"
                label={en.cloud.signOut}
                showChevron={false}
                onPress={() => {
                  if (!busy) void run(() => signOutOfCloud(db));
                }}
              />
            </ListGroup>
            <Text style={styles.note}>{en.cloud.signOutNote}</Text>
          </View>

          <View style={styles.panelTight}>
            <ListGroup>
              <ListRow
                icon="account-remove-outline"
                label={en.cloud.deleteAccount}
                showChevron={false}
                onPress={() => {
                  setDeleteError(null);
                  setConfirmDelete(true);
                }}
              />
            </ListGroup>
            {deleteError ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {deleteError}
              </Text>
            ) : null}
            <Text style={styles.note}>{en.cloud.deleteNote}</Text>
          </View>

          <ConfirmDialog
            visible={confirmDelete}
            icon="account-remove-outline"
            title={en.cloud.deleteTitle}
            body={en.cloud.deleteBody}
            keepLabel={en.cloud.deleteKeep}
            confirmLabel={en.cloud.deleteConfirm}
            busy={busy}
            onKeep={() => setConfirmDelete(false)}
            onConfirm={() => {
              if (!busy) void run(removeAccount);
            }}
          />
        </>
      ) : (
        <SettingsSection title={en.cloud.signedOutSection}>
          {deleted ? (
            <Text style={styles.success} accessibilityLiveRegion="polite">
              {en.cloud.deleted}
            </Text>
          ) : null}
          <Text style={styles.muted}>{en.cloud.intro}</Text>
          {error ? <Text style={styles.error}>{en.cloud.errors[error]}</Text> : null}
          <ListGroup>
            <ListRow icon="login" label={en.cloud.signIn} onPress={() => router.push('/auth/sign-in')} />
            <ListRow icon="account-plus-outline" label={en.cloud.signUp} separated onPress={() => router.push('/auth/sign-up')} />
          </ListGroup>
        </SettingsSection>
      )}
    </ScrollView>
  );
}
