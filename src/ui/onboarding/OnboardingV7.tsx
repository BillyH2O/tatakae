import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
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
import { LinearGradient } from 'expo-linear-gradient';

import { PRODUCT } from '../../config/product';
import {
  DEFAULT_REST_DAYS,
  dailyGoalsFromPace,
  FIGHTS,
  FOES,
  heroClassForFights,
  starterQuestDrafts,
  toggleFight,
  weeklyMinutesFromPace,
  type FightId,
  type FoeId,
  type StarterQuestDraft,
} from '../../domain/onboardingPlan';
import type { LeaderboardEntry } from '../../domain/leaderboard';
import type { PremiumPlanId } from '../../domain/premium';
import type { IsoWeekday } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { getBlockerProvider, requestBlockerPermission } from '../../services/blockerService';
import { systemClock } from '../../services/clock';
import { playCheckHaptic, playPressHaptic, playSealHaptic } from '../../services/feedback';
import { newId } from '../../services/ids';
import { requestPermissionInContext } from '../../services/notificationService';
import { holdOnboardingRun, releaseOnboardingRun } from '../../services/onboardingRun';
import { startSystemBoot } from '../boot/systemBoot';
import { forgeOnboardingV2 } from '../../services/onboardingV2Service';
import { isStoreOpen, purchasePlan, restorePurchases, type PurchaseResult } from '../../services/purchaseService';
import { joinCampaign, loadCampaignBoard, refreshCampaigns } from '../../services/campaignService';
import { playOnboardingSound } from '../audio/playOnboardingSound';
import { playUiEffect } from '../audio/playUiEffect';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { primeTutorialStatus } from '../tour/useTutorial';
import { LeaderboardPodium } from '../leaderboard/LeaderboardPodium';
import { LeaderboardRow } from '../leaderboard/LeaderboardRow';
import { ChronoBackdrop } from '../focus/running/ChronoBackdrop';
import { SkillTreeSky } from '../why/SkillTreeSky';
import { isWinterArc, WINTER_ARC_QUESTS } from '../campaigns/winterArcQuests';
import { FeatureBackdrop } from './features/FeatureLayout';
import { artForStage, type ArtStage } from './onboardingArt';
import { IllustrationStage } from './v6/IllustrationStage';
import { FocusDemo } from './features/FocusDemo';
import { QuestDemo, questDemoArt } from './features/QuestDemo';
import { RadarDemo } from './features/RadarDemo';
import { SkillTreeDemo } from './features/SkillTreeDemo';
import { LauncherTitle } from './LauncherTitle';
import { FOE_ICON, SCREEN_ICON } from './onboardingIcons';
import { FIGHT_NAMES } from './OnboardingSteps';
import { ShockStep } from './OnboardingV2';
import { BattleRadar } from './OnboardingV3';
import { OnboardingTextField } from './OnboardingTextField';
import { OnboardingMusic } from './OnboardingMusic';
import { OnboardingVersionSwitch } from './OnboardingVersionMenu';
import { OptionList, OptionRow } from './OptionRow';
import { AfterStep, BeforeStep } from './ProjectionSteps';
import { TrialOffer } from './TrialOffer';
import { EMBLEM_SIZE, SystemEmblem } from './v7/SystemEmblem';
import { BigLine, Reveal, SpeechBubble, type SystemLine } from './v7/SystemSpeech';

const t = en.onboardingV7;
const t2 = en.onboardingV2;
const t5 = en.onboardingV5;
const tc = en.onboarding;
const V2 = PRODUCT.onboarding.v2;
const NATIVE = Platform.OS !== 'web';

type Line = SystemLine;

const STEPS = [
  'intro',
  'call',
  'name',
  'nameReact',
  'battle',
  'battleReact',
  'foe',
  'foeReact',
  'screen',
  'shock',
  'before',
  'after',
  'focus',
  'access',
  'quests',
  'skills',
  'stats',
  'ranking',
  'notify',
  'forge',
  'ready',
  'pass',
  'event',
] as const;
type Step = (typeof STEPS)[number];

/** The journey the progress bar runs over: the questions, the projection, the tour, the permissions. */
const JOURNEY: readonly Step[] = STEPS.slice(STEPS.indexOf('name'), STEPS.indexOf('notify') + 1);
/** Reactions move on by themselves; going back skips them. */
const REACTS: ReadonlySet<Step> = new Set<Step>(['nameReact', 'battleReact', 'foeReact']);
/** The way back from a page of the journey (its first page has none), skipping the reactions. */
const backOf = (step: Step): Step | null => {
  const index = JOURNEY.indexOf(step);
  if (index <= 0 || REACTS.has(step)) return null;
  for (let i = index - 1; i >= 0; i -= 1) {
    const previous = JOURNEY[i];
    if (previous && !REACTS.has(previous)) return previous;
  }
  return null;
};

/**
 * Where the System stands: big in the middle for its own words (`hero`), a little smaller when it
 * reacts or asks for a permission (`react`), small at the top left beside its speech bubble while it
 * asks or shows (`perch`), busy in the middle while it writes the save (`forge`), up high to cheer.
 */
type Spot = 'hero' | 'react' | 'perch' | 'forge' | 'party' | 'crown';
const SPOT: Record<Step, Spot> = {
  intro: 'hero',
  call: 'hero',
  name: 'perch',
  nameReact: 'react',
  battle: 'perch',
  battleReact: 'react',
  foe: 'perch',
  foeReact: 'react',
  screen: 'perch',
  shock: 'react',
  before: 'perch',
  after: 'perch',
  focus: 'perch',
  access: 'react',
  quests: 'perch',
  skills: 'perch',
  stats: 'perch',
  ranking: 'perch',
  notify: 'react',
  forge: 'forge',
  ready: 'party',
  pass: 'perch',
  event: 'perch',
};

/**
 * The illustration behind each page of the illustrated guide (v8), from the classic run's art. The
 * pages with their own decor (the boards, the tour's demos) keep it and show none.
 */
const ART_STAGE: Partial<Record<Step, ArtStage>> = {
  intro: 'oracle',
  call: 'vow',
  name: 'name',
  nameReact: 'name',
  battle: 'battle',
  battleReact: 'battle',
  foe: 'foe',
  foeReact: 'foe',
  screen: 'screen',
  shock: 'screen',
  access: 'access',
  notify: 'moment',
  forge: 'forging',
  ready: 'why',
  pass: 'pass',
  event: 'winterArc',
};

