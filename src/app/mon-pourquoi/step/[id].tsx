import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { findWhyStepContext, listWhyDomains } from '../../../db/repositories';
import { useQuery } from '../../../hooks/useQuery';
import { en } from '../../../i18n/en';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { WhyStepDetailView } from '../../../ui/why/WhyStepDetailView';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';

export default function WhyStepScreen() {
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(raw) ? raw[0] : raw;
  const query = useQuery(['why'], listWhyDomains);
  const styles = useSettingsScreenStyles();
  const found = id ? findWhyStepContext(query.data ?? [], id) : null;

  if (!found) {
    return (
      <View style={local.missing}>
        <FeatureScreenHeader title={en.monPourquoi.stepDetailTitle} showBack />
        <Text style={styles.muted}>{query.loading ? '…' : en.monPourquoi.missingStep}</Text>
      </View>
    );
  }

  return <WhyStepDetailView key={found.step.id} domain={found.domain} objective={found.objective} step={found.step} />;
}

const local = StyleSheet.create({
  missing: { flex: 1, paddingHorizontal: 16, paddingTop: 8, gap: 12 },
});
