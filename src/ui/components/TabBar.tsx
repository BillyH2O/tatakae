import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { touchAmbientPlayback } from '../../services/ambientPlayback';
import { useTheme } from '../theme/ThemeProvider';
import { tabBarUi } from '../theme/tokens';
import { TourAnchor } from '../tour/tourAnchors';
import { FrostBlur, frostTint } from './Frost';
import { tabForPath, type TabPath } from './tabBarPaths';
import { TabIcon, type TabIconName } from './TabIcon';

export { isMainTabPath, tabForPath } from './tabBarPaths';

export const TABS: readonly { path: TabPath; label: string; icon: TabIconName; large?: boolean }[] = [
  { path: '/', label: en.tabs.home, icon: 'accueil' },
  { path: '/stats', label: en.tabs.stats, icon: 'profil', large: true },
  { path: '/training', label: en.tabs.training, icon: 'aventure', large: true },
  { path: '/leaderboard', label: en.tabs.leaderboard, icon: 'classement' },
  { path: '/profile', label: en.tabs.profile, icon: 'reglages' },
];

/** Navigates the app; the bar itself is `TabBarView`. */
export function TabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    // The guided tour spotlights the whole bar in one step.
    <TourAnchor id="tabs">
      <TabBarView
        current={tabForPath(pathname)}
        bottomInset={insets.bottom}
        onSelect={(path) => {
          playUiEffect('tab');
          void touchAmbientPlayback();
          if (pathname !== path) router.navigate(path);
        }}
      />
    </TourAnchor>
  );
}

export type TabBarViewProps = {
  current: TabPath;
  bottomInset: number;
  onSelect: (path: TabPath) => void;
  /** Frosted-glass bar over a blur of what sits behind. */
  frost?: boolean;
};

/** Five icon tabs. The active one is slightly larger. */
export function TabBarView({ current, bottomInset, onSelect, frost = false }: TabBarViewProps) {
  const { palette, colors } = useTheme();
  const active = palette.secondary;

  return (
    <View
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(bottomInset, tabBarUi.paddingBottomMin),
          backgroundColor: frost ? frostTint(colors.bg) : colors.bg,
          borderTopColor: colors.border,
        },
      ]}
      role="tablist"
    >
      {frost ? <FrostBlur /> : null}
      {TABS.map((tab) => {
        const focused = tab.path === current;
        const color = focused ? active : colors.textMuted;
        return (
          <Pressable
            key={tab.path}
            onPress={() => onSelect(tab.path)}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            role="tab"
            aria-selected={focused}
            aria-label={tab.label}
          >
            <View style={styles.glyph}>
              <TabIcon
                name={tab.icon}
                size={(focused ? tabBarUi.iconFocused : tabBarUi.icon) * (tab.large ? tabBarUi.iconLargeScale : 1)}
                color={color}
                glow={focused ? active : undefined}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: tabBarUi.borderWidth,
    paddingTop: tabBarUi.paddingTop,
    overflow: 'visible',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: tabBarUi.minHeight,
    overflow: 'visible',
  },
  pressed: {
    opacity: 0.72,
  },
  glyph: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
});