/** The world ranking shown on the tour: made-up Players, the new one at the foot of the board. */
const DEMO_BOARD: readonly LeaderboardEntry[] = [
  ['Kaito', 42, 9120, 0.94, 0.97],
  ['Mira', 39, 8410, 0.9, 0.93],
  ['Ren', 35, 7650, 0.86, 0.9],
  ['Sora', 31, 6200, 0.8, 0.85],
  ['Yuna', 28, 5480, 0.75, 0.8],
].map(([pseudo, level, power, focus, consistency], index) => ({
  rank: index + 1,
  playerId: `demo-${index + 1}`,
  pseudo: String(pseudo),
  level: Number(level),
  totalXp: Number(level) * 1000,
  avatarUrl: `demo:${index + 1}`,
  power: Number(power),
  parts: { focus: Number(focus), consistency: Number(consistency), screen: null },
  focusSec: Number(level) * 3600,
  activeDays: 7,
  periodDays: 7,
  screenAvgSec: null,
}));

const PERCH = 60;
/** The radar over the fights: each domain picked reshapes it. */
const BATTLE_RADAR = 190;
/** How long an intro line or a reaction stays before the run moves on by itself. */
const INTRO_HOLD_MS = 2300;
const REACT_HOLD_MS = 2600;
const PICK_PAUSE_MS = 280;
const FORGE_TICK_MS = 700;

/**
 * The System guide run (v7): the title screen, then the System talks in big, one line at a time,
 * and travels around the screen. It moves to the corner beside a speech bubble to ask each
 * question, comes back to the middle to react to the answer (shown as a chip), shows the Player
 * where they stand and where it takes them, then tours the app (the timer that locks the apps,
 * quests, skill trees, stats, the world ranking), asking for each permission where it is needed.
 * It writes the save with its ring spinning, cheers, offers the Legend Pass (while the store is
 * open) and ends on the live event (the Winter Arc) to join.
 */
export default function OnboardingV7Screen() {
  return <GuideScreen art="none" />;
}

/** The illustrated guide (v8): the v7 run, the classic run's art scanned in behind the System's words. */
export function OnboardingV8Screen() {
  return <GuideScreen art="all" />;
}

/**
 * The story-beat guide (v9): the v7 run with art only on the System's big full-screen lines (the
 * call, the shock, the end, the event). Questions and the tour keep the plain sky, so choices and
 * demos stay sharp.
 */
export function OnboardingV9Screen() {
  return <GuideScreen art="beats" />;
}

/**
 * The picture guide (v10): the v7 run where every line of the System comes with its own picture, as
 * in v6: the art clear up top and falling into the night before the words and the answers.
 */
export function OnboardingV10Screen() {
  return <GuideScreen art="bands" />;
}

/**
 * Which pages show art: none (v7), every page that has some, veiled behind it (v8), the story beats
 * only (v9), every page with its own picture as a band up top (v10).
 */
type GuideArt = 'none' | 'all' | 'beats' | 'bands';

/** v10: the tour's pages get a picture too, so every line of the System has one. */
const BAND_STAGE: Partial<Record<Step, ArtStage>> = { ...ART_STAGE, event: undefined };
/** v10: the art's height, a share of the screen, as in v6: the top half, falling into the night. */
const BAND_SHARE = 0.56;
/**
 * v10's questions, laid out as in v6: the art up top, the System's emblem small above it, its words
 * in the middle and the answers docked at the bottom, under the thumb.
 */
const LOW_QUESTIONS: ReadonlySet<Step> = new Set<Step>(['name', 'battle', 'foe', 'screen']);
/** The emblem crowning a v10 question, small under the top bar. */
const CROWN = 52;

/** The story beats of v9: one big line, nothing to pick, so the art has the room. */
const BEAT_STEPS: ReadonlySet<Step> = new Set<Step>(['intro', 'call', 'nameReact', 'shock', 'ready', 'event']);

function GuideScreen({ art }: { art: GuideArt }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1';
  const canSwitch = useIsAdmin() === true || preview || __DEV__;
  const [begun, setBegun] = useState(false);

  if (begun) {
    return (
      <>
        <GuideRun art={art} />
        <OnboardingMusic />
      </>
    );
  }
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
      <OnboardingMusic />
    </View>
  );
}

