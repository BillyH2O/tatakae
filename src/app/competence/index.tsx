import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { en } from '../../i18n/en';
import { useSettingsScreenStyles } from '../../ui/settings/useSettingsScreenStyles';
import { WhyTracker } from '../../ui/why/WhyTracker';

/** Skill trees: domains, objectives and roadmap entry (no Home slogan). */
export default function CompetenceScreen() {
  const page = useSettingsScreenStyles();

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={page.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <WhyTracker title={en.training.competence.title} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
