import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { en } from '../../i18n/en';
import { getTimerSettings, saveTimerSettings } from '../../services/settingsService';
import { systemClock } from '../../services/clock';
import { FeatureScreenHeader, HeaderChip } from '../../ui/components/FeatureScreenHeader';
import { ListGroup } from '../../ui/components/ListRow';
import { SegmentedControl } from '../../ui/components/SegmentedControl';
import { SettingsSection } from '../../ui/components/SettingsSection';
import { useSettingsScreenStyles } from '../../ui/settings/useSettingsScreenStyles';
import { goBackOr } from '../../ui/navigation/goBackOr';

const focusOptions = PRODUCT.timer.focusPresetsMin.map((value) => ({
  value: String(value),
  label: en.onboarding.minutes(value),
}));
const breakOptions = PRODUCT.timer.breakPresetsMin.map((value) => ({
  value: String(value),
  label: en.onboarding.minutes(value),
}));

const keepOptions = [
  { value: 'off', label: en.settings.keepScreenOff },
  { value: 'on', label: en.settings.keepScreenOnLabel },
];

export default function SettingsTimerScreen() {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const { data, loading } = useQuery(['settings'], getTimerSettings);
  const [focus, setFocus] = useState<string | null>(null);
  const [brk, setBreak] = useState<string | null>(null);
  const [keepOn, setKeepOn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const focusValue = focus ?? (data ? String(data.defaultFocusMin) : String(PRODUCT.timer.defaultFocusMin));
  const keepValue = keepOn ?? (data ? (data.keepScreenOn ? 'on' : 'off') : PRODUCT.timer.keepScreenOnDefault ? 'on' : 'off');
  const breakValue = brk ?? (data ? String(data.defaultBreakMin) : String(PRODUCT.timer.defaultBreakMin));

  const save = async () => {
    setBusy(true);
    await saveTimerSettings(db, systemClock, {
      defaultFocusMin: Number(focusValue),
      defaultBreakMin: Number(breakValue),
      keepScreenOn: keepValue === 'on',
    });
    setBusy(false);
    goBackOr(router, '/settings' as Href);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>…</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <FeatureScreenHeader
        title={en.settings.timerTitle}
        showBack
        trailing={
          <HeaderChip
            icon="check"
            label={en.settings.save}
            accessibilityLabel={en.settings.save}
            effect="confirm"
            disabled={busy}
            onPress={() => void save()}
          />
        }
      />
      <SettingsSection title={en.settings.defaultFocus}>
        <ListGroup>
          <View style={styles.block}>
            <SegmentedControl options={focusOptions} value={focusValue} onChange={setFocus} />
          </View>
        </ListGroup>
      </SettingsSection>
      <SettingsSection title={en.settings.defaultBreak}>
        <ListGroup>
          <View style={styles.block}>
            <SegmentedControl options={breakOptions} value={breakValue} onChange={setBreak} />
          </View>
        </ListGroup>
      </SettingsSection>
      <SettingsSection title={en.settings.keepScreenOn}>
        <ListGroup>
          <View style={styles.block}>
            <SegmentedControl options={keepOptions} value={keepValue} onChange={setKeepOn} />
          </View>
        </ListGroup>
      </SettingsSection>
    </ScrollView>
  );
}
