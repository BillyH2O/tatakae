import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { en } from '../i18n/en';
import { AdminOnly } from '../ui/admin/AdminOnly';
import { FeatureScreenHeader } from '../ui/components/FeatureScreenHeader';
import { HolographicGameButton } from '../ui/components/HolographicGameButton';
import { SegmentedControl } from '../ui/components/SegmentedControl';
import { BannerLab } from '../ui/playground/BannerLab';
import { ButtonLab } from '../ui/playground/ButtonLab';
import { CardLab } from '../ui/playground/CardLab';
import { FooterLab } from '../ui/playground/FooterLab';
import { HeaderLab } from '../ui/playground/HeaderLab';
import { setOnboardingVersion } from '../ui/onboarding/onboardingVersion';
import { HomeCardLab } from '../ui/playground/HomeCardLab';
import { PaletteLab } from '../ui/playground/PaletteLab';
import { PlaygroundFrostProvider } from '../ui/playground/PlaygroundFrost';
import type { PlaygroundLayout } from '../ui/playground/PlaygroundGrid';
import { useTheme } from '../ui/theme/ThemeProvider';
import { playgroundUi, space } from '../ui/theme/tokens';

type SampleLook = 'off' | 'on';

type Tab = 'palette' | 'banners' | 'cards' | 'home' | 'buttons' | 'footers' | 'headers';

const TABS: readonly Tab[] = ['palette', 'banners', 'cards', 'home', 'buttons', 'footers', 'headers'];

const isTab = (value: unknown): value is Tab => TABS.includes(value as Tab);

/**
 * Component playground: banners, quest cards, Home cards, buttons, footers and headers in one place. The tab lives in the URL
 * (`/playground?tab=cards`) so a reload or a shared link opens the same lab. On a wide screen the
 * tabs and every filter sit in a left sidebar with its own scroll; on a phone they stack above.
 * `?frost=1` swaps the filter chips, primary buttons, quest cards, footers and headers for their
 * frosted-glass version, on the same fixed background, to compare with the shipped look.
 */
/** Admin only. */
export default function PlaygroundRoute() {
  return (
    <AdminOnly>
      <PlaygroundScreen />
    </AdminOnly>
  );
}

function PlaygroundScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= playgroundUi.wideMin;
  const params = useLocalSearchParams<{ tab?: string; frost?: string }>();
  const tab: Tab = isTab(params.tab) ? params.tab : 'banners';
  const frost = params.frost === '1';
  const copy = en.playground;

  const controls = (filters: ReactNode) => (
    <>
      <FeatureScreenHeader title={copy.title} showBack />
      <SegmentedControl<Tab>
        options={[
          { value: 'palette', label: copy.tabs.palette, icon: 'palette-outline' },
          { value: 'banners', label: copy.tabs.banners, icon: 'image-outline' },
          { value: 'cards', label: copy.tabs.cards, icon: 'cards-outline' },
          { value: 'home', label: copy.tabs.home, icon: 'home-outline' },
          { value: 'buttons', label: copy.tabs.buttons, icon: 'gesture-tap-button' },
          { value: 'footers', label: copy.tabs.footers, icon: 'dock-bottom' },
          { value: 'headers', label: copy.tabs.headers, icon: 'dock-top' },
        ]}
        value={tab}
        onChange={(next) => router.setParams({ tab: next })}
        accessibilityLabel={copy.tabs.a11y}
      />
      <SegmentedControl<SampleLook>
        options={[
          { value: 'off', label: copy.frost.off, icon: 'square-rounded-outline' },
          { value: 'on', label: copy.frost.on, icon: 'blur' },
        ]}
        value={frost ? 'on' : 'off'}
        onChange={(next) => router.setParams({ frost: next === 'on' ? '1' : undefined })}
        accessibilityLabel={copy.frost.a11y}
      />
      <HolographicGameButton
        label={copy.openOnboarding}
        onPress={() => {
          setOnboardingVersion('classic');
          router.push({ pathname: '/onboarding', params: { preview: '1' } });
        }}
        fullWidth
        tone="active"
        scheme="deep"
        edgeLight
      />
      <HolographicGameButton
        label={copy.openOnboardingV2}
        onPress={() => {
          setOnboardingVersion('v2');
          router.push({ pathname: '/onboarding', params: { preview: '1' } });
        }}
        fullWidth
        tone="active"
        scheme="deep"
        edgeLight
      />
      <HolographicGameButton
        label={copy.openOnboardingV3}
        onPress={() => {
          setOnboardingVersion('v3');
          router.push({ pathname: '/onboarding', params: { preview: '1' } });
        }}
        fullWidth
        tone="active"
        scheme="deep"
        edgeLight
      />
      <HolographicGameButton
        label={copy.openOnboardingV4}
        onPress={() => {
          setOnboardingVersion('v4');
          router.push({ pathname: '/onboarding', params: { preview: '1' } });
        }}
        fullWidth
        tone="active"
        scheme="deep"
        edgeLight
      />
      {filters}
    </>
  );

  const layout: PlaygroundLayout = (filters, samples) =>
    wide ? (
      <View style={styles.split}>
        <ScrollView
          style={[styles.sidebar, { borderRightColor: colors.border }]}
          contentContainerStyle={styles.sidebarContent}
        >
          {controls(filters)}
        </ScrollView>
        <ScrollView style={styles.main} contentContainerStyle={styles.mainContent}>
          {samples}
        </ScrollView>
      </View>
    ) : (
      <ScrollView contentContainerStyle={styles.stack}>
        {controls(filters)}
        {samples}
      </ScrollView>
    );

  const lab =
    tab === 'palette' ? (
      <PaletteLab place={layout} />
    ) : tab === 'banners' ? (
      <BannerLab place={layout} />
    ) : tab === 'cards' ? (
      <CardLab place={layout} />
    ) : tab === 'home' ? (
      <HomeCardLab place={layout} />
    ) : tab === 'buttons' ? (
      <ButtonLab place={layout} />
    ) : tab === 'footers' ? (
      <FooterLab place={layout} />
    ) : (
      <HeaderLab place={layout} />
    );

  return (
    <PlaygroundFrostProvider value={frost}>
      {lab}
    </PlaygroundFrostProvider>
  );
}

const styles = StyleSheet.create({
  stack: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    gap: space.lg,
  },
  split: { flex: 1, flexDirection: 'row' },
  sidebar: {
    width: playgroundUi.sidebarWidth,
    flexGrow: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  sidebarContent: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    gap: space.md,
  },
  main: { flex: 1 },
  mainContent: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.xl,
  },
});
