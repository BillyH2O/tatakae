import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { listWhyDomains } from '../../../db/repositories';
import { useDb } from '../../../hooks/useDb';
import { useQuery } from '../../../hooks/useQuery';
import { en } from '../../../i18n/en';
import { systemClock } from '../../../services/clock';
import { removeWhyObjective, saveWhyObjective } from '../../../services/whyService';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { OBJECTIVE_ICON } from '../../../ui/why/objectiveLook';
import { ObjectiveForm } from '../../../ui/why/ObjectiveForm';

/** Edit one objective on its own page, laid out like the new objective page, with Delete at the end. */
export default function EditObjectiveScreen() {
  const db = useDb();
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(raw) ? raw[0] : raw;
  const query = useQuery(['why'], listWhyDomains);
  const page = useSettingsScreenStyles();
  const domains = query.data ?? [];
  const domain = domains.find((item) => item.objectives.some((objective) => objective.id === id));
  const objective = domain?.objectives.find((item) => item.id === id);

  if (!domain || !objective) {
    return (
      <View style={styles.missing}>
        <FeatureScreenHeader title={en.monPourquoi.editObjective} showBack />
        <Text style={page.muted}>{query.loading ? '…' : en.monPourquoi.missingObjective}</Text>
      </View>
    );
  }

  return (
    <ObjectiveForm
      key={objective.id}
      title={en.monPourquoi.editObjective}
      domains={domains}
      initial={{
        title: objective.title,
        domainId: domain.id,
        icon: objective.icon ?? OBJECTIVE_ICON,
        color: objective.color,
        image: objective.image,
      }}
      wallpaperId={objective.id}
      submitLabel={en.common.save}
      onSubmit={(values) => saveWhyObjective(db, systemClock, objective.id, values)}
      onDelete={{ title: objective.title, run: () => removeWhyObjective(db, objective.id) }}
    />
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, paddingHorizontal: 16, paddingTop: 8, gap: 12 },
});
