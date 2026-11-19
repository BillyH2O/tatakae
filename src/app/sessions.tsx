import { type Href, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../config/product';
import type { StatsScope } from '../domain/stats';
import { useSessionHistory } from '../hooks/useStats';
import { en } from '../i18n/en';
import { Button } from '../ui/components/Button';
import { FilterChips } from '../ui/components/FilterChips';
import { Panel } from '../ui/components/Panel';
import { SessionRow } from '../ui/components/SessionRow';
import { colors, panelAlpha, space, type } from '../ui/theme/tokens';
import { goBackOr } from '../ui/navigation/goBackOr';

const SCOPE_OPTIONS = [
  { value: 'all', label: en.stats.scope.all },
  { value: 'habits', label: en.stats.scope.habits },
  { value: 'other', label: en.stats.scope.other },
] as const;

/** Finished sessions, newest first. Tapping one opens its correction screen. */
export default function SessionHistoryScreen() {
  const router = useRouter();
  const [limit, setLimit] = useState<number>(PRODUCT.stats.historyPageSize);
  const [scope, setScope] = useState<StatsScope>('all');
  const history = useSessionHistory(limit, scope);
  const openSession = useCallback(
    (id: string) => router.push({ pathname: '/session/[id]/edit', params: { id } }),
    [router],
  );

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Panel alpha={panelAlpha.solid} style={styles.panel}>
        <Text style={styles.title} accessibilityRole="header">
          {en.stats.history.title}
        </Text>
        <FilterChips
          options={SCOPE_OPTIONS}
          value={scope}
          onChange={(next) => {
            setScope(next);
            setLimit(PRODUCT.stats.historyPageSize);
          }}
          accessibilityLabel={en.stats.scope.a11y}
        />
        {history === undefined ? (
          <Text style={styles.caption}>{en.stats.loading}</Text>
        ) : history.items.length === 0 ? (
          <Text style={styles.body}>{en.stats.history.empty}</Text>
        ) : (
          history.items.map((item, index) => (
            <View key={item.id} style={index > 0 ? styles.divided : undefined}>
              <SessionRow item={item} onPress={openSession} />
            </View>
          ))
        )}
        {history?.hasMore ? (
          <Button
            label={en.stats.history.loadMore}
            variant="ghost"
            onPress={() => setLimit((current) => current + PRODUCT.stats.historyPageSize)}
          />
        ) : null}
      </Panel>
      <Button label={en.stats.add} onPress={() => router.push('/session/new')} />
      <Button label={en.common.back} variant="ghost" onPress={() => goBackOr(router, '/stats' as Href)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.lg },
  panel: { gap: space.sm },
  title: { ...type.title, color: colors.text, marginBottom: space.xs },
  caption: { ...type.caption, color: colors.textMuted },
  body: { ...type.body, color: colors.textMuted },
  divided: { borderTopWidth: 1, borderTopColor: colors.divider },
});
