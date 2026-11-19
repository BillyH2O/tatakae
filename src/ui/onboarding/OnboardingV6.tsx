import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, type ImageSource } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PRODUCT } from '../../config/product';
import {
  DEFAULT_REST_DAYS,
  dailyGoalsFromPace,
  FIGHTS,
  FOES,
  heroClassForFights,
  screenYearsOfLife,
  starterQuestDrafts,
  toggleFight,
  weeklyMinutesFromPace,
  type FightId,
  type FoeId,
  type StarterQuestDraft,
} from '../../domain/onboardingPlan';
import { preparationQuests } from '../../domain/onboardingV5';
import type { PremiumPlanId } from '../../domain/premium';
import type { IsoWeekday } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en, formatDurationCompact } from '../../i18n/en';
import { getBlockerProvider, requestBlockerPermission } from '../../services/blockerService';
import { systemClock } from '../../services/clock';
import { playPressHaptic, playSealHaptic } from '../../services/feedback';
import { newId } from '../../services/ids';
import { holdOnboardingRun, releaseOnboardingRun } from '../../services/onboardingRun';
import { startSystemBoot } from '../boot/systemBoot';
import { forgeOnboardingV2 } from '../../services/onboardingV2Service';
import { isStoreOpen, purchasePlan, restorePurchases, type PurchaseResult } from '../../services/purchaseService';
import { playUiEffect } from '../audio/playUiEffect';
import { AppTextInput } from '../components/AppTextInput';
import { BrandLogo } from '../components/BrandLogo';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { wallpaperForTheme } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { primeTutorialStatus } from '../tour/useTutorial';
import { FeatureBackdrop } from './features/FeatureLayout';
import { LauncherTitle } from './LauncherTitle';
import { artForStage, type ArtStage } from './onboardingArt';
import { FIGHT_ICON, FOE_ICON } from './onboardingIcons';
import { FIGHT_NAMES } from './OnboardingSteps';
import { FirstFightStep } from './OnboardingV2';
import { OnboardingVersionSwitch } from './OnboardingVersionMenu';
import { OptionGrid, OptionList, OptionRow, OptionTile } from './OptionRow';
import { TrialOffer } from './TrialOffer';
import { IllustrationStage } from './v6/IllustrationStage';
import { FADE_PX, SystemThread, type ThreadMessage } from './v6/SystemThread';
import { DailyQuestStep, LevelUpStep, StatusStep } from './v5/SystemSteps';

const t = en.onboardingV6;
const t2 = en.onboardingV2;
const t5 = en.onboardingV5;
const tc = en.onboarding;
const V2 = PRODUCT.onboarding.v2;
const NATIVE = Platform.OS !== 'web';

/** What the player answers in the thread; `null` while the System is talking. */
type Dock = 'call' | 'name' | 'battle' | 'foe' | 'screen' | 'shock';
/** The System's windows: big moments that take the stage while the thread steps back. */
type Win = 'status' | 'daily' | 'levelUp' | 'pass' | 'firstFight';
/** The art each beat shows; the call and the shock have none (the System alone, in the dark). */
type Art = 'name' | 'battle' | 'foe' | 'screen' | 'levelUp' | 'pass' | 'firstFight' | null;
const ART_STAGE: Partial<Record<Exclude<Art, null>, ArtStage>> = {
  name: 'name',
  battle: 'battle',
  foe: 'foe',
  screen: 'screen',
  pass: 'vow',
  firstFight: 'pass',
};

