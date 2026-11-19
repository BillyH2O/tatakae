import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { BlockerSelection } from '../../domain/blocker/types';
import { en } from '../../i18n/en';
import type { InstalledApp } from '../../services/blocker/provider';
import { listInstalledApps } from '../../services/blockerService';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { canShowSelectionTokens, SelectionTokens } from './SelectionTokens';

const MAX_ICONS = 6;
const ICON = 28;

// Installed apps change rarely: one listing per app launch is shared by every card.
let cached: Promise<InstalledApp[]> | null = null;

function useInstalledApps(enabled: boolean): InstalledApp[] {
  const [apps, setApps] = useState<InstalledApp[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let mounted = true;
    cached ??= listInstalledApps();
    void cached.then((list) => mounted && setApps(list));
    return () => {
      mounted = false;
    };
  }, [enabled]);
  return apps;
}

/**
 * The apps of a family as icons, like Opal's rule cards: drawn by iOS from its opaque tokens, or
 * the Android launcher icons of the chosen packages. Falls back to a count.
 */
export function FamilyApps({ selectionId, selection }: { selectionId: string; selection: BlockerSelection | null }) {
  const { colors } = useTheme();
  const packages = selection?.packages ?? [];
  const apps = useInstalledApps(!canShowSelectionTokens && packages.length > 0);
  const count = selection ? selection.appCount + selection.categoryCount + selection.domainCount : 0;

  if (count === 0) return <Text style={[styles.empty, { color: colors.textFaint }]}>{en.blocker.families.empty}</Text>;
  if (canShowSelectionTokens) {
    return (
      <View style={styles.native}>
        <SelectionTokens selectionId={selectionId} mode="preview" align="leading" revision={selection?.updatedAt ?? 0} />
      </View>
    );
  }
  const byPackage = new Map(apps.map((app) => [app.packageName, app]));
  const shown = packages.slice(0, MAX_ICONS);
  const extra = packages.length - shown.length;
  return (
    <View style={styles.row} accessibilityLabel={en.blocker.general.appsValue(count)}>
      {shown.map((name) => {
        const uri = byPackage.get(name)?.iconUri;
        return uri ? (
          <Image key={name} source={{ uri }} style={styles.icon} accessible={false} />
        ) : (
          <View key={name} style={[styles.icon, { backgroundColor: colors.track }]} />
        );
      })}
      {extra > 0 ? <Text style={[styles.extra, { color: colors.textMuted }]}>+{extra}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  native: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  icon: { width: ICON, height: ICON, borderRadius: 7, borderCurve: 'continuous' },
  extra: { ...type.caption, fontVariant: ['tabular-nums'] },
  empty: { ...type.caption },
});
