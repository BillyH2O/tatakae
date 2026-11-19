import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DEFAULT_SELECTION_ID } from '../../../domain/blocker/rules';
import type { SqlDb } from '../../../db/SqlDb';
import { useDb } from '../../../hooks/useDb';
import { useQuery } from '../../../hooks/useQuery';
import { useSingleFlight } from '../../../hooks/useSingleFlight';
import { en } from '../../../i18n/en';
import type { InstalledApp } from '../../../services/blocker/provider';
import { getSelection, listInstalledApps, pickAppSelection, saveAppSelection } from '../../../services/blockerService';
import { systemClock } from '../../../services/clock';
import { useBlockerOverview } from '../../../ui/blocker/useBlockerOverview';
import { playUiEffect } from '../../../ui/audio/playUiEffect';
import { unavailableReason } from '../../../ui/blocker/blockerText';
import { ListGroup, ListRow } from '../../../ui/components/ListRow';
import { canShowSelectionTokens, SelectionTokens } from '../../../ui/blocker/SelectionTokens';
import { Button } from '../../../ui/components/Button';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { withAlpha } from '../../../ui/theme/color';
import { useTheme } from '../../../ui/theme/ThemeProvider';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { space, type } from '../../../ui/theme/tokens';
import { AppTextInput } from '../../../ui/components/AppTextInput';

/**
 * Chooses the apps of a selection (`?selection=<id>`, default: the main blocked list). Android:
 * launchable apps listed by the system, with search. iOS: the private system picker.
 */
export default function BlockerAppsScreen() {
  const { selection: selectionParam, single } = useLocalSearchParams<{ selection?: string; single?: string }>();
  const selectionId = selectionParam || DEFAULT_SELECTION_ID;
  const overview = useBlockerOverview().data;
  const styles = useSettingsScreenStyles();

  if (!overview) {
    return (
      <View style={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.apps.title} showBack />
        <Text style={styles.muted}>…</Text>
      </View>
    );
  }
  if (!overview.capabilities.available) {
    return (
      <View style={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.apps.title} showBack />
        <Text style={styles.warning}>{unavailableReason(overview.capabilities)}</Text>
      </View>
    );
  }
  return overview.capabilities.usesSystemPicker ? (
    <IosPicker selectionId={selectionId} />
  ) : (
    <AndroidList selectionId={selectionId} single={single === '1'} />
  );
}

function IosPicker({ selectionId }: { selectionId: string }) {
  const db = useDb();
  const styles = useSettingsScreenStyles();
  const [busy, run] = useSingleFlight();
  const fetcher = useCallback((conn: SqlDb) => getSelection(conn, selectionId), [selectionId]);
  const selection = useQuery(['blocker'], fetcher).data ?? null;
  const [revision, setRevision] = useState(0);
  const empty = !selection || selection.appCount + selection.categoryCount + selection.domainCount === 0;
  const pick = () =>
    void run(async () => {
      await pickAppSelection(db, systemClock, selectionId);
      setRevision((value) => value + 1);
    });
  return (
    <ScrollView contentContainerStyle={styles.featurePage}>
      <FeatureScreenHeader title={en.blocker.apps.title} showBack />
      {canShowSelectionTokens ? (
        // Always mounted: items switched off stay listed so they can be switched on again.
        <View style={local.group}>
          <ListGroup>
            <SelectionTokens selectionId={selectionId} mode="list" revision={revision} />
            <ListRow icon="plus" label={en.blocker.apps.iosEdit} separated={!empty} showChevron={false} onPress={() => !busy && pick()} />
          </ListGroup>
          {empty ? <Text style={styles.note}>{en.blocker.apps.iosEmpty}</Text> : null}
        </View>
      ) : selection ? (
        <Text style={styles.body}>
          {en.blocker.apps.iosSummary(selection.appCount, selection.categoryCount, selection.domainCount)}
        </Text>
      ) : null}
      {!canShowSelectionTokens ? (
        <Button label={en.blocker.apps.iosEdit} variant={empty ? 'primary' : 'ghost'} icon="plus" loading={busy} onPress={pick} />
      ) : null}
      <Text style={styles.note}>{canShowSelectionTokens ? en.blocker.apps.iosPrivacy : en.blocker.apps.iosIntro}</Text>
    </ScrollView>
  );
}

