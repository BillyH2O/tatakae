import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { APP_STATE_KEYS } from '../../../config/appStateKeys';
import { periodRange } from '../../../domain/stats';
import { useStatsView } from '../../../hooks/useStats';
import { useToday } from '../../../hooks/useToday';
import { en, formatWeekRange } from '../../../i18n/en';
import { playUiEffect } from '../../audio/playUiEffect';
import { AppHeader } from '../../components/AppHeader';
import { FeatureScreenHeader } from '../../components/FeatureScreenHeader';
import { ScreenBackground } from '../../components/ScreenBackground';
import { StatsModeContent } from '../../components/StatsModeContent';
import { StatsToolbar } from '../../components/StatsToolbar';
import { TabBarView, tabForPath } from '../../components/TabBar';
import type { TabPath } from '../../components/tabBarPaths';
import { TrainingFeatureList } from '../../components/TrainingFeatureList';
import { PrepareView } from '../../focus/PrepareView';
import { withAlpha } from '../../theme/color';
import type { ThemeId } from '../../theme/palettes';
import { ThemePreview, useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space, trainingUi } from '../../theme/tokens';
import { TRAINING_BANNER_STYLE, useBannerStyle } from '../../why/bannerStyle';
import { TRAINING_DEMO_ITEMS } from './HookDemo';

const t = en.onboarding.features.universe;

/** Realms shown one after the other: far apart in colour, so each change reads at a glance. */
const REALMS: readonly ThemeId[] = ['kingdom', 'frost', 'emerald', 'crimson', 'nebula', 'sakura'];
/** Time on each realm, then a cross-fade to the next one (as long as the wallpaper's own fade). */
const SHOW_MS = 2800;
const CROSS_MS = 450;
/** Darkness at the heart of the oval behind the phones. */
const HALO_ALPHA = 0.85;
const NEXT_SIZE = 40;
/** The real screens are laid out at a phone's size, then scaled down into the mockups. */
const SCREEN_W = 390;
const SCREEN_H = 844;
const BEZEL = 5;
const SIDE_SCALE = 0.82;
const SIDE_TILT = 9;
const noop = () => undefined;

/** A phone frame around a screen laid out at `SCREEN_W` × `SCREEN_H`, scaled to `width`. */
function Phone({ width, children }: { width: number; children: ReactNode }) {
  const inner = width - BEZEL * 2;
  const scale = inner / SCREEN_W;
  const innerHeight = SCREEN_H * scale;
  return (
    <View
      style={[
        styles.phone,
        { width, height: innerHeight + BEZEL * 2, boxShadow: `0 18px 40px ${withAlpha('#000000', 0.55)}` },
      ]}
    >
      <View style={[styles.screen, { width: inner, height: innerHeight }]}>
        <View
          style={{
            position: 'absolute',
            width: SCREEN_W,
            height: SCREEN_H,
            left: (inner - SCREEN_W) / 2,
            top: (innerHeight - SCREEN_H) / 2,
            transform: [{ scale }],
          }}
        >
          {children}
        </View>
        <View style={styles.island} />
      </View>
    </View>
  );
}

/** The app's own chrome around a screen: its background, the profile HUD on top, the tab bar below. */
function AppScreen({ tab, scene, children }: { tab: TabPath; scene: 'page' | 'prepare'; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.canvas, { backgroundColor: colors.bg }]}>
      <ScreenBackground scene={scene} />
      <AppHeader />
      <View style={styles.body}>{children}</View>
      <TabBarView current={tab} bottomInset={0} onSelect={noop} />
    </View>
  );
}

/** The Training tab as the player sees it: title and the feature cards in their saved look. */
function TrainingScreen() {
  const [look] = useBannerStyle(APP_STATE_KEYS.trainingBannerStyle, TRAINING_BANNER_STYLE);
  return (
    <AppScreen tab="/training" scene="page">
      <View style={styles.trainingContent}>
        <FeatureScreenHeader title={en.training.title} />
        <TrainingFeatureList style={styles.cards} look={look} items={TRAINING_DEMO_ITEMS} />
      </View>
    </AppScreen>
  );
}

/** The Focus screen before a session, in its preview mode (nothing saved or started). */
function FocusScreen() {
  return (
    <AppScreen tab={tabForPath('/focus')} scene="prepare">
      <PrepareView preview />
    </AppScreen>
  );
}

