import { ScrollView, StyleSheet } from 'react-native';

import { useSettingsScreenStyles } from '../../ui/settings/useSettingsScreenStyles';
import { SkillTemplateGallery } from '../../ui/why/SkillTemplateGallery';

/** Ready-made skill trees to start an objective from. */
export default function SkillTemplatesScreen() {
  const page = useSettingsScreenStyles();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={page.featurePage}>
      <SkillTemplateGallery />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
