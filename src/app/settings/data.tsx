import { useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { REAL_DB_NAME, DEMO_DB_NAME } from '../../config/databaseNames';
import { useDatabaseMode } from '../../hooks/useDatabaseMode';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { canSwitchDatabase, regenerateDemoData } from '../../services/demo/demoMode';
import { newId } from '../../services/ids';
import { AdminOnly } from '../../ui/admin/AdminOnly';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { ListGroup, ListRow } from '../../ui/components/ListRow';
import { useSettingsScreenStyles } from '../../ui/settings/useSettingsScreenStyles';

/** Admin only, except while in demo mode (so anyone who is in it can leave). */
export default function SettingsDataRoute() {
  const { isDemo } = useDatabaseMode();
  return (
    <AdminOnly allow={isDemo}>
      <SettingsDataScreen />
    </AdminOnly>
  );
}

function SettingsDataScreen() {
  const db = useDb();
  const mode = useDatabaseMode();
  const styles = useSettingsScreenStyles();
  const [busy, run] = useSingleFlight();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const switchTo = (target: typeof REAL_DB_NAME | typeof DEMO_DB_NAME) =>
    run(async () => {
      setMessage(null);
      try {
        const allowed = await canSwitchDatabase(db);
        if (!allowed.ok) {
          setMessage({ text: en.demo.sessionActive, error: true });
          return;
        }
        mode.switchTo(target);
      } catch {
        setMessage({ text: en.demo.failed, error: true });
      }
    });

  const regenerate = () =>
    run(async () => {
      setMessage(null);
      try {
        const result = await regenerateDemoData(db, systemClock, newId, mode.name);
        setMessage(
          result.ok ? { text: en.demo.regenerated, error: false } : { text: en.demo.sessionActive, error: true },
        );
      } catch {
        setMessage({ text: en.demo.failed, error: true });
      }
    });

  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <FeatureScreenHeader title={en.demo.title} showBack />
      <Text style={styles.muted}>{en.demo.intro}</Text>
      <Text style={styles.body}>{mode.isDemo ? en.demo.statusDemo : en.demo.statusReal}</Text>
      <ListGroup>
        {mode.isDemo ? (
          <ListRow
            icon="refresh"
            label={en.demo.regenerate}
            showChevron={false}
            onPress={() => {
              if (!busy) void regenerate();
            }}
          />
        ) : null}
        <ListRow
          icon={mode.isDemo ? 'database-check' : 'database-eye-outline'}
          label={mode.isDemo ? en.demo.leave : en.demo.enter}
          separated={mode.isDemo}
          showChevron={false}
          onPress={() => {
            if (!busy) void switchTo(mode.isDemo ? REAL_DB_NAME : DEMO_DB_NAME);
          }}
        />
      </ListGroup>
      {busy ? <Text style={styles.muted}>{en.demo.working}</Text> : null}
      {message ? (
        <Text style={message.error ? styles.error : styles.success} accessibilityLiveRegion="polite">
          {message.text}
        </Text>
      ) : null}
    </ScrollView>
  );
}