/** Stats, this week's summary, with the player's own data. */
function StatsScreen() {
  const today = useToday();
  const range = periodRange('week', today);
  const view = useStatsView(range, today, 'all');
  return (
    <AppScreen tab="/stats" scene="page">
      <View style={styles.statsContent}>
        <FeatureScreenHeader title={en.stats.title} />
        <StatsToolbar
          mode="summary"
          period="week"
          selected={today}
          today={today}
          onMode={noop}
          onPeriod={noop}
          onShift={noop}
          onGoToToday={noop}
        />
        <StatsModeContent
          mode="summary"
          selected={today}
          today={today}
          range={range}
          view={view}
          chart="histogram"
          periodLabel={formatWeekRange(range.from, range.to)}
          onChart={noop}
          habitChart="grid"
          onHabitChart={noop}
          onMode={noop}
        />
      </View>
    </AppScreen>
  );
}

/** The realm's name under the phones, in its own accent, with the button to the next realm. */
function RealmName({ realm, index, onNext }: { realm: ThemeId; index: number; onNext: () => void }) {
  const { colors, palette } = useTheme();
  return (
    <View style={styles.nameRow}>
      <View style={styles.nameLine}>
        <View style={styles.nameSide} />
        <Text
          style={[styles.name, { color: palette.secondary, textShadowColor: withAlpha(palette.secondary, 0.6) }]}
          accessibilityLiveRegion="polite"
        >
          {en.profile.themes[realm]}
        </Text>
        <Pressable
          onPress={() => {
            playUiEffect('button');
            onNext();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t.nextA11y(en.profile.themes[realm])}
          style={({ pressed }) => [
            styles.next,
            {
              backgroundColor: withAlpha(colors.abyss, 0.7),
              borderColor: withAlpha(palette.secondary, 0.6),
              boxShadow: `0 0 12px ${withAlpha(palette.secondary, 0.35)}`,
            },
            pressed && styles.pressed,
          ]}
        >
          <MaterialCommunityIcons name="chevron-right" size={24} color={palette.secondary} />
        </Pressable>
      </View>
      <View style={styles.dots}>
        {REALMS.map((id, at) => (
          <View
            key={id}
            style={[styles.dot, { backgroundColor: at === index ? palette.secondary : withAlpha(colors.text, 0.25) }]}
          />
        ))}
      </View>
    </View>
  );
}

/** The three phones painted in one realm, the front one lit with the realm's glow. */
function PhoneStage({ realm, front }: { realm: ThemeId; front: number }) {
  return (
    <ThemePreview themeId={realm}>
      <PhoneStageBody front={front} />
    </ThemePreview>
  );
}

function PhoneStageBody({ front }: { front: number }) {
  const { palette } = useTheme();
  const side = Math.round(front * SIDE_SCALE);
  const offset = Math.round(front * 0.44);
  const sideStyle = (dir: -1 | 1) => ({
    position: 'absolute' as const,
    top: front * 0.12,
    transform: [{ translateX: dir * offset }, { rotate: `${dir * SIDE_TILT}deg` }],
  });
  return (
    <View style={[StyleSheet.absoluteFill, styles.stageBody]}>
      <View style={sideStyle(-1)}>
        <Phone width={side}>
          <FocusScreen />
        </Phone>
      </View>
      <View style={sideStyle(1)}>
        <Phone width={side}>
          <StatsScreen />
        </Phone>
      </View>
      <View style={[styles.frontGlow, { boxShadow: `0 0 28px 2px ${withAlpha(palette.secondary, 0.45)}` }]}>
        <Phone width={front}>
          <TrainingScreen />
        </Phone>
      </View>
    </View>
  );
}

/** A soft dark oval behind the phones, so they stand out from the wallpaper. */
function PhoneHalo({ width, height }: { width: number; height: number }) {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" style={[styles.halo, { width, height, marginLeft: -width / 2 }]}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="universeHalo" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={colors.abyss} stopOpacity={HALO_ALPHA} />
            <Stop offset="0.6" stopColor={colors.abyss} stopOpacity={HALO_ALPHA * 0.75} />
            <Stop offset="1" stopColor={colors.abyss} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#universeHalo)" />
      </Svg>
    </View>
  );
}

/** The realm on show, and the realms of the two stacked stages (`topShown`: the top one is visible). */
interface ShowState {
  index: number;
  bottom: ThemeId;
  top: ThemeId;
  topShown: boolean;
}

