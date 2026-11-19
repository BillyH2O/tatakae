// First: crash / speed monitoring starts before anything else loads.
import { withMonitoring } from '../services/monitoring';
import { DarkTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { DbProvider } from '../db/DbProvider';
import { AppHeader } from '../ui/components/AppHeader';
import { ScreenActivity } from '../ui/components/ScreenActivity';
import { StackScene } from '../ui/components/StackScene';
import { ScreenBackground } from '../ui/components/ScreenBackground';
import { BubbleTabBar } from '../ui/components/BubbleTabBar';
import { TabBar } from '../ui/components/TabBar';
import { useTrainingView } from '../ui/training/useTrainingView';
import { GuidedTour } from '../ui/tour/GuidedTour';
import { TabHints } from '../ui/tour/TabHints';
import { AmbiencePreferencesProvider } from '../ui/providers/AmbiencePreferencesProvider';
import { AnalyticsRuntime } from '../ui/providers/AnalyticsRuntime';
import { ProfileGate } from '../ui/providers/ProfileGate';
import { AmbientMusicRuntime } from '../ui/providers/AmbientMusicRuntime';
import { BlockerRuntime } from '../ui/providers/BlockerRuntime';
import { LeaderboardRuntime } from '../ui/providers/LeaderboardRuntime';
import { QuestBoardRuntime } from '../ui/providers/QuestBoardRuntime';
import { ScreenTimeRuntime } from '../ui/providers/ScreenTimeRuntime';
import { SessionRuntime } from '../ui/providers/SessionRuntime';
import { SyncRuntime } from '../ui/providers/SyncRuntime';
import { configureBlocker } from '../services/blockerService';
import { createBlockerProvider } from '../services/blocker/createProvider';
import { configureNotifications, setupNotifications } from '../services/notificationService';
import { createNotificationsPort } from '../services/notifications/createPort';
import { hideSplash } from '../ui/boot/splash';
import { SystemBootOverlay } from '../ui/boot/SystemBootOverlay';
import { FontGate, useFontsSettled } from '../ui/theme/fonts';
import { ThemeProvider as AccentThemeProvider, useTheme } from '../ui/theme/ThemeProvider';
import { veilForPath } from '../ui/theme/tokens';

// Platform adapter (no-op on web) and foreground handler/channels, installed before any screen renders.
configureNotifications(createNotificationsPort());
void setupNotifications();
// App Blocker: the native module when compiled in, otherwise an honest "unavailable" provider.
configureBlocker(createBlockerProvider());

/** Trial of the game-style footer; set to false to get the flat icon bar back. */
const USE_BUBBLE_TAB_BAR = false;

const NAV_THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent' },
};

/** Rendered under `DbProvider`, so only once the database is migrated: hides the launch screen as soon as the fonts are in too. */
function SplashRelease() {
  const fontsSettled = useFontsSettled();
  useEffect(() => {
    if (fontsSettled) hideSplash();
  }, [fontsSettled]);
  return null;
}

function RouteBackground() {
  return <ScreenBackground veil={veilForPath(usePathname())} />;
}

function AppShell() {
  const pathname = usePathname();
  // Onboarding and the account pages are full-screen scenes: no profile HUD, tab bar or tour.
  const onOnboarding =
    pathname === '/onboarding' || pathname.startsWith('/onboarding/') || pathname.startsWith('/auth/');
  const [trainingView] = useTrainingView();
  /** Profile HUD on all main routes; per-screen `FeatureScreenHeader` follows in scroll content. */
  const showHeader = !onOnboarding;
  /** The Training map and the skill tree sky run under the HUD instead of below it. */
  const floatHeader =
    (pathname === '/training' && trainingView === 'immersive') || pathname.startsWith('/mon-pourquoi/objective/');
  const showTabBar = !onOnboarding;

  return (
    <>
      {showHeader && !floatHeader ? <AppHeader /> : null}
      <View style={styles.body}>
        <Stack
          screenLayout={({ children }) => (
            <StackScene>
              <ScreenActivity>{children}</ScreenActivity>
            </StackScene>
          )}
          screenOptions={{
            headerShown: false,
            contentStyle: styles.transparent,
            animation: Platform.OS === 'web' ? 'default' : 'fade',
            animationDuration: 220,
          }}
        />
      </View>
      {showHeader && floatHeader ? (
        <View style={styles.floatingHeader} pointerEvents="box-none">
          <AppHeader />
        </View>
      ) : null}
      {showTabBar ? (USE_BUBBLE_TAB_BAR ? <BubbleTabBar /> : <TabBar />) : null}
      {/* Above the header and the tab bar: the tour points at both. */}
      {onOnboarding ? null : <GuidedTour />}
      {showTabBar ? <TabHints /> : null}
      <SessionRuntime />
      <BlockerRuntime />
      <ScreenTimeRuntime />
      <QuestBoardRuntime />
      <LeaderboardRuntime />
      <AmbientMusicRuntime />
      <SyncRuntime />
      <AnalyticsRuntime />
      {/* Above everything: the end of the onboarding switches the screen off, then on over Home. */}
      <SystemBootOverlay />
    </>
  );
}

/** Root chrome must sit inside `AccentThemeProvider` so `ScreenBackground` reads the active palette. */
function ThemedAppChrome() {
  const { colors } = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View style={styles.backgroundLayer} pointerEvents="none">
        <RouteBackground />
      </View>
      <View style={styles.foreground}>
        <ThemeProvider value={NAV_THEME}>
          <FontGate>
            <DbProvider>
              <SplashRelease />
              <AmbiencePreferencesProvider>
                <ProfileGate>
                  <AppShell />
                </ProfileGate>
              </AmbiencePreferencesProvider>
            </DbProvider>
          </FontGate>
        </ThemeProvider>
      </View>
    </View>
  );
}

function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <AccentThemeProvider>
        <ThemedAppChrome />
      </AccentThemeProvider>
    </>
  );
}

export default withMonitoring(RootLayout);

const styles = StyleSheet.create({
  root: { flex: 1, position: 'relative' },
  backgroundLayer: { ...StyleSheet.absoluteFill, zIndex: 0 },
  foreground: { flex: 1, zIndex: 1 },
  body: { flex: 1 },
  floatingHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
  transparent: { backgroundColor: 'transparent' },
});
