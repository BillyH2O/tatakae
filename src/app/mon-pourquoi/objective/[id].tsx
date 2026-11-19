import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { listWhyDomains } from '../../../db/repositories';
import type { WhyDomain } from '../../../domain/types';
import { useQuery } from '../../../hooks/useQuery';
import { en } from '../../../i18n/en';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { WhyRoadmap } from '../../../ui/why/WhyRoadmap';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';

function findObjective(domains: readonly WhyDomain[], id: string) {
  for (const domain of domains) {
    const objective = domain.objectives.find((item) => item.id === id);
    if (objective) return { domain, objective };
  }
  return null;
}

export default function WhyObjectiveScreen() {
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(raw) ? raw[0] : raw;
  const query = useQuery(['why'], listWhyDomains);
  const styles = useSettingsScreenStyles();
  const found = id ? findObjective(query.data ?? [], id) : null;

  if (!found) {
    return (
      <View style={local.missing}>
        <FeatureScreenHeader title={en.monPourquoi.objectivesTitle} showBack />
        <Text style={styles.muted}>{query.loading ? '…' : en.monPourquoi.missingObjective}</Text>
      </View>
    );
  }

  return <WhyRoadmap key={found.objective.id} domain={found.domain} objective={found.objective} />;
}

const local = StyleSheet.create({
  missing: { flex: 1, paddingHorizontal: 16, paddingTop: 8, gap: 12 },
});