function GuideRun({ art: artMode }: { art: GuideArt }) {
  const illustrated = artMode !== 'none';
  const db = useDb();
  const router = useRouter();
  const { colors, palette, themeId } = useTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1';
  const canSwitch = useIsAdmin() === true || preview || __DEV__;
  const storeOpen = isStoreOpen();

  const [step, setStep] = useState<Step>('intro');
  const [introIndex, setIntroIndex] = useState(0);
  /** The question whose bubble is fully typed: its answers show only then. */
  const [asked, setAsked] = useState<Step | null>(null);
  /** Starts at 1: the System flares as it first appears. */
  const [flareKey, setFlareKey] = useState(1);
  /** Window y of the Focus demo's dial, so the clock rings behind it centre on it. */
  const [dialY, setDialY] = useState<number | undefined>(undefined);
  const [name, setName] = useState('');
  const [fights, setFights] = useState<readonly FightId[]>([]);
  const [foe, setFoe] = useState<FoeId | null>(null);
  const [screenPick, setScreenPick] = useState<number | null>(null);
  const [forgeDone, setForgeDone] = useState(0);
  /** The save's bar: it fills continuously while the checklist ticks line by line. */
  const [forgeBar] = useState(() => new Animated.Value(0));
  const [questIds, setQuestIds] = useState<readonly string[]>([]);
  const [access, setAccess] = useState<'ask' | 'granted' | 'unavailable'>('unavailable');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  /** No Winter Arc is open right now: the page says so and lets the player go on. */
  const [eventClosed, setEventClosed] = useState(false);

  const busy = useRef(false);
  const [stageIn] = useState(() => new Animated.Value(0));
  const [lineIn] = useState(() => new Animated.Value(0));
  const [appear] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const [progress] = useState(() => new Animated.Value(0));

  const trimmed = name.trim();
  const nameOk = trimmed.length >= 1 && trimmed.length <= PRODUCT.profile.maxNameLength;
  const maxFights = PRODUCT.onboarding.maxFights;
  const restDays: readonly IsoWeekday[] = DEFAULT_REST_DAYS;
  const pace = V2.recommendedPaceMin;
  const quests = useMemo<StarterQuestDraft[]>(() => starterQuestDrafts(fights, restDays, (id) => tc.battle.options[id].quest), [fights, restDays]);
  const screenMin = screenPick === null ? 0 : (V2.screenChoicesMin[screenPick] ?? 0);

  // ---- Where the System stands ----
  const topBar = insets.top + space.sm + 36;
  const spotOf = (spot: Spot) => {
    switch (spot) {
      case 'hero':
        return { x: screen.width / 2, y: screen.height * 0.28, scale: 1 };
      case 'react':
        return { x: screen.width / 2, y: screen.height * 0.27, scale: 0.8 };
      case 'forge':
        return { x: screen.width / 2, y: screen.height * 0.25, scale: 0.75 };
      case 'party':
        return { x: screen.width / 2, y: screen.height * 0.25, scale: 0.9 };
      case 'perch':
        return { x: space.md + PERCH / 2, y: topBar + space.md + PERCH / 2, scale: PERCH / EMBLEM_SIZE };
      case 'crown':
        return { x: screen.width / 2, y: topBar + space.sm + CROWN / 2, scale: CROWN / EMBLEM_SIZE };
    }
  };
  /** Where the System stands on a step: v10's questions crown the page instead of the perch. */
  const spotFor = (of: Step): Spot => (artMode === 'bands' && LOW_QUESTIONS.has(of) ? 'crown' : SPOT[of]);
  const lowQuestion = artMode === 'bands' && LOW_QUESTIONS.has(step);
  const spot = spotOf(spotFor(step));
  const [emblemX] = useState(() => new Animated.Value(spot.x));
  const [emblemY] = useState(() => new Animated.Value(spot.y));
  const [emblemScale] = useState(() => new Animated.Value(reducedMotion ? spot.scale : 0.4));
  /** Top of the words under the System, wherever it stands in the middle. */
  const below = spot.y + (EMBLEM_SIZE * spot.scale) / 2 + space.lg;

  // The System travels to its next place: a spring, so it lands with a slight overshoot.
  useEffect(() => {
    const target = spotOf(spotFor(step));
    const config = { stiffness: 120, damping: 17, mass: 1, useNativeDriver: NATIVE };
    if (reducedMotion) {
      emblemX.setValue(target.x);
      emblemY.setValue(target.y);
      emblemScale.setValue(target.scale);
      return;
    }
    Animated.parallel([
      Animated.spring(emblemX, { toValue: target.x, ...config }),
      Animated.spring(emblemY, { toValue: target.y, ...config }),
      Animated.spring(emblemScale, { toValue: target.scale, ...config }),
    ]).start();
    // Recomputed from the step and the screen only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, screen.width, screen.height, topBar]);

  // The first appearance: the System materialises in the dark.
  useEffect(() => {
    if (reducedMotion) {
      stageIn.setValue(1);
      lineIn.setValue(1);
      return;
    }
    Animated.timing(appear, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    Animated.spring(stageIn, { toValue: 1, stiffness: 140, damping: 18, mass: 1, useNativeDriver: NATIVE }).start();
    Animated.timing(lineIn, { toValue: 1, duration: 520, delay: 450, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    playOnboardingSound('mystical');
  }, [appear, stageIn, lineIn, reducedMotion]);

  // The journey's bar.
  useEffect(() => {
    const index = JOURNEY.indexOf(step);
    const value = index < 0 ? (STEPS.indexOf(step) > STEPS.indexOf('notify') ? 1 : 0) : (index + 1) / JOURNEY.length;
    Animated.timing(progress, { toValue: value, duration: reducedMotion ? 0 : 500, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [step, progress, reducedMotion]);

  // ---- The art (v8: every page that has some; v9: the story beats) ----
  const artSource = (() => {
    const stage = artMode === 'bands' ? BAND_STAGE[step] : ART_STAGE[step];
    if (!illustrated || !stage || (artMode === 'beats' && !BEAT_STEPS.has(step))) return null;
    if (stage === 'winterArc') return questDemoArt();
    const art = artForStage(stage, themeId, palette);
    return art.kind === 'scene' || art.kind === 'banner' || art.kind === 'wallpaper' ? art.source : null;
  })();

  // ---- Moving on ----
  /** The next page; the Legend Pass only while the store is open. */
  const nextOf = (from: Step): Step => {
    const next = STEPS[STEPS.indexOf(from) + 1] ?? 'event';
    return next === 'pass' && !storeOpen ? 'event' : next;
  };

  /** The page's words sink away, the System travels, the next words rise in. */
  const go = (next: Step) => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    // Each page opens with its own sound; a reaction follows the answer's own click in silence.
    if (!REACTS.has(next)) {
      if (STEPS.indexOf(next) < STEPS.indexOf(step)) playOnboardingSound('paper');
      else if (next === 'forge') playOnboardingSound('progress');
      else if (next === 'ready') playOnboardingSound('treasure');
      else if (next === 'pass' || next === 'event') playOnboardingSound('elegant');
      else if (next === 'call') playOnboardingSound('mystical');
      else playOnboardingSound('nextPage');
    }
    const land = () => {
      // The domains question always opens with nothing picked.
      if (next === 'battle') setFights([]);
      setStep(next);
      setAsked(null);
      if (spotFor(next) !== 'perch' && spotFor(next) !== 'crown') setFlareKey((key) => key + 1);
      if (reducedMotion) {
        stageIn.setValue(1);
        busy.current = false;
        return;
      }
      stageIn.setValue(0);
      Animated.spring(stageIn, { toValue: 1, stiffness: 140, damping: 18, mass: 1, useNativeDriver: NATIVE }).start();
      busy.current = false;
    };
    if (reducedMotion) {
      land();
      return;
    }
    Animated.timing(stageIn, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start(land);
  };

  const nextIntroLine = () => {
    if (introIndex >= t.intro.length - 1) {
      go('call');
      return;
    }
    const swap = () => {
      setIntroIndex((index) => index + 1);
      setFlareKey((key) => key + 1);
      playPressHaptic();
      playOnboardingSound('paper');
      if (reducedMotion) return;
      lineIn.setValue(0);
      Animated.timing(lineIn, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    };
    if (reducedMotion) swap();
    else Animated.timing(lineIn, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start(swap);
  };

  // Intro lines and reactions move on by themselves (a tap moves on sooner).
  useEffect(() => {
    if (step === 'intro') {
      const id = setTimeout(nextIntroLine, INTRO_HOLD_MS);
      return () => clearTimeout(id);
    }
    if (!REACTS.has(step)) return undefined;
    const id = setTimeout(() => go(nextOf(step)), REACT_HOLD_MS);
    return () => clearTimeout(id);
    // Restarts only on a new step or line; the handlers are fresh closures each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, introIndex]);

  // ---- Save, access and leaving (as in the System run v5) ----
  const save = async (): Promise<boolean> => {
    setError(null);
    if (preview) {
      return true;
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
      return true;
    } catch (e) {
      releaseOnboardingRun();
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  };

  /** Ticks the checklist while the save runs; moves on only when both are done. */
  const forge = () => {
    setForgeDone(0);
    const total = t.forge.steps.length;
    forgeBar.setValue(0);
    Animated.timing(forgeBar, {
      toValue: 1,
      duration: reducedMotion ? 0 : total * FORGE_TICK_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();
    const ticks = new Promise<void>((resolve) => {
      let done = 0;
      const id = setInterval(
        () => {
          done += 1;
          setForgeDone(done);
          if (done < total) playCheckHaptic();
          if (done >= total) {
            clearInterval(id);
            resolve();
          }
        },
        reducedMotion ? 80 : FORGE_TICK_MS,
      );
    });
    void Promise.all([save(), ticks]).then(([ok]) => {
      if (!ok) return;
      playSealHaptic();
      setTimeout(() => go('ready'), reducedMotion ? 0 : 450);
    });
  };

  const forgeStarted = useRef(false);
  useEffect(() => {
    if (step !== 'forge') {
      forgeStarted.current = false;
      return;
    }
    if (forgeStarted.current) return;
    forgeStarted.current = true;
    forge();
  });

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
    if (step !== 'access') return;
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
  }, [step]);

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

  /** Joins the live Winter Arc, then Home; when none is open, says so once and lets the player go on. */
  const joinEvent = async () => {
    if (preview || eventClosed) {
      playUiEffect('button');
      leaveToHome();
      return;
    }
    setLoading(true);
    let joined = false;
    try {
      await refreshCampaigns(db, systemClock, { force: true }).catch(() => undefined);
      const board = await loadCampaignBoard(db, systemClock);
      const live = [...board.open, ...board.joined].find((view) => isWinterArc(view.campaign.title));
      joined = live ? live.joinedOn !== null || (await joinCampaign(db, systemClock, live.campaign.id)) : false;
    } catch {
      joined = false;
    }
    setLoading(false);
    if (joined) {
      playOnboardingSound('treasure');
      playSealHaptic();
      leaveToHome();
    } else {
      playUiEffect('popup');
      setEventClosed(true);
    }
  };

  const handleStore = async (purchase: () => Promise<PurchaseResult>) => {
    setError(null);
    setLoading(true);
    const result = await purchase();
    setLoading(false);
    if (result.status === 'purchased') {
      playOnboardingSound('treasure');
      go('event');
    } else if (result.status === 'unavailable') {
      playUiEffect('popup');
      setError(tc.pass.unavailableBody);
    }
  };

  // ---- Answers ----
  const accept = () => {
    playUiEffect('confirm');
    playSealHaptic();
    go('name');
  };
  const sendName = () => {
    if (!nameOk) return;
    Keyboard.dismiss();
    playUiEffect('confirm');
    go('nameReact');
  };
  const lockIn = () => {
    if (fights.length === 0) return;
    playUiEffect('confirm');
    go('battleReact');
  };
  const pickFoe = (id: FoeId) => {
    setFoe(id);
    playUiEffect('confirm');
    setTimeout(() => go('foeReact'), reducedMotion ? 0 : PICK_PAUSE_MS);
  };
  const pickScreen = (index: number) => {
    setScreenPick(index);
    playUiEffect('confirm');
    setTimeout(() => {
      playSealHaptic();
      go('shock');
    }, reducedMotion ? 0 : PICK_PAUSE_MS);
  };
  const goOn = () => {
    playUiEffect('button');
    go(nextOf(step));
  };
  /** Opens the phone's Screen Time (iOS) or usage access (Android) prompt, then moves on whatever the answer. */
  const allowAccess = async () => {
    if (!preview && access === 'ask') {
      setLoading(true);
      const found = await accessPermission().catch(() => null);
      if (found?.missing) await requestBlockerPermission(db, systemClock, found.permission).catch(() => undefined);
      setLoading(false);
      setAccess('granted');
    }
    playUiEffect('confirm');
    go(nextOf('access'));
  };
  const allowNotifications = async () => {
    if (!preview) {
      setLoading(true);
      await requestPermissionInContext(db, systemClock).catch(() => undefined);
      setLoading(false);
    }
    playUiEffect('confirm');
    go(nextOf('notify'));
  };

  // ---- The page ----
  const registration = JOURNEY.includes(step);
  const back = backOf(step);
  const ready = asked === step;
  const stageMotion = {
    opacity: stageIn,
    transform: [{ translateY: stageIn.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  };
  const fightNames = fights.map((id) => FIGHT_NAMES[id]).join(', ');
  const heroClass = t5.status.classNames[heroClassForFights(fights)];

  /** A reaction: the System's line under it, the answer as a chip, a tap moves on. */
  const reaction = (line: Line, chip: string | null, sub?: string) => (
    <Pressable style={StyleSheet.absoluteFill} onPress={() => go(nextOf(step))} accessibilityRole="button" accessibilityHint={t.tapToContinue}>
      <View style={[styles.below, { top: below }]}>
        <BigLine line={line} />
        {sub ? <Text style={[styles.sub, { color: colors.textMuted }]}>{sub}</Text> : null}
        {chip ? (
          <Reveal index={2} reducedMotion={reducedMotion}>
            <View style={[styles.chip, { borderColor: withAlpha(palette.secondary, 0.6), backgroundColor: withAlpha(palette.secondary, 0.16) }]}>
              <MaterialCommunityIcons name="check" size={16} color={palette.secondary} />
              <Text style={[styles.chipText, { color: colors.text }]}>{chip}</Text>
            </View>
          </Reveal>
        ) : null}
      </View>
      <Text style={[styles.tap, { color: withAlpha(colors.text, 0.4), bottom: insets.bottom + space.xl }]}>{t.tapToContinue}</Text>
    </Pressable>
  );

  /** A question: the System's bubble beside it, then the answers once it is typed. */
  /**
   * `top` reads from the top; `center` sets the page's block in the middle of the room left;
   * `fill` lets it take all that room (the quest list runs down to the button).
   */
  const asking = (question: string, body: ReactNode, footer?: ReactNode, layout: 'top' | 'center' | 'fill' = 'top', over?: ReactNode) =>
    lowQuestion ? (
      // v10: the art keeps the top half (with `over` set on it); words and answers sit at the bottom.
      <View style={[styles.flex, { paddingTop: topBar + CROWN + space.md }]}>
        <View style={styles.over}>{ready ? over : null}</View>
        <View style={styles.low}>
          <SpeechBubble key={step} text={question} reducedMotion={reducedMotion} onDone={() => setAsked(step)} />
          {ready ? <View style={styles.bodyTop}>{body}</View> : null}
        </View>
        <View style={[styles.dock, { paddingBottom: insets.bottom + space.lg }]}>{footer && ready ? footer : null}</View>
      </View>
    ) : (
    <View style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.perchContent, { paddingTop: topBar + space.md }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.bubbleRow}>
          <SpeechBubble key={step} text={question} reducedMotion={reducedMotion} onDone={() => setAsked(step)} />
        </View>
        {ready ? <View style={layout === 'top' ? styles.bodyTop : layout === 'center' ? styles.bodyCenter : styles.flex}>{body}</View> : null}
      </ScrollView>
      {footer && ready ? <View style={[styles.dock, { paddingBottom: insets.bottom + space.lg }]}>{footer}</View> : null}
    </View>
    );

  const page = ((): ReactNode => {
    switch (step) {
      case 'intro': {
        const line = t.intro[introIndex] ?? t.intro[0];
        return (
          <Pressable style={StyleSheet.absoluteFill} onPress={nextIntroLine} accessibilityRole="button" accessibilityHint={t.tapToContinue}>
            <Animated.View
              style={[
                styles.below,
                { top: below, opacity: lineIn, transform: [{ translateY: lineIn.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] },
              ]}
            >
              <BigLine line={line} />
            </Animated.View>
            <Dots count={t.intro.length} index={introIndex} bottom={insets.bottom + space.xl} />
          </Pressable>
        );
      }
      case 'call':
        return (
          <View style={styles.flex}>
            <View style={[styles.below, { top: below }]}>
              <BigLine line={t.call.title} />
              <Reveal index={1} reducedMotion={reducedMotion}>
                <Text style={[styles.sub, { color: colors.text }]}>{t.call.line}</Text>
              </Reveal>
            </View>
            <View style={[styles.dock, styles.dockBottom, { paddingBottom: insets.bottom + space.lg }]}>
              <Reveal index={3} reducedMotion={reducedMotion}>
                <DockButton label={t.call.accept} onPress={accept} loading={false} />
              </Reveal>
              <Text style={[styles.hint, { color: colors.textMuted }]}>{t.call.hint}</Text>
            </View>
          </View>
        );
      case 'name':
        return asking(
          t.name.question,
          <Reveal index={0} reducedMotion={reducedMotion}>
            <OnboardingTextField
              value={name}
              onChangeText={setName}
              label={tc.nameLabel}
              placeholder={t.name.placeholder}
              autoFocus
              autoCapitalize="words"
              maxLength={PRODUCT.profile.maxNameLength}
              onSubmit={sendName}
              showCount
            />
          </Reveal>,
          <DockButton label={t.name.cta} onPress={sendName} disabled={!nameOk} loading={false} />,
        );
      case 'nameReact':
        return reaction(t.name.react(trimmed), null);
      case 'battle':
        return asking(
          t.battle.question,
          <>
            {lowQuestion ? null : (
              <Reveal index={0} reducedMotion={reducedMotion}>
                <BattleRadar fights={fights} restDays={restDays} size={BATTLE_RADAR} />
              </Reveal>
            )}
            <Reveal index={0} reducedMotion={reducedMotion}>
              <View style={styles.noteRow}>
                <Text style={[styles.note, { color: colors.textMuted }]}>{t.battle.note(maxFights)}</Text>
                <Text style={[styles.count, { color: fights.length >= maxFights ? palette.secondary : colors.textMuted }]}>
                  {`${fights.length}/${maxFights}`}
                </Text>
              </View>
            </Reveal>
            <View style={styles.tiles}>
              {FIGHTS.map((id, index) => (
                <Reveal key={id} index={index + 1} reducedMotion={reducedMotion} style={styles.tileSlot}>
                  <FightTile
                    id={id}
                    selected={fights.includes(id)}
                    disabled={fights.length >= maxFights && !fights.includes(id)}
                    onPress={() => setFights((list) => toggleFight(list, id))}
                  />
                </Reveal>
              ))}
            </View>
          </>,
          <DockButton label={t.battle.cta} onPress={lockIn} disabled={fights.length === 0} loading={false} />,
          'center',
          <Reveal index={0} reducedMotion={reducedMotion}>
            <BattleRadar fights={fights} restDays={restDays} size={BATTLE_RADAR} />
          </Reveal>,
        );
      case 'battleReact':
        return reaction(t.battle.react(heroClass), fightNames);
      case 'foe':
        return asking(
          t.foe.question,
          <OptionList>
            {FOES.map((id, index) => (
              <Reveal key={id} index={index} reducedMotion={reducedMotion}>
                <OptionRow selected={foe === id} icon={FOE_ICON[id]} label={tc.foe.options[id]} onPress={() => pickFoe(id)} />
              </Reveal>
            ))}
          </OptionList>,
        );
      case 'foeReact':
        return reaction(t.foe.react, foe ? tc.foe.options[foe] : null, t.foe.sub);
      case 'screen':
        return asking(
          t.screen.question,
          <>
            <Reveal index={0} reducedMotion={reducedMotion}>
              <Text style={[styles.note, { color: colors.textMuted }]}>{t.screen.note}</Text>
            </Reveal>
            <OptionList>
              {t2.screen.choices.map((label, index) => (
                <Reveal key={label} index={index + 1} reducedMotion={reducedMotion}>
                  <OptionRow selected={screenPick === index} icon={SCREEN_ICON} label={label} onPress={() => pickScreen(index)} />
                </Reveal>
              ))}
            </OptionList>
          </>,
        );
      case 'shock':
        return (
          <View style={styles.flex}>
            <View style={[styles.below, { top: below }]}>
              <ShockStep screenMin={screenMin} reducedMotion={reducedMotion} />
            </View>
            <View style={[styles.dock, styles.dockBottom, { paddingBottom: insets.bottom + space.lg }]}>
              <Reveal index={3} reducedMotion={reducedMotion}>
                <DockButton label={t2.shock.cta} onPress={goOn} loading={false} />
              </Reveal>
            </View>
          </View>
        );
      case 'forge':
        return (
          <View style={styles.flex}>
            <View style={[styles.below, { top: below }]}>
              <Text style={[styles.forgeTitle, { color: colors.text }]}>{t.forge.title}</Text>
              <View style={[styles.forgeTrack, { backgroundColor: withAlpha(colors.text, 0.08) }]}>
                <GlowFill value={forgeBar} height={6} />
              </View>
              <View style={styles.checklist}>
                {t.forge.steps.map((label, index) => {
                  const done = index < forgeDone;
                  return (
                    <View key={label} style={styles.checkRow}>
                      <MaterialCommunityIcons
                        name={done ? 'check-circle' : 'circle-outline'}
                        size={20}
                        color={done ? palette.secondary : withAlpha(colors.text, 0.3)}
                      />
                      <Text style={[styles.checkText, { color: done ? colors.text : colors.textMuted }]}>{label}</Text>
                    </View>
                  );
                })}
              </View>
              {error ? <Text style={[styles.hint, { color: colors.danger }]}>{error}</Text> : null}
            </View>
            {error ? (
              <View style={[styles.dock, styles.dockBottom, { paddingBottom: insets.bottom + space.lg }]}>
                <DockButton label={t.forge.retry} onPress={forge} loading={false} />
              </View>
            ) : null}
          </View>
        );
      case 'before':
        return asking(
          t.before.bubble,
          <Reveal index={0} reducedMotion={reducedMotion}>
            <View style={styles.show}>
              <BeforeStep {...{ screenMin, paceMin: pace, restDays, fights, foe, reducedMotion }} brief />
            </View>
          </Reveal>,
          <DockButton label={t.continue} onPress={goOn} loading={false} />,
          'center',
        );
      case 'after':
        return asking(
          t.after.bubble,
          <Reveal index={0} reducedMotion={reducedMotion}>
            <View style={styles.show}>
              <AfterStep {...{ screenMin, paceMin: pace, restDays, fights, foe, reducedMotion }} brief />
            </View>
          </Reveal>,
          <DockButton label={t.continue} onPress={goOn} loading={false} />,
          'center',
        );
      case 'focus':
        return asking(
          t.focus.bubble,
          <Reveal index={0} reducedMotion={reducedMotion}>
            <FocusDemo reducedMotion={reducedMotion} realTime showApps onDialCenter={setDialY} />
          </Reveal>,
          <DockButton label={t.continue} onPress={goOn} loading={false} />,
          'center',
        );
      case 'access':
        return (
          <PermissionPage
            line={t.access.title}
            sub={access === 'unavailable' ? t.access.unavailable : t.access.sub}
            canAsk={access === 'ask'}
            onAllow={() => void allowAccess()}
            onLater={goOn}
            loading={loading}
            top={below}
            bottom={insets.bottom + space.lg}
            reducedMotion={reducedMotion}
          />
        );
      case 'quests':
        return asking(
          t.quests.bubble,
          <Reveal index={0} reducedMotion={reducedMotion} style={styles.flex}>
            <QuestDemo reducedMotion={reducedMotion} fill categoryColors />
          </Reveal>,
          <DockButton label={t.continue} onPress={goOn} loading={false} />,
          'fill',
        );
      case 'skills':
        return asking(
          t.skills.bubble,
          <Reveal index={0} reducedMotion={reducedMotion}>
            <SkillTreeDemo reducedMotion={reducedMotion} />
          </Reveal>,
          <DockButton label={t.continue} onPress={goOn} loading={false} />,
          'center',
        );
      case 'stats':
        return asking(
          t.stats.bubble,
          <Reveal index={0} reducedMotion={reducedMotion}>
            <RadarDemo reducedMotion={reducedMotion} />
          </Reveal>,
          <DockButton label={t.continue} onPress={goOn} loading={false} />,
          'center',
        );
      case 'ranking': {
        const me: LeaderboardEntry = {
          rank: 87,
          playerId: 'me',
          pseudo: trimmed || t.ranking.you,
          level: 1,
          totalXp: 0,
          avatarUrl: null,
          power: 0,
          parts: { focus: 0, consistency: 0, screen: null },
          focusSec: 0,
          activeDays: 0,
          periodDays: 7,
          screenAvgSec: null,
        };
        return asking(
          t.ranking.bubble,
          <>
            <Reveal index={0} reducedMotion={reducedMotion}>
              <LeaderboardPodium top={DEMO_BOARD.slice(0, 3)} metric="power" meId={null} onPress={() => undefined} />
            </Reveal>
            <View style={styles.board}>
              {DEMO_BOARD.slice(3).map((entry, index) => (
                <Reveal key={entry.playerId} index={index + 1} reducedMotion={reducedMotion}>
                  <LeaderboardRow entry={entry} metric="power" isMe={false} onPress={() => undefined} />
                </Reveal>
              ))}
              <Reveal index={3} reducedMotion={reducedMotion}>
                <LeaderboardRow entry={me} metric="power" isMe onPress={() => undefined} />
              </Reveal>
            </View>
            <Reveal index={4} reducedMotion={reducedMotion}>
              <Text style={[styles.note, styles.centered, { color: colors.textMuted }]}>{t.ranking.climb}</Text>
            </Reveal>
          </>,
          <DockButton label={t.continue} onPress={goOn} loading={false} />,
          'center',
        );
      }
      case 'notify':
        return (
          <PermissionPage
            line={t.notify.title}
            sub={t.notify.sub}
            canAsk
            onAllow={() => void allowNotifications()}
            onLater={goOn}
            loading={loading}
            top={below}
            bottom={insets.bottom + space.lg}
            reducedMotion={reducedMotion}
          />
        );
      case 'ready':
        return (
          <View style={styles.flex}>
            <SystemPulse x={spot.x} y={spot.y} size={EMBLEM_SIZE * spot.scale} reducedMotion={reducedMotion} />
            <View style={[styles.below, { top: below }]}>
              <BigLine line={t.ready.title(trimmed)} />
              <Reveal index={1} reducedMotion={reducedMotion}>
                <Text style={[styles.sub, { color: colors.textMuted }]}>{t.ready.sub}</Text>
              </Reveal>
            </View>
            <View style={[styles.dock, styles.dockBottom, { paddingBottom: insets.bottom + space.lg }]}>
              <Reveal index={3} reducedMotion={reducedMotion}>
                <DockButton label={t.continue} onPress={goOn} loading={false} />
              </Reveal>
            </View>
          </View>
        );
      case 'pass':
        return asking(
          t.pass.bubble,
          <Reveal index={0} reducedMotion={reducedMotion}>
            <TrialOffer
              heroName={trimmed}
              busy={loading}
              error={error}
              onPurchase={(planId: PremiumPlanId) => void handleStore(() => purchasePlan(planId))}
              onRestore={() => void handleStore(restorePurchases)}
              onSkip={() => go('event')}
            />
          </Reveal>,
        );
      case 'event':
        return asking(
          eventClosed ? t.event.closedBubble(trimmed) : t.event.bubble(trimmed),
          <EventCard closed={eventClosed} reducedMotion={reducedMotion} />,
          <>
            <DockButton label={eventClosed ? t.continue : tc.winterArc.join} onPress={() => void joinEvent()} loading={loading} />
            {eventClosed ? null : (
              <Pressable onPress={leaveToHome} disabled={loading} hitSlop={8} accessibilityRole="button">
                <Text style={[styles.later, { color: colors.textMuted }]}>{t.later}</Text>
              </Pressable>
            )}
          </>,
          'center',
        );
    }
  })();

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.abyss }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <FeatureBackdrop reducedMotion={reducedMotion} />
      </View>
      {illustrated ? (
        <IllustrationStage
          source={artSource}
          artKey={artSource ? ((artMode === 'bands' ? BAND_STAGE[step] : ART_STAGE[step]) ?? null) : null}
          height={artMode === 'bands' ? Math.round(screen.height * BAND_SHARE) : screen.height}
          reducedMotion={reducedMotion}
          veil={artMode === 'bands' ? 'band' : SPOT[step] === 'perch' || step === 'shock' ? 'deep' : 'band'}
        />
      ) : null}
      {step === 'focus' ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: stageIn }]} pointerEvents="none">
          <ChronoBackdrop centerY={dialY} />
        </Animated.View>
      ) : null}
      {step === 'skills' ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: stageIn }]} pointerEvents="none">
          <SkillTreeSky width={screen.width} height={screen.height} bandHeight={screen.height} accent={palette.secondary} />
        </Animated.View>
      ) : null}

      <Animated.View style={[styles.flex, stageMotion]}>{page}</Animated.View>

      {/* The top bar: back on a question, the registration's progress. */}
      <View style={[styles.topBar, { top: insets.top + space.sm }]} pointerEvents="box-none">
        <View style={styles.backSlot}>
          {back ? (
            <Pressable
              onPress={() => {
                playOnboardingSound('paper');
                go(back);
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={tc.launcher.back}
            >
              <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
            </Pressable>
          ) : null}
        </View>
        <View
          style={[styles.track, { backgroundColor: withAlpha(colors.text, registration ? 0.08 : 0) }]}
          accessibilityLabel={registration ? t.progressA11y(JOURNEY.indexOf(step) + 1, JOURNEY.length) : undefined}
        >
          {registration ? (
            <GlowFill value={progress} height={4} />
          ) : null}
        </View>
        <View style={styles.backSlot}>{canSwitch ? <OnboardingVersionSwitch /> : null}</View>
      </View>

      {/* The System itself: one emblem for the whole run, travelling between its places. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.emblem,
          {
            opacity: appear,
            transform: [
              { translateX: Animated.add(emblemX, -EMBLEM_SIZE / 2) },
              { translateY: Animated.add(emblemY, -EMBLEM_SIZE / 2) },
              { scale: emblemScale },
            ],
          },
        ]}
      >
        <SystemEmblem flareKey={flareKey} busy={step === 'forge'} reducedMotion={reducedMotion} />
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

/** A permission: the System asks in big in the middle, Allow or Not now. */
function PermissionPage(props: {
  line: Line;
  sub: string;
  canAsk: boolean;
  onAllow: () => void;
  onLater: () => void;
  loading: boolean;
  top: number;
  bottom: number;
  reducedMotion: boolean;
}) {
  const { colors } = useTheme();
  const { line, sub, canAsk, onAllow, onLater, loading, top, bottom, reducedMotion } = props;
  return (
    <View style={styles.flex}>
      <View style={[styles.below, { top }]}>
        <BigLine line={line} />
        <Reveal index={1} reducedMotion={reducedMotion}>
          <Text style={[styles.sub, { color: colors.textMuted }]}>{sub}</Text>
        </Reveal>
      </View>
      <View style={[styles.dock, styles.dockBottom, { paddingBottom: bottom }]}>
        <Reveal index={2} reducedMotion={reducedMotion}>
          <DockButton label={canAsk ? t.allow : t.continue} onPress={onAllow} loading={loading} />
        </Reveal>
        {canAsk ? (
          <Pressable onPress={onLater} disabled={loading} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.later, { color: colors.textMuted }]}>{t.later}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const CATEGORY = new Map<string, { icon: string; color: string }>(PRODUCT.categories.fixed.map((category) => [category.id, category]));

/**
 * A domain to train, in its own colour as the quest cards are: the category's icon in a tinted
 * tile, the card washed in the colour, lit all round with a glow once picked.
 */
function FightTile({ id, selected, disabled, onPress }: { id: FightId; selected: boolean; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const category = CATEGORY.get(id);
  const color = category?.color ?? colors.text;
  const label = FIGHT_NAMES[id];
  return (
    <Pressable
      onPress={() => {
        playUiEffect('filterSmall');
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="checkbox"
      aria-checked={selected} aria-disabled={disabled}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.tile,
        {
          borderColor: withAlpha(color, selected ? 0.85 : 0.3),
          backgroundColor: withAlpha(colors.night, 0.7),
          boxShadow: selected ? `0 0 14px ${withAlpha(color, 0.4)}` : 'none',
        },
        disabled && styles.faded,
        pressed && styles.pressed,
      ]}
    >
      <LinearGradient
        colors={[withAlpha(color, selected ? 0.3 : 0.12), withAlpha(color, selected ? 0.1 : 0.02)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={[styles.tileIcon, { backgroundColor: withAlpha(color, selected ? 0.28 : 0.16), borderColor: withAlpha(color, 0.6) }]}>
        <MaterialCommunityIcons name={(category?.icon ?? 'star') as never} size={20} color={color} />
      </View>
      <Text style={[styles.tileLabel, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
      {selected ? <MaterialCommunityIcons name="check-circle" size={18} color={color} /> : null}
    </Pressable>
  );
}

/**
 * The live event, as a poster: the Winter Arc's own art with its name over it, the promise in one
 * line, then the daily habits it asks for, each lit in its own row.
 */
function EventCard({ closed, reducedMotion }: { closed: boolean; reducedMotion: boolean }) {
  const { colors, palette } = useTheme();
  const tw = tc.winterArc;
  return (
    <>
      <Reveal index={0} reducedMotion={reducedMotion}>
        <View style={[styles.poster, { borderColor: withAlpha(palette.secondary, 0.45), boxShadow: `0 0 22px ${withAlpha(palette.secondary, 0.22)}` }]}>
          <Image source={questDemoArt()} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" />
          <LinearGradient
            colors={[withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0.55), withAlpha(colors.abyss, 0.95)]}
            locations={[0.2, 0.6, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.posterText}>
            <Text style={[styles.posterBadge, { color: palette.secondary, borderColor: withAlpha(palette.secondary, 0.7) }]}>{tw.badge.toUpperCase()}</Text>
            <Text style={[styles.posterTitle, { color: colors.text }]} accessibilityRole="header">
              {tw.title}
            </Text>
          </View>
        </View>
      </Reveal>
      <Reveal index={1} reducedMotion={reducedMotion}>
        <Text style={[styles.note, styles.centered, { color: colors.text }]}>{tw.line}</Text>
      </Reveal>
      <Reveal index={2} reducedMotion={reducedMotion}>
        <View style={[styles.habits, { backgroundColor: withAlpha(colors.night, 0.55), borderColor: withAlpha(colors.text, 0.1) }]}>
          {WINTER_ARC_QUESTS.map((quest) => (
            <View key={quest.id} style={styles.habit}>
              <View style={[styles.habitIcon, { backgroundColor: withAlpha(palette.secondary, 0.14) }]}>
                <MaterialCommunityIcons name={quest.icon as never} size={16} color={palette.secondary} />
              </View>
              <Text style={[styles.habitText, { color: colors.text }]} numberOfLines={1}>
                {quest.title}
              </Text>
            </View>
          ))}
        </View>
      </Reveal>
      {closed ? (
        <View style={styles.closedRow}>
          <MaterialCommunityIcons name="calendar-clock" size={18} color={colors.textMuted} />
          <Text style={[styles.note, styles.flex, { color: colors.textMuted }]}>{tw.notLive}</Text>
        </View>
      ) : null}
    </>
  );
}

/** The intro's page dots. */
function Dots({ count, index, bottom }: { count: number; index: number; bottom: number }) {
  const { colors, palette } = useTheme();
  return (
    <View style={[styles.dots, { bottom }]}>
      {Array.from({ length: count }, (_, dot) => (
        <View
          key={dot}
          style={[styles.dot, dot === index ? { width: 22, backgroundColor: palette.secondary } : { backgroundColor: withAlpha(colors.text, 0.25) }]}
        />
      ))}
    </View>
  );
}

/** The bar's light: faint at its start, white-hot at its head, with a halo in the realm's colour. */
function GlowFill({ value, height }: { value: Animated.Value; height: number }) {
  const { palette } = useTheme();
  const head = height + 2;
  return (
    <Animated.View
      style={[
        styles.fill,
        {
          height,
          borderRadius: height / 2,
          width: value.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          boxShadow: `0 0 8px ${withAlpha(palette.secondary, 0.75)}, 0 0 18px ${withAlpha(palette.secondary, 0.35)}`,
        },
      ]}
    >
      <LinearGradient
        colors={[withAlpha(palette.secondary, 0.25), withAlpha(palette.secondary, 0.85), palette.secondary, '#FFFFFF']}
        locations={[0, 0.55, 0.9, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[StyleSheet.absoluteFill, { borderRadius: height / 2 }]}
      />
      <View
        style={[
          styles.fillHead,
          { width: head, height: head, borderRadius: head / 2, backgroundColor: '#FFFFFF', boxShadow: `0 0 10px 3px ${withAlpha(palette.secondary, 0.9)}` },
        ]}
      />
    </Animated.View>
  );
}

const PULSE_RINGS = 3;

/**
 * The end, said the System's way: the emblem stays still and sends out a few HUD rings that widen
 * and fade, one after the other, then once more now and then. No confetti, no jumping.
 */
function SystemPulse({ x, y, size, reducedMotion }: { x: number; y: number; size: number; reducedMotion: boolean }) {
  const { palette } = useTheme();
  const [waves] = useState(() => Array.from({ length: PULSE_RINGS }, () => new Animated.Value(0)));
  useEffect(() => {
    if (reducedMotion) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.stagger(
          380,
          waves.map((wave) =>
            Animated.sequence([
              Animated.timing(wave, { toValue: 1, duration: 1800, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
              Animated.timing(wave, { toValue: 0, duration: 0, useNativeDriver: NATIVE }),
            ]),
          ),
        ),
        Animated.delay(1600),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [waves, reducedMotion]);
  if (reducedMotion) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {waves.map((wave, index) => (
        <Animated.View
          key={index}
          style={[
            styles.pulse,
            {
              left: x - size / 2,
              top: y - size / 2,
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: withAlpha(palette.secondary, 0.7),
              opacity: wave.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.8, 0] }),
              transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [0.7, 2.1] }) }],
            },
          ]}
        />
      ))}
    </View>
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
      soundGain={0.35}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  switch: { position: 'absolute', right: space.lg, zIndex: 2 },
  topBar: { position: 'absolute', left: space.md, right: space.md, height: 36, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  backSlot: { width: 36, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 4, borderRadius: 2 },
  fill: { justifyContent: 'center' },
  fillHead: { position: 'absolute', right: -1 },
  emblem: { position: 'absolute', left: 0, top: 0, width: EMBLEM_SIZE, height: EMBLEM_SIZE },
  below: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center', gap: space.md },
  sub: {
    ...type.body,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  hint: { ...type.caption, textAlign: 'center' },
  tap: { position: 'absolute', left: 0, right: 0, textAlign: 'center', ...type.caption },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: 18,
    borderWidth: 1,
    marginTop: space.sm,
  },
  chipText: { fontFamily: font.bodyMedium, fontSize: 15 },
  dock: { paddingHorizontal: space.md, paddingTop: space.sm, gap: space.md },
  dockBottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  later: { ...type.label, textAlign: 'center', textDecorationLine: 'underline' },
  perchContent: { flexGrow: 1, paddingHorizontal: space.md, paddingBottom: space.lg, gap: space.lg },
  show: { gap: space.md },
  board: { gap: space.xs },
  centered: { textAlign: 'center' },
  bubbleRow: { minHeight: PERCH, paddingLeft: PERCH + space.sm, justifyContent: 'center', marginBottom: space.sm },
  bodyTop: { gap: space.lg },
  over: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  low: { paddingHorizontal: space.md, gap: space.md },
  bodyCenter: { flex: 1, justifyContent: 'center', gap: space.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm },
  tileSlot: { width: '48.5%' },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 56,
    paddingHorizontal: space.sm,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tileIcon: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { flex: 1, fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  faded: { opacity: 0.38 },
  poster: { height: 170, borderRadius: 18, borderWidth: 1, overflow: 'hidden', justifyContent: 'flex-end' },
  posterText: { padding: space.md, gap: space.xs, alignItems: 'flex-start' },
  posterBadge: { fontFamily: font.button, fontSize: 11, letterSpacing: 2, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  posterTitle: { fontFamily: font.title, fontSize: 30, lineHeight: 34 },
  habits: { borderRadius: 16, borderWidth: 1, paddingVertical: space.sm, paddingHorizontal: space.md, gap: space.sm },
  habit: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  habitIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  habitText: { ...type.body, fontSize: 15, flex: 1 },
  closedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pressed: { opacity: 0.85 },
  noteRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  note: { ...type.body },
  count: { fontFamily: font.bodyMedium, fontSize: 15 },
  forgeTitle: { fontFamily: font.title, fontSize: 28, lineHeight: 34, textAlign: 'center' },
  forgeTrack: { alignSelf: 'stretch', height: 6, borderRadius: 3, marginVertical: space.xs },
  checklist: { alignSelf: 'stretch', gap: space.sm, marginTop: space.sm },
  checkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  checkText: { ...type.body, fontSize: 16, textAlign: 'center', flexShrink: 1 },
  dots: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pulse: { position: 'absolute', borderWidth: 1.5 },
});