/** Share of the screen the art takes; the thread starts on its fade, never on its subject. */
const ART_SHARE = 0.56;
/** Where the thread starts while no art is up (the call, the shock). */
const THREAD_TOP_SHARE = 0.26;
/** Room the newest System lines need above the answers, so the art always ends above them. */
const TEXT_ROOM = 220;
/** Lower share of the art that is already night: the newest lines may sit on it. */
const ART_NIGHT_SHARE = 0.18;
/** The art never slides up by more than this share of itself: its subject stays in sight. */
const MAX_LIFT_SHARE = 0.45;
/** The System's emblem: big in the middle for the call, then docked small at the top. */
const LOGO = 132;
const LOGO_DOCKED_SCALE = 0.34;
/** A single pick lights up for a beat before it becomes the answer. */
const PICK_PAUSE_MS = 280;
/** The tick lights up before the awakening takes the stage. */
const AWAKEN_PAUSE_MS = 900;

/**
 * The System chat run (v6). The title screen, then one living thread with the System (the app's
 * emblem): it calls the player, registers them (name, stats, weakness, phone time and its cost),
 * then opens its windows (status, written to the save; the first daily quest, whose tick awakens
 * the player; the Legend Pass while the store is open) and ends on a real first fight. Art is
 * scanned in and out on the top of the page, never under the lines being read.
 */
export default function OnboardingV6Screen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1';
  const canSwitch = useIsAdmin() === true || preview || __DEV__;
  const [begun, setBegun] = useState(false);

  if (begun) return <SystemRun />;
  return (
    <View style={styles.flex}>
      <LauncherTitle
        onStart={() => setBegun(true)}
        onSignIn={preview ? undefined : () => router.push('/auth/sign-in' as Href)}
        onExit={preview ? () => router.replace('/playground' as Href) : undefined}
      />
      {canSwitch ? (
        <View style={[styles.switch, { top: insets.top + space.sm }]}>
          <OnboardingVersionSwitch />
        </View>
      ) : null}
    </View>
  );
}