function AndroidList({ selectionId, single }: { selectionId: string; single: boolean }) {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const { colors: theme } = useTheme();
  const [busy, run] = useSingleFlight();
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [chosen, setChosen] = useState<Set<string> | null>(null);
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let mounted = true;
    void Promise.all([listInstalledApps(), getSelection(db, selectionId)]).then(([list, selection]) => {
      if (!mounted) return;
      setApps(list);
      setChosen(new Set(selection?.packages ?? []));
    });
    return () => {
      mounted = false;
    };
  }, [db, selectionId]);

  const installed = useMemo(() => new Set((apps ?? []).map((app) => app.packageName)), [apps]);
  const missing = useMemo(
    () => (chosen && apps ? [...chosen].filter((pkg) => !installed.has(pkg)) : []),
    [apps, chosen, installed],
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const list = apps ?? [];
    return needle
      ? list.filter((app) => app.label.toLocaleLowerCase().includes(needle) || app.packageName.includes(needle))
      : list;
  }, [apps, query]);

  if (!apps || !chosen) {
    return (
      <View style={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.apps.title} showBack />
        <Text style={styles.muted}>{en.blocker.apps.loading}</Text>
      </View>
    );
  }

  const toggle = (pkg: string) => {
    setSaved(false);
    setChosen((current) => {
      const next = new Set(single ? [] : current ?? []);
      if (current?.has(pkg) && !single) next.delete(pkg);
      else next.add(pkg);
      return next;
    });
  };

  const save = () =>
    run(async () => {
      await saveAppSelection(db, systemClock, selectionId, [...chosen]);
      setSaved(true);
      if (selectionId !== DEFAULT_SELECTION_ID && router.canGoBack()) router.back();
    });

  return (
    <View style={local.root}>
      <View style={local.head}>
        <FeatureScreenHeader title={en.blocker.apps.title} showBack />
        <AppTextInput
          value={query}
          onChangeText={setQuery}
          placeholder={en.blocker.apps.search}
          placeholderTextColor={theme.textFaint}
          style={styles.input}
          accessibilityLabel={en.blocker.apps.search}
          autoCorrect={false}
        />
        <Text style={styles.label}>{en.blocker.apps.selected(chosen.size)}</Text>
        {missing.length > 0 ? (
          <Button
            label={`${en.blocker.apps.removeMissing} (${missing.length})`}
            variant="ghost"
            onPress={() =>
              setChosen((current) => new Set([...(current ?? [])].filter((pkg) => installed.has(pkg))))
            }
          />
        ) : null}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(app) => app.packageName}
        contentContainerStyle={local.list}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        ListEmptyComponent={<Text style={styles.muted}>{en.blocker.apps.empty}</Text>}
        renderItem={({ item }) => {
          const selected = chosen.has(item.packageName);
          return (
            <Pressable
              onPress={() => {
                playUiEffect('filterSmall');
                toggle(item.packageName);
              }}
              style={[local.row, { borderColor: theme.cellBorder }, selected && { backgroundColor: withAlpha(theme.action, 0.14) }]}
              accessibilityRole="checkbox"
              aria-checked={selected}
              accessibilityLabel={en.blocker.apps.selectA11y(item.label, selected)}
            >
              {item.iconUri ? (
                <Image source={{ uri: item.iconUri }} style={local.icon} />
              ) : (
                <MaterialCommunityIcons name="application-outline" size={32} color={theme.textMuted} />
              )}
              <Text style={[local.label, { color: theme.text }]} numberOfLines={1}>
                {item.label}
              </Text>
              <MaterialCommunityIcons
                name={selected ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={24}
                color={selected ? theme.secondary : theme.textMuted}
              />
            </Pressable>
          );
        }}
      />
      <View style={local.footer}>
        {saved ? <Text style={styles.saved}>{en.blocker.apps.saved}</Text> : null}
        <Button label={en.blocker.apps.save} loading={busy} disabled={busy} onPress={() => void save()} />
      </View>
    </View>
  );
}

const local = StyleSheet.create({
  root: { flex: 1 },
  group: { gap: space.xs },
  head: { paddingHorizontal: space.md, paddingTop: space.xs, gap: space.sm },
  list: { paddingHorizontal: space.md, paddingVertical: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: { width: 32, height: 32, borderRadius: 8 },
  label: { ...type.body, flex: 1 },
  footer: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.xs },
});
