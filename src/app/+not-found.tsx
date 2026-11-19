import { type Href, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { en } from '../i18n/en';
import { Button } from '../ui/components/Button';
import { Panel } from '../ui/components/Panel';
import { colors, panelAlpha, space, type } from '../ui/theme/tokens';

/** Any unknown link (old deep link, typo, removed screen) lands here instead of Expo's debug page. */
export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Panel alpha={panelAlpha.solid} style={styles.panel}>
        <Text style={styles.title} accessibilityRole="header">
          {en.notFound.title}
        </Text>
        <Text style={styles.body}>{en.notFound.body}</Text>
      </Panel>
      <Button label={en.notFound.home} onPress={() => router.replace('/' as Href)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.md },
  panel: { padding: space.lg, gap: space.sm },
  title: { ...type.title, color: colors.text, textAlign: 'center' },
  body: { ...type.body, color: colors.textMuted, textAlign: 'center' },
});