function SystemRun() {
  const db = useDb();
  const router = useRouter();
  const { colors, palette, themeId } = useTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1';
  const canSwitch = useIsAdmin() === true || preview || __DEV__;
  const storeOpen = isStoreOpen();

  const [messages, setMessages] = useState<readonly ThreadMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [dock, setDock] = useState<Dock | null>(null);
  const [win, setWin] = useState<Win | null>(null);
  const [art, setArt] = useState<Art>(null);
  const [name, setName] = useState('');
  const [fights, setFights] = useState<readonly FightId[]>([]);
  const [foe, setFoe] = useState<FoeId | null>(null);
  const [screenMin, setScreenMin] = useState<number | null>(null);
  const [questIds, setQuestIds] = useState<readonly string[]>([]);
  const [saved, setSaved] = useState(false);
  const [access, setAccess] = useState<'ask' | 'granted' | 'unavailable'>('unavailable');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  /** Height of the open answer panel: the art makes room for it. */
  const [dockHeight, setDockHeight] = useState(0);

  const alive = useRef(true);
  const started = useRef(false);
  const busy = useRef(false);
  const nextId = useRef(0);
  const waiters = useRef(new Map<number, () => void>());
  const [dockIn] = useState(() => new Animated.Value(0));
  const [winIn] = useState(() => new Animated.Value(0));
  const [docked] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));

  const trimmed = name.trim();
  const nameOk = trimmed.length >= 1 && trimmed.length <= PRODUCT.profile.maxNameLength;
  const maxFights = PRODUCT.onboarding.maxFights;
  const restDays: readonly IsoWeekday[] = DEFAULT_REST_DAYS;
  const pace = V2.recommendedPaceMin;
  const quests = useMemo<StarterQuestDraft[]>(() => starterQuestDrafts(fights, restDays, (id) => tc.battle.options[id].quest), [fights, restDays]);
  const preparation = useMemo(
    () => preparationQuests(fights, { now: t5.daily.now, focus: t5.daily.focus, fight: (id) => tc.battle.options[id].quest }),
    [fights],
  );

  // ---- Timing helpers ----
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, reducedMotion ? 0 : ms));
  const play = (animation: Animated.CompositeAnimation) => new Promise<void>((resolve) => animation.start(() => resolve()));

  const push = (from: ThreadMessage['from'], text: string, stream = false): number => {
    nextId.current += 1;
    const id = nextId.current;
    setMessages((list) => [...list, { id, from, text, stream }]);
    return id;
  };

  /** The System's lines, one by one: a short writing beat, then the line streamed letter by letter. */
  const say = async (lines: readonly string[]) => {
    for (const line of lines) {
      if (!alive.current) return;
      setTyping(true);
      await wait(Math.min(700, 280 + line.length * 4));
      if (!alive.current) return;
      setTyping(false);
      const streamed = new Promise<void>((resolve) => {
        waiters.current.set(nextId.current + 1, resolve);
      });
      push('system', line, true);
      playPressHaptic();
      await streamed;
      await wait(280);
    }
  };

  const onStreamed = (id: number) => {
    waiters.current.get(id)?.();
    waiters.current.delete(id);
  };

  const openDock = (next: Dock) => {
    if (!alive.current) return;
    setDock(next);
    dockIn.setValue(reducedMotion ? 1 : 0);
    if (!reducedMotion) Animated.spring(dockIn, { toValue: 1, stiffness: 160, damping: 20, mass: 0.9, useNativeDriver: NATIVE }).start();
  };

  /** The answer zone sinks away; the answer then rises into the thread from where it was. */
  const closeDock = async () => {
    if (!reducedMotion) await play(Animated.timing(dockIn, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }));
    setDock(null);
  };

  /** A System window rises; the thread steps back behind it. */
  const openWindow = (next: Win) => {
    if (!alive.current) return;
    setError(null);
    setWin(next);
    winIn.setValue(reducedMotion ? 1 : 0);
    playUiEffect('popup');
    if (!reducedMotion) Animated.spring(winIn, { toValue: 1, stiffness: 120, damping: 18, mass: 1, useNativeDriver: NATIVE }).start();
  };

  const closeWindow = async () => {
    if (!reducedMotion) await play(Animated.timing(winIn, { toValue: 0, duration: 320, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE }));
    setWin(null);
  };

  /** Runs one answer's beat once: a second tap while it plays does nothing. */
  const runBeat = (body: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    void body().finally(() => {
      busy.current = false;
    });
  };

  // ---- Save, access and leaving (as in the System run v5) ----
  const save = async () => {
    setError(null);
    setSaved(false);
    if (preview) {
      setSaved(true);
      return;
    }
    holdOnboardingRun();
    try {
      const ids = await forgeOnboardingV2(
        db,
        systemClock,
        {
          displayName: trimmed,
          avatarUri: null,
          dailyGoals: dailyGoalsFromPace(pace, restDays),
          weeklyGoalMin: weeklyMinutesFromPace(pace, restDays),
          focusMin: PRODUCT.onboarding.defaultFocusSpanMin,
          startTutorial: true,
        },
        quests,
        questIds,
        newId,
      );
      setQuestIds(ids);
      primeTutorialStatus('pending');
      setSaved(true);
    } catch (e) {
      releaseOnboardingRun();
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  /** Screen Time (iOS) or usage access (Android): what locks the apps during the fight. */
  const accessPermission = async () => {
    const provider = getBlockerProvider();
    const capabilities = await provider.getCapabilities();
    if (!capabilities.available) return null;
    const permission = capabilities.platform === 'ios' ? 'screenTime' : 'usageAccess';
    const { missing } = await provider.getAuthorization();
    return { permission, missing: missing.includes(permission) } as const;
  };

  useEffect(() => {
    if (win !== 'firstFight') return;
    let live = true;
    void accessPermission()
      .then((found) => {
        if (live) setAccess(!found ? 'unavailable' : found.missing ? 'ask' : 'granted');
      })
      .catch(() => {
        if (live) setAccess('unavailable');
      });
    return () => {
      live = false;
    };
  }, [win]);

  const exitPreview = () => router.replace('/playground' as Href);
  const leaveToHome = () => {
    if (preview) {
      startSystemBoot(exitPreview);
      return;
    }
    startSystemBoot(() => {
      releaseOnboardingRun();
      router.replace('/');
    });
  };

  const startFirstFight = async () => {
    playUiEffect('unlock');
    if (preview) {
      exitPreview();
      return;
    }
    if (access === 'ask') {
      setLoading(true);
      const found = await accessPermission().catch(() => null);
      if (found?.missing) await requestBlockerPermission(db, systemClock, found.permission).catch(() => undefined);
      setLoading(false);
    }
    releaseOnboardingRun();
    const categoryId = quests[0]?.categoryId;
    router.replace('/');
    setTimeout(() => {
      router.push({ pathname: '/focus', params: { minutes: String(V2.firstFightMin), ...(categoryId ? { categoryId } : {}) } } as Href);
    }, 0);
  };

  const handleStore = async (purchase: () => Promise<PurchaseResult>) => {
    setError(null);
    setLoading(true);
    const result = await purchase();
    setLoading(false);
    if (result.status === 'purchased') {
      playUiEffect('unlock');
      runBeat(toFirstFight);
    } else if (result.status === 'unavailable') {
      playUiEffect('popup');
      setError(tc.pass.unavailableBody);
    }
  };

  // ---- The script ----
  useEffect(() => {
    alive.current = true;
    if (!reducedMotion) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
          Animated.timing(pulse, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        ]),
      ).start();
    }
    if (!started.current) {
      started.current = true;
      void (async () => {
        await wait(700);
        await say(t.call.lines);
        openDock('call');
      })();
    }
    return () => {
      alive.current = false;
    };
    // The run starts once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const accept = () =>
    runBeat(async () => {
      await closeDock();
      push('player', t.call.accept);
      playUiEffect('unlock');
      playSealHaptic();
      // The emblem leaves the middle of the dark and takes its seat at the top: the System is with you now.
      await play(
        reducedMotion
          ? Animated.timing(docked, { toValue: 1, duration: 0, useNativeDriver: NATIVE })
          : Animated.spring(docked, { toValue: 1, stiffness: 90, damping: 16, mass: 1, useNativeDriver: NATIVE }),
      );
      setArt('name');
      await wait(900);
      await say(t.name.lines);
      openDock('name');
    });

  const sendName = () =>
    runBeat(async () => {
      if (!nameOk) return;
      Keyboard.dismiss();
      await closeDock();
      push('player', trimmed);
      playUiEffect('confirm');
      await say([t.name.reaction(trimmed)]);
      setArt('battle');
      await wait(600);
      await say([t.battle.question(trimmed)]);
      openDock('battle');
    });

  const lockIn = () =>
    runBeat(async () => {
      if (fights.length === 0) return;
      const names = fights.map((id) => FIGHT_NAMES[id]).join(', ');
      await closeDock();
      push('player', names);
      playUiEffect('unlock');
      await say([t.battle.reaction(names)]);
      setArt('foe');
      await wait(600);
      await say([t.foe.question]);
      openDock('foe');
    });

  const pickFoe = (id: FoeId) =>
    runBeat(async () => {
      setFoe(id);
      await wait(PICK_PAUSE_MS);
      await closeDock();
      push('player', tc.foe.options[id]);
      playUiEffect('confirm');
      await say([t.foe.reaction]);
      setArt('screen');
      await wait(600);
      await say([t.screen.question, t.screen.note]);
      openDock('screen');
    });

  const pickScreen = (minutes: number, label: string) =>
    runBeat(async () => {
      setScreenMin(minutes);
      await wait(PICK_PAUSE_MS);
      await closeDock();
      push('player', label);
      playUiEffect('confirm');
      // The cost lands in the dark: the art leaves, the System speaks alone.
      setArt(null);
      await wait(700);
      await say([
        t.screen.shock(t2.shock.years(screenYearsOfLife(minutes))),
        t2.shock.basis(formatDurationCompact(minutes * 60), V2.lifeYearsAhead),
      ]);
      openDock('shock');
    });

  const refuse = () =>
    runBeat(async () => {
      await closeDock();
      push('player', t2.shock.cta);
      playUiEffect('unlock');
      playSealHaptic();
      await say(t.status.lines);
      openWindow('status');
      void save();
    });

  const takeQuest = () =>
    runBeat(async () => {
      await closeWindow();
      await say(t.daily.lines);
      openWindow('daily');
    });

  const awaken = () =>
    runBeat(async () => {
      await wait(AWAKEN_PAUSE_MS);
      await closeWindow();
      setArt('levelUp');
      openWindow('levelUp');
    });

  const afterLevelUp = () =>
    runBeat(async () => {
      await closeWindow();
      if (!storeOpen) {
        await toFirstFight();
        return;
      }
      setArt('pass');
      await say(t.pass.lines);
      openWindow('pass');
    });

  async function toFirstFight() {
    if (win) await closeWindow();
    setArt('firstFight');
    await say(t.firstFight.lines(trimmed));
    openWindow('firstFight');
  }

  // ---- Layout ----
  const artSource = ((): ImageSource | null => {
    if (!art) return null;
    if (art === 'levelUp') return wallpaperForTheme(themeId);
    const stage = ART_STAGE[art];
    if (!stage) return null;
    const stageArt = artForStage(stage, themeId, palette);
    return stageArt.kind === 'scene' || stageArt.kind === 'banner' || stageArt.kind === 'wallpaper' ? stageArt.source : null;
  })();
  const deepArt = art === 'levelUp';
  const artHeight = deepArt ? screen.height : Math.round(screen.height * ART_SHARE);
  // A tall answer panel lifts the art (and its fall into the night) so the newest lines sit on the
  // night, never on the subject; the thread then starts where the art is already mostly dark.
  const answersHeight = dock ? dockHeight : 0;
  const artFloor = screen.height - answersHeight - TEXT_ROOM + artHeight * ART_NIGHT_SHARE;
  const lift = artSource && !deepArt ? Math.round(Math.min(artHeight * MAX_LIFT_SHARE, Math.max(0, artHeight - artFloor))) : 0;
  const artBottom = artHeight - lift;
  const threadTop = artSource && !deepArt
    ? // The fade's clear first half lies on the art's last stretch: a line is gone before it reaches the picture.
      Math.max(insets.top + 56, Math.round(artBottom - FADE_PX / 2 - (artHeight * ART_NIGHT_SHARE) / 2))
    : Math.round(screen.height * THREAD_TOP_SHARE);
  const logoCentreY = Math.round(screen.height * 0.17);
  const logoDockY = insets.top + space.sm - (LOGO * (1 - LOGO_DOCKED_SCALE)) / 2;
  const windowTop = insets.top + space.sm + LOGO * LOGO_DOCKED_SCALE + space.md;

  const dockMotion = {
    opacity: dockIn,
    transform: [
      { translateY: dockIn.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }) },
      { scale: dockIn.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
    ],
  };
  /** The thread steps back as a window rises, and comes forward again when it closes. */
  const threadMotion = {
    opacity: winIn.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [
      { translateY: winIn.interpolate({ inputRange: [0, 1], outputRange: [0, -28] }) },
      { scale: winIn.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) },
    ],
  };
  const windowMotion = {
    opacity: winIn,
    transform: [
      { translateY: winIn.interpolate({ inputRange: [0, 1], outputRange: [56, 0] }) },
      { scale: winIn.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
    ],
  };

  const windowBody = ((): { body: ReactNode; footer: ReactNode; align: 'center' | 'bottom' } | null => {
    switch (win) {
      case 'status':
        return {
          align: 'center',
          body: (
            <StatusStep
              name={trimmed}
              heroClass={heroClassForFights(fights)}
              foe={foe}
              fights={fights}
              restDays={restDays}
              saved={saved}
              error={error}
              reducedMotion={reducedMotion}
            />
          ),
          footer: error ? <DockButton label={t5.status.retry} onPress={() => void save()} loading={loading} /> : <DockButton label={t5.status.cta} onPress={takeQuest} disabled={!saved} loading={loading} />,
        };
      case 'daily':
        return { align: 'center', body: <DailyQuestStep quests={preparation} reducedMotion={reducedMotion} onCompleted={awaken} />, footer: null };
      case 'levelUp':
        return { align: 'center', body: <LevelUpStep passUnlocked={storeOpen} reducedMotion={reducedMotion} />, footer: <DockButton label={t5.levelUp.cta} onPress={afterLevelUp} loading={loading} /> };
      case 'pass':
        return {
          align: 'bottom',
          body: (
            <TrialOffer
              heroName={trimmed}
              busy={loading}
              error={error}
              onPurchase={(planId: PremiumPlanId) => void handleStore(() => purchasePlan(planId))}
              onRestore={() => void handleStore(restorePurchases)}
              onSkip={() => runBeat(toFirstFight)}
            />
          ),
          footer: null,
        };
      case 'firstFight':
        return {
          align: 'bottom',
          body: <FirstFightStep quests={quests} askLock={access === 'ask'} primer={Platform.OS === 'ios'} />,
          footer: (
            <>
              <DockButton label={t2.firstFight.start} onPress={() => void startFirstFight()} loading={loading} />
              <Pressable onPress={leaveToHome} disabled={loading} hitSlop={8} accessibilityRole="button">
                <Text style={[styles.later, { color: colors.textMuted }]}>{t2.firstFight.later}</Text>
              </Pressable>
            </>
          ),
        };
      default:
        return null;
    }
  })();

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.abyss }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {win === 'status' || win === 'daily' ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <FeatureBackdrop reducedMotion={reducedMotion} />
        </View>
      ) : null}
      <IllustrationStage
        source={artSource}
        artKey={artSource ? art : null}
        height={artHeight}
        veil={deepArt ? 'deep' : 'band'}
        lift={lift}
        reducedMotion={reducedMotion}
        glow={art === 'battle' ? fights.length / (maxFights * 2.5) : 0}
      >
        {art === 'battle' ? <StatBadges fights={fights} top={Math.round(artHeight * 0.36)} reducedMotion={reducedMotion} /> : null}
      </IllustrationStage>

      {/* The System's emblem: alone in the dark for the call, then docked at the top of the run. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.logo,
          {
            top: logoDockY,
            transform: [
              { translateY: docked.interpolate({ inputRange: [0, 1], outputRange: [logoCentreY - logoDockY, 0] }) },
              { scale: docked.interpolate({ inputRange: [0, 1], outputRange: [1, LOGO_DOCKED_SCALE] }) },
            ],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.logoGlow,
            {
              backgroundColor: withAlpha(palette.primary, 0.18),
              boxShadow: `0 0 80px 36px ${withAlpha(palette.primary, 0.3)}`,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) }],
            },
          ]}
        />
        <BrandLogo size={LOGO} />
      </Animated.View>

      {canSwitch ? (
        <View style={[styles.switch, { top: insets.top + space.sm }]}>
          <OnboardingVersionSwitch />
        </View>
      ) : null}

      <Animated.View style={[styles.flex, { paddingTop: threadTop }, threadMotion]} pointerEvents={win ? 'none' : 'auto'}>
        <SystemThread messages={messages} typing={typing} reducedMotion={reducedMotion} onStreamed={onStreamed} />
        {dock ? (
          <Animated.View
            style={[styles.dock, { paddingBottom: insets.bottom + space.lg }, dockMotion]}
            onLayout={(event) => setDockHeight(Math.round(event.nativeEvent.layout.height))}
          >
            {dock === 'call' ? (
              <>
                <DockButton label={t.call.accept} onPress={accept} loading={loading} />
                <Text style={[styles.hint, { color: colors.textMuted }]}>{t.call.hint}</Text>
              </>
            ) : null}
            {dock === 'name' ? (
              <View style={[styles.composer, { borderColor: withAlpha(palette.secondary, 0.55), backgroundColor: withAlpha(colors.night, 0.85) }]}>
                <AppTextInput
                  style={[styles.input, { color: colors.text }]}
                  value={name}
                  onChangeText={setName}
                  placeholder={t.name.placeholder}
                  placeholderTextColor={colors.textMuted}
                  selectionColor={palette.secondary}
                  cursorColor={palette.secondary}
                  maxLength={PRODUCT.profile.maxNameLength}
                  autoCapitalize="words"
                  autoCorrect={false}
                  autoFocus
                  returnKeyType="send"
                  onSubmitEditing={sendName}
                />
                <Pressable
                  onPress={sendName}
                  disabled={!nameOk}
                  accessibilityRole="button"
                  accessibilityLabel={t.name.send}
                  style={[styles.send, { backgroundColor: nameOk ? palette.secondary : withAlpha(colors.text, 0.12) }]}
                >
                  <MaterialCommunityIcons name="arrow-up" size={22} color={nameOk ? colors.abyss : colors.textMuted} />
                </Pressable>
              </View>
            ) : null}
            {dock === 'battle' ? (
              <Card>
                <View style={styles.panelHead}>
                  <Text style={[styles.note, { color: colors.textMuted }]}>{t.battle.note(maxFights)}</Text>
                  <Text style={[styles.count, { color: fights.length >= maxFights ? palette.secondary : colors.textMuted }]}>
                    {`${fights.length}/${maxFights}`}
                  </Text>
                </View>
                <OptionGrid>
                  {FIGHTS.map((id) => (
                    <OptionTile
                      key={id}
                      selected={fights.includes(id)}
                      disabled={fights.length >= maxFights && !fights.includes(id)}
                      icon={FIGHT_ICON[id]}
                      label={FIGHT_NAMES[id]}
                      onPress={() => setFights((list) => toggleFight(list, id))}
                    />
                  ))}
                </OptionGrid>
                <DockButton label={t.battle.confirm} onPress={lockIn} disabled={fights.length === 0} loading={loading} />
              </Card>
            ) : null}
            {dock === 'foe' ? (
              <OptionList>
                {FOES.map((id) => (
                  <OptionRow key={id} selected={foe === id} icon={FOE_ICON[id]} label={tc.foe.options[id]} onPress={() => pickFoe(id)} />
                ))}
              </OptionList>
            ) : null}
            {dock === 'screen' ? (
              <View style={styles.chips}>
                {V2.screenChoicesMin.map((minutes, index) => {
                  const label = t2.screen.choices[index] ?? formatDurationCompact(minutes * 60);
                  const selected = screenMin === minutes;
                  return (
                    <Pressable
                      key={minutes}
                      onPress={() => {
                        playUiEffect('filterSmall');
                        pickScreen(minutes, label);
                      }}
                      accessibilityRole="radio"
                      aria-checked={selected}
                      style={({ pressed }) => [
                        styles.chip,
                        {
                          borderColor: selected ? palette.secondary : withAlpha(palette.secondary, 0.4),
                          backgroundColor: selected ? withAlpha(palette.secondary, 0.25) : withAlpha(colors.night, 0.85),
                        },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: selected ? palette.secondary : colors.text }]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {dock === 'shock' ? <DockButton label={t2.shock.cta} onPress={refuse} loading={loading} /> : null}
          </Animated.View>
        ) : null}
      </Animated.View>

      {win && windowBody ? (
        <Animated.View style={[styles.window, { top: windowTop }, windowMotion]}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.windowContent, windowBody.align === 'center' ? styles.windowCentred : styles.windowBottom]}
            showsVerticalScrollIndicator={false}
          >
            {windowBody.body}
          </ScrollView>
          {windowBody.footer ? (
            <View style={[styles.dock, { paddingBottom: insets.bottom + space.lg }]}>
              {error && win !== 'status' ? <Text style={[styles.hint, { color: colors.danger }]}>{error}</Text> : null}
              {windowBody.footer}
            </View>
          ) : (
            <View style={{ height: insets.bottom + space.lg }} />
          )}
        </Animated.View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function DockButton({ label, onPress, disabled, loading }: { label: string; onPress: () => void; disabled?: boolean; loading: boolean }) {
  return (
    <HolographicGameButton
      label={label}
      onPress={onPress}
      disabled={Boolean(disabled) || loading}
      loading={loading}
      fullWidth
      tone="active"
      scheme="deep"
      edgeLight
    />
  );
}

/** The answer panel: the System's question opened into a selection window. */
function Card({ children }: { children: ReactNode }) {
  const { colors, palette } = useTheme();
  return <View style={[styles.panel, { borderColor: withAlpha(palette.secondary, 0.4), backgroundColor: withAlpha(colors.night, 0.9) }]}>{children}</View>;
}

/** Each stat picked lights up on the art as a badge, springing in. */
function StatBadges({ fights, top, reducedMotion }: { fights: readonly FightId[]; top: number; reducedMotion: boolean }) {
  return (
    <View style={[styles.badges, { top }]}>
      {fights.map((id) => (
        <StatBadge key={id} id={id} reducedMotion={reducedMotion} />
      ))}
    </View>
  );
}

function StatBadge({ id, reducedMotion }: { id: FightId; reducedMotion: boolean }) {
  const { colors, palette } = useTheme();
  const [pop] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) return;
    Animated.spring(pop, { toValue: 1, stiffness: 220, damping: 12, mass: 0.8, useNativeDriver: NATIVE }).start();
  }, [pop, reducedMotion]);
  return (
    <Animated.View
      style={[
        styles.badge,
        {
          borderColor: palette.secondary,
          backgroundColor: withAlpha(colors.abyss, 0.7),
          boxShadow: `0 0 22px 4px ${withAlpha(palette.secondary, 0.55)}`,
          opacity: pop,
          transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
        },
      ]}
    >
      <Image source={FIGHT_ICON[id]} style={styles.badgeIcon} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  logo: { position: 'absolute', alignSelf: 'center', width: LOGO, height: LOGO, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  logoGlow: { position: 'absolute', width: LOGO * 0.8, height: LOGO * 0.8, borderRadius: LOGO },
  switch: { position: 'absolute', right: space.lg, zIndex: 2 },
  dock: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.md },
  hint: { ...type.caption, textAlign: 'center' },
  later: { ...type.label, textAlign: 'center', textDecorationLine: 'underline' },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderRadius: 28,
    paddingLeft: space.lg,
    paddingRight: 6,
    minHeight: 56,
  },
  // No browser focus ring: the composer's own border is the field.
  input: { flex: 1, fontFamily: font.bodyMedium, fontSize: 17, paddingVertical: space.md, outlineWidth: 0 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  panel: { borderWidth: 1, borderRadius: 22, padding: space.md, gap: space.md },
  panelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xs },
  note: { ...type.body },
  count: { fontFamily: font.bodyMedium, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm },
  chip: { borderWidth: 1, borderRadius: 22, paddingHorizontal: space.lg, minHeight: 44, justifyContent: 'center' },
  chipText: { fontFamily: font.bodyMedium, fontSize: 16 },
  window: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  windowContent: { flexGrow: 1, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg, gap: space.lg },
  windowCentred: { justifyContent: 'center' },
  /** Over a scene: the words sit low, on the art's fall into the night, never on its subject. */
  windowBottom: { justifyContent: 'flex-end' },
  badges: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: space.lg },
  badge: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  badgeIcon: { width: 30, height: 30 },
});