/** Next realm: the hidden stage takes it, and becomes the one to fade to. */
function nextRealm(current: ShowState): ShowState {
  const index = (current.index + 1) % REALMS.length;
  const realm = REALMS[index] ?? 'kingdom';
  return current.topShown
    ? { index, bottom: realm, top: current.top, topShown: false }
    : { index, bottom: current.bottom, top: realm, topShown: true };
}

/**
 * Three real screens of the app as phone mockups (Focus, Training in front, Stats). The page runs
 * through the realms one after the other and reports each one with `onRealm`, so the whole page,
 * its wallpaper included, repaints with the screens. The button by the realm's name skips ahead.
 *
 * Two stages are kept mounted and the top one cross-fades over the other, so a change of realm
 * never empties the phones: the hidden stage takes the next realm, then fades in (or the top one
 * fades out to reveal it).
 */
export function UniverseDemo({ reducedMotion, onRealm }: { reducedMotion: boolean; onRealm: (realm: ThemeId) => void }) {
  const { themeId } = useTheme();
  const { width } = useWindowDimensions();
  const [show, setShow] = useState<ShowState>(() => {
    const index = Math.max(0, REALMS.indexOf(themeId));
    const first = REALMS[index] ?? 'kingdom';
    return { index, bottom: first, top: first, topShown: false };
  });
  const { index, topShown } = show;
  const layers = show;
  const realm = REALMS[index] ?? 'kingdom';
  const [topOpacity] = useState(() => new Animated.Value(0));
  const front = Math.min(200, Math.round((width - space.md * 2) * 0.56));
  const stageHeight = front * 2.16;
  const useNativeDriver = Platform.OS !== 'web';

  const next = () => setShow(nextRealm);

  // The page around the phones wears the realm too.
  useEffect(() => {
    onRealm(realm);
  }, [realm, onRealm]);

  useEffect(() => {
    const target = topShown ? 1 : 0;
    if (reducedMotion) {
      topOpacity.setValue(target);
      return undefined;
    }
    const fade = Animated.timing(topOpacity, {
      toValue: target,
      duration: CROSS_MS,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver,
    });
    fade.start();
    return () => fade.stop();
  }, [topShown, reducedMotion, topOpacity, useNativeDriver]);

  // Plays by itself; any change of realm (the button too) restarts the wait.
  useEffect(() => {
    if (reducedMotion) return undefined;
    const id = setTimeout(() => setShow(nextRealm), SHOW_MS);
    return () => clearTimeout(id);
  }, [index, reducedMotion]);

  return (
    <View style={styles.root}>
      <PhoneHalo width={width * 1.15} height={stageHeight * 1.15} />
      {/* A look only: the screens inside take no touch. */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.stage, { height: stageHeight }]}
      >
        <PhoneStage realm={layers.bottom} front={front} />
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: topOpacity }]}>
          <PhoneStage realm={layers.top} front={front} />
        </Animated.View>
      </View>
      <RealmName realm={realm} index={index} onNext={next} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: space.lg },
  stage: { alignSelf: 'stretch' },
  stageBody: { alignItems: 'center' },
  halo: { position: 'absolute', left: '50%', top: -space.xl },
  frontGlow: { borderRadius: 26 },
  phone: { borderRadius: 26, padding: BEZEL, borderWidth: 1, borderColor: '#2A2F3A', backgroundColor: '#0B0D12' },
  screen: { borderRadius: 21, overflow: 'hidden' },
  island: {
    position: 'absolute',
    top: 6,
    alignSelf: 'center',
    width: 46,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#05060A',
  },
  canvas: { width: SCREEN_W, height: SCREEN_H, overflow: 'hidden' },
  body: { flex: 1, overflow: 'hidden' },
  trainingContent: { flex: 1, paddingHorizontal: trainingUi.space.screenX, paddingTop: space.xs, paddingBottom: space.md },
  cards: { flex: 1, marginTop: space.md },
  statsContent: { paddingHorizontal: space.md, paddingTop: space.xs, gap: space.md },
  nameRow: { alignItems: 'center', gap: space.sm },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nameSide: { width: NEXT_SIZE },
  name: {
    fontFamily: rpgFont.display,
    fontSize: 26,
    lineHeight: 32,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 14,
  },
  next: {
    width: NEXT_SIZE,
    height: NEXT_SIZE,
    borderRadius: NEXT_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
