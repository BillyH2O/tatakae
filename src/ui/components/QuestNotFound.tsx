import { type Href, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { en } from '../../i18n/en';
import { goBackOr } from '../navigation/goBackOr';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { Button } from './Button';

interface Props {
  /** True while the quest is still being read: only the ellipsis is shown. */
  loading: boolean;
}

/**
 * Detail screens of a habit or a to-do whose id matches nothing (deleted, archived or a stale
 * link): says so and offers a way out instead of an endless "…".
 */
export function QuestNotFound({ loading }: Props) {
  const router = useRouter();
  const { colors: theme } = useTheme();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[styles.body, { color: theme.textMuted }]}>{loading ? '…' : en.quests.detail.notFound}</Text>
      {loading ? null : (
        <Button
          label={en.quests.detail.backToQuests}
          variant="ghost"
          onPress={() => goBackOr(router, '/quests' as Href)}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md },
  body: { ...type.body, textAlign: 'center' },
});
