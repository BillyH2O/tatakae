import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PRODUCT } from '../config/product';
import {
  DEFAULT_PACE_MIN,
  DEFAULT_REST_DAYS,
  dailyGoalsFromPace,
  toggleFight,
  weeklyMinutesFromPace,
  type FightId,
  type FoeId,
  type MomentId,
} from '../domain/onboardingPlan';
import type { PremiumPlanId } from '../domain/premium';
import type { IsoWeekday } from '../domain/types';
import { useDb } from '../hooks/useDb';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { en, formatDurationCompact } from '../i18n/en';
import { systemClock } from '../services/clock';
import { playCheckHaptic, playPressHaptic, playSealHaptic } from '../services/feedback';
import { newId } from '../services/ids';
import { holdOnboardingRun, releaseOnboardingRun } from '../services/onboardingRun';
import { startSystemBoot } from '../ui/boot/systemBoot';
import { completeOnboarding } from '../services/profileService';
import { isStoreOpen, purchasePlan, restorePurchases, type PurchaseResult } from '../services/purchaseService';
import { getBlockerProvider, requestBlockerPermission } from '../services/blockerService';
import { joinCampaign, loadCampaignBoard, refreshCampaigns } from '../services/campaignService';
import { isWinterArc, WINTER_ARC_QUESTS } from '../ui/campaigns/winterArcQuests';
import { playOnboardingSound, stopOnboardingSound } from '../ui/audio/playOnboardingSound';
import { playUiEffect } from '../ui/audio/playUiEffect';
import { HolographicGameButton } from '../ui/components/HolographicGameButton';
import { Panel } from '../ui/components/Panel';
import { LauncherTitle } from '../ui/onboarding/LauncherTitle';
import { LegendPassOffer } from '../ui/onboarding/LegendPassOffer';
import { OnboardingChat, type ChatExchange } from '../ui/onboarding/OnboardingChat';
import OnboardingV2Screen from '../ui/onboarding/OnboardingV2';
import OnboardingV3Screen from '../ui/onboarding/OnboardingV3';
import OnboardingV4Screen from '../ui/onboarding/OnboardingV4';
import OnboardingV5Screen from '../ui/onboarding/OnboardingV5';
import OnboardingV6Screen from '../ui/onboarding/OnboardingV6';
import OnboardingV7Screen, { OnboardingV8Screen, OnboardingV9Screen, OnboardingV10Screen } from '../ui/onboarding/OnboardingV7';
import { onboardingRunAccess, useOnboardingVersion } from '../ui/onboarding/onboardingVersion';
import { OnboardingMusic } from '../ui/onboarding/OnboardingMusic';
import { OnboardingVersionOptions, OnboardingVersionSwitch } from '../ui/onboarding/OnboardingVersionMenu';
import { FeatureBackdrop, FeatureHeadline, FeatureHeadlineShade } from '../ui/onboarding/features/FeatureLayout';
import { FocusDemo } from '../ui/onboarding/features/FocusDemo';
import { HookDemo } from '../ui/onboarding/features/HookDemo';
import { QuestDemo } from '../ui/onboarding/features/QuestDemo';
import { RadarDemo } from '../ui/onboarding/features/RadarDemo';
import { SkillTreeDemo } from '../ui/onboarding/features/SkillTreeDemo';
import { UniverseDemo } from '../ui/onboarding/features/UniverseDemo';
import {
  BattleStep,
  FIGHT_NAMES,
  FoeStep,
  ForgingStep,
  MomentStep,
  NameStep,
  ONBOARDING_REALMS,
  AccessStep,
  OracleStep,
  PaceStep,
  WinterArcStep,
  ScreenStep,
  VowStep,
  WhyStep,
} from '../ui/onboarding/OnboardingSteps';
import { artForStage, type StageArt } from '../ui/onboarding/onboardingArt';
import { QUESTION_LAYOUTS, StepTitleHiddenContext, useQuestionLayout, type QuestionLayout } from '../ui/onboarding/questionLayout';
import { AfterStep, BeforeStep } from '../ui/onboarding/ProjectionSteps';
import { StageHud } from '../ui/onboarding/StageHud';
import { ChronoBackdrop } from '../ui/focus/running/ChronoBackdrop';
import { SkillTreeSky } from '../ui/why/SkillTreeSky';
import { withAlpha } from '../ui/theme/color';
import { DEFAULT_THEME_ID, type ThemeId } from '../ui/theme/palettes';
import { ThemePreview, useTheme } from '../ui/theme/ThemeProvider';
import { font } from '../ui/theme/fonts';
import { homeStage, panelAlpha, space, type } from '../ui/theme/tokens';
import { primeTutorialStatus } from '../ui/tour/useTutorial';

/**
 * Title screen, six feature screens (the Training cards, Winter Arc, the Focus dial with the apps
 * it locks, radar, skill tree and the realms restyling the app, playing by themselves), then one decision per stage (Life Reset's run, told as a game): a few
 * honest questions (who you are, your fights...), a forged plan, an oath, then the first quest. The
 * profile is saved on `forging` (again if the player goes back and forges anew); nothing before it is kept if the app closes.
 */
const STAGES = [
  'introHook',
  'introQuest',
  'introFocus',
  'introRadar',
  'introSkill',
  'introUniverse',
  'oracle',
  'name',
  'battle',
  'foe',
  'screen',
  'pace',
  'moment',
  'why',
  'forging',
  'before',
  'after',
  'access',
  'winterArc',
  'vow',
  'pass',
] as const;
type Stage = (typeof STAGES)[number];
type Step = 'title' | Stage;

type FeatureId = keyof typeof en.onboarding.features;

/** The feature screens, by stage. */
const INTRO_FEATURES: Partial<Record<Step, FeatureId>> = {
  introHook: 'hook',
  introQuest: 'quest',
  introFocus: 'focus',
  introRadar: 'radar',
  introSkill: 'skill',
  introUniverse: 'universe',
};

/** Each line of the forging checklist; the save runs underneath. */
/** The Continue button's click, softened for the run. */
const CONTINUE_SOUND_GAIN = 0.35;
const FORGE_TICK_MS = 650;
const FORGE_TICK_REDUCED_MS = 120;
const SEALED_PAUSE_MS = 700;
/**
 * Single-answer questions: no confirm button (they move on by themselves), but the dock's room is
 * kept so their two rows of answer tiles sit exactly where the fight tiles do.
 */
const SINGLE_PICK_STAGES: ReadonlySet<Step> = new Set<Step>(['foe', 'moment']);

/** Single-answer questions move on by themselves, after a beat that lets the pick light up. */
const PICK_PAUSE_MS = 280;

/**
 * The questions, laid out as the admin picks (`questionLayout.ts`): the art on top, or a chat with
 * the guide. Each one's guide lines, the first being the question itself.
 */
const QUESTIONS = ['oracle', 'name', 'battle', 'foe', 'screen', 'pace', 'moment', 'why'] as const;
type QuestionStage = (typeof QUESTIONS)[number];
const isQuestion = (step: Step): step is QuestionStage => (QUESTIONS as readonly Step[]).includes(step);
const CHAT_LINES: Record<QuestionStage, readonly string[]> = {
  oracle: [en.onboarding.oracle.title, ...en.onboarding.oracle.lines],
  name: [en.onboarding.hero.title],
  battle: [en.onboarding.battle.title],
  foe: [en.onboarding.foe.title],
  screen: [en.onboarding.screen.title],
  pace: [en.onboarding.pace.title],
  moment: [en.onboarding.moment.title],
  why: [en.onboarding.why.title],
};
/** Past answers the chat keeps above the new question. */
const CHAT_HISTORY = 2;
/** Height of the art band over a question before its answers are measured, as a share of the screen. */
const QUESTION_BANNER = 0.42;
/**
 * Once measured, the band fills the room the answers leave, between these shares of the screen: a
 * short question gets a tall scene instead of a void, a long one a thin band instead of a scroll.
 */
const QUESTION_BANNER_MIN = 0.2;
const QUESTION_BANNER_MAX = 0.78;
/** Space above a feature screen's headline, inside the scroll view (`contentFeature`). */
const FEATURE_CONTENT_TOP = space.xs;
/** Space above the immersion question, inside the scroll view. */
const IMMERSION_CONTENT_TOP = space.lg;
/** How far above the immersion answers the art starts to fade into the night. */
const IMMERSION_FADE = 90;
/** Length of the image layout's fade from the art into the night, in px. */
const BANNER_FADE = 220;
/** How far the question's title rides up on the band's fade. */
const BANNER_OVERLAP = 64;

/** Each question style's glyph in the admin menu. */
const LAYOUT_ICON: Record<QuestionLayout, keyof typeof MaterialCommunityIcons.glyphMap> = {
  banner: 'image-outline',
  chat: 'forum-outline',
  immersion: 'image-filter-hdr',
};

/** Feature screens painted in their own realm, whatever the player picks (Winter Arc is Frost). */
const STAGE_REALMS: Partial<Record<Step, ThemeId>> = { introQuest: 'frost', winterArc: 'frost' };

/**
 * Plays the run the admin picked (`onboardingVersion.ts`): the classic run below, or the short v2
 * run. Switching swaps the whole run, which starts again on its title screen.
 */
export default function OnboardingRoute() {
  const [picked] = useOnboardingVersion();
  // `?v=2` (or `?v=classic`) forces a run from the URL, e.g. `/onboarding?preview=1&v=2`.
  // Admins and dev builds only: anyone else gets the shipped run (`onboardingRunAccess`).
  const params = useLocalSearchParams<{ v?: string; preview?: string }>();
  const admin = useIsAdmin();
  const access = onboardingRunAccess({
    versionParam: params.v,
    preview: params.preview === '1',
    picked,
    devTools: __DEV__ ? true : admin,
  });
  if (access.kind === 'wait') return null;
  if (access.kind === 'strip') return <Redirect href="/onboarding" />;
  const version = access.version;
  if (version === 'v10') return <OnboardingV10Screen />;
  if (version === 'v9') return <OnboardingV9Screen />;
  if (version === 'v8') return <OnboardingV8Screen />;
  if (version === 'v7') return <OnboardingV7Screen />;
  if (version === 'v6') return <OnboardingV6Screen />;
  if (version === 'v5') return <OnboardingV5Screen />;
  if (version === 'v4') return <OnboardingV4Screen />;
  if (version === 'v3') return <OnboardingV3Screen />;
  return version === 'v2' ? <OnboardingV2Screen /> : <OnboardingScreen />;
}

/** Paints the run with the player's current realm (kept on save); the universe and Winter Arc screens wear their own. */
function OnboardingScreen() {
  const { themeId, setThemeId } = useTheme();
  const [realm] = useState<ThemeId>(
    ONBOARDING_REALMS.includes(themeId) ? themeId : DEFAULT_THEME_ID,
  );
  const [step, setStep] = useState<Step>('title');
  /** The realm the universe screen is showing: the whole page wears it while it plays. */
  const [universeRealm, setUniverseRealm] = useState<ThemeId | null>(null);
  const pageRealm = step === 'introUniverse' && universeRealm ? universeRealm : (STAGE_REALMS[step] ?? realm);

  return (
    <ThemePreview themeId={pageRealm}>
      <OnboardingMusic />
      <OnboardingRun
        step={step}
        onStep={setStep}
        onUniverseRealm={setUniverseRealm}
        realm={realm}
        onCommitRealm={() => setThemeId(realm)}
      />
    </ThemePreview>
  );
}

function OnboardingRun({
  step,
  onStep: setStep,
  onUniverseRealm,
  realm,
  onCommitRealm,
}: {
  /** Held by the screen, so a stage can pick its own realm (`STAGE_REALMS`). */
  step: Step;
  onStep: Dispatch<SetStateAction<Step>>;
  onUniverseRealm: (realm: ThemeId) => void;
  realm: ThemeId;
  onCommitRealm: () => void;
}) {
  const db = useDb();
  const router = useRouter();
  const { colors, palette, themeId: pageRealm } = useTheme();
  /** Opened from the playground: the same screens, but nothing is saved or started. */
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1';
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [name, setName] = useState('');
  const [fights, setFights] = useState<readonly FightId[]>([]);
  const [foe, setFoe] = useState<FoeId | null>(null);
  const [screenMin, setScreenMin] = useState<number>(PRODUCT.onboarding.screenTime.defaultMin);
  const [moment, setMoment] = useState<MomentId | null>(null);
  const [why, setWhy] = useState('');
  const [chosenPace, setChosenPace] = useState<number | null>(null);
  /** No day picker any more: the plan keeps the default rest day (changed later in Settings > Goals). */
  const restDays: readonly IsoWeekday[] = DEFAULT_REST_DAYS;
  const [forgeDone, setForgeDone] = useState(0);
  const [sealed, setSealed] = useState(false);
  /** Screen Time / usage access, read when the access page opens. */
  const [access, setAccess] = useState<'ask' | 'granted' | 'unavailable'>('ask');
  /** No live Winter Arc to join (offline, or none programmed): said once, then the run goes on. */
  const [winterArcNotLive, setWinterArcNotLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [storeClosed, setStoreClosed] = useState(false);
  const [fade] = useState(() => new Animated.Value(1));
  /** Where the Focus demo's dial sits, so the backdrop's rings centre on it. */
  const [dialCenterY, setDialCenterY] = useState<number | undefined>(undefined);
  const scrollRef = useRef<ScrollViewInstance>(null);
  /** The scroll view's height and the current question's own height, to size the art band to fit. */
  const [scrollHeight, setScrollHeight] = useState(0);
  /** Not tied to a step: two stages of the same height fire no new layout, and the last one still holds. */
  const [stageHeight, setStageHeight] = useState(0);
  /** Bottom of a feature screen's headline, in the scroll view: its shade is drawn down to there. */
  const [headlineBottom, setHeadlineBottom] = useState(0);
  const [layout, setLayout] = useQuestionLayout();
  /** The admin (or a dev build, or the playground) can switch the questions' layout on any of them. */
  const canSwitchLayout = useIsAdmin() === true || preview || __DEV__;
  const questionLayout: QuestionLayout | null = isQuestion(step) ? layout : null;
  const chatQuestion = questionLayout === 'chat';
  const immersion = questionLayout === 'immersion';
  /** The admin's question-style menu, opened from the palette in the HUD. */
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  /** Bottom of the immersion title, in the scroll view: the art's veil stops just under it. */
  const [immersionTitleBottom, setImmersionTitleBottom] = useState(0);
  /** Top of the immersion answers, in the scroll view: the art reaches down to them. */
  const [immersionBodyTop, setImmersionBodyTop] = useState(0);
  /** The chat stage whose question is fully typed: its answers show only then. */
  const [typedStage, setTypedStage] = useState<Step | null>(null);
  const chatReady = typedStage === step;
  const [reveal] = useState(() => new Animated.Value(1));
  /** A move to the next stage waiting a beat (the oath just sealed). */
  const [advance, setAdvance] = useState<{ from: Stage; delay: number } | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (reducedMotion) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 280, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [step, fade, reducedMotion]);


  useEffect(() => {
    if (!chatQuestion) return;
    if (!chatReady) {
      reveal.setValue(0);
      return;
    }
    Animated.timing(reveal, { toValue: 1, duration: reducedMotion ? 0 : 320, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [chatQuestion, chatReady, reveal, reducedMotion]);

  // Each stage opens with its own sound: a page turn forward, a swipe back, a flourish on the big beats.
  const previousStep = useRef<Step>(step);
  useEffect(() => {
    const from = previousStep.current;
    previousStep.current = step;
    if (from === step || step === 'title') return;
    const forward = STAGES.indexOf(step as Stage) > STAGES.indexOf(from as Stage);
    if (!forward) playOnboardingSound('paper');
    else if (step === 'after') {
      playOnboardingSound('treasure');
      playSealHaptic();
    } else if (step === 'vow' || step === 'pass') {
      playOnboardingSound('elegant');
      playPressHaptic();
    } else if (step === 'oracle' || step === 'introUniverse') playOnboardingSound('mystical');
    else if (step === 'forging') playOnboardingSound('progress');
    else playOnboardingSound('nextPage');
  }, [step]);

  // The guide types its question: the keys sound until the line is out.
  useEffect(() => {
    if (!chatQuestion) return;
    if (chatReady) stopOnboardingSound('typing');
    else playOnboardingSound('typing');
    return () => stopOnboardingSound('typing');
  }, [chatQuestion, chatReady, step]);

  const trimmedName = name.trim();
  const nameOk = trimmedName.length >= 1 && trimmedName.length <= PRODUCT.profile.maxNameLength;
  const span = PRODUCT.onboarding.defaultFocusSpanMin;
  const paceMin = chosenPace ?? DEFAULT_PACE_MIN;
  const stageIndex = STAGES.indexOf(step as Stage);
  const forgingIndex = STAGES.indexOf('forging');
  /** Every stage but the forge can go back; past it, the answers are saved again on the next forge. */
  const canGoBack = step !== 'title' && step !== 'forging';

  const goTo = (next: Step) => {
    setAdvance(null);
    setError(null);
    setStep(next);
  };

  const nextStage = (from: Stage): Step => STAGES[STAGES.indexOf(from) + 1] ?? 'pass';

  // Dropped as soon as the player leaves the stage it was planned on.
  useEffect(() => {
    if (!advance || advance.from !== step) return;
    const id = setTimeout(() => {
      setAdvance(null);
      setError(null);
      setStep(nextStage(advance.from));
    }, advance.delay);
    return () => clearTimeout(id);
  }, [advance, step, setStep]);

  /** Previous stage; the forging screen is never revisited. */
  const previous = (): Step => {
    if (stageIndex <= 0) return 'title';
    const prev = STAGES[stageIndex - 1] ?? 'title';
    return prev === 'forging' ? (STAGES[forgingIndex - 1] ?? 'title') : prev;
  };

  const back = () => goTo(previous());

  useEffect(() => {
    if (Platform.OS !== 'android' || step === 'title') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack) goTo(previous());
      return true;
    });
    return () => subscription.remove();
  });

  const exitPreview = () => router.replace('/playground');

  const savePlan = async (): Promise<boolean> => {
    if (preview) return true;
    holdOnboardingRun();
    try {
      await completeOnboarding(
        db,
        systemClock,
        {
          displayName: trimmedName,
          avatarUri: null,
          dailyGoals: dailyGoalsFromPace(paceMin, restDays),
          weeklyGoalMin: weeklyMinutesFromPace(paceMin, restDays),
          focusMin: span,
          whySlogan: why,
          startTutorial: true,
        },
        newId,
      );
      onCommitRealm();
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
    setError(null);
    setForgeDone(0);
    const total = en.onboarding.forging.steps.length;
    const tick = reducedMotion ? FORGE_TICK_REDUCED_MS : FORGE_TICK_MS;
    const ticks = new Promise<void>((resolve) => {
      let done = 0;
      const id = setInterval(() => {
        done += 1;
        setForgeDone(done);
        // Each line of the checklist ticks with a light tap, under the progress sound.
        if (done < total) playCheckHaptic();
        if (done >= total) {
          clearInterval(id);
          resolve();
        }
      }, tick);
    });
    void Promise.all([savePlan(), ticks]).then(([ok]) => {
      if (!ok) return;
      playOnboardingSound('treasure');
      setTimeout(() => setStep((current) => (current === 'forging' ? 'before' : current)), tick);
    });
  };

  const forgeStarted = useRef(false);
  useEffect(() => {
    if (step !== 'forging') {
      forgeStarted.current = false;
      return;
    }
    if (forgeStarted.current) return;
    forgeStarted.current = true;
    forge();
  });

  /** Records a single answer and moves on: one tap per question, no confirm button. */
  const pickAndGo = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    playPressHaptic();
    if (step === 'title') return;
    setAdvance({ from: step, delay: reducedMotion ? 0 : PICK_PAUSE_MS });
  };

  const seal = () => {
    if (sealed) return;
    setSealed(true);
    playOnboardingSound('treasure');
    playSealHaptic();
    setAdvance({ from: 'vow', delay: reducedMotion ? 0 : SEALED_PAUSE_MS });
  };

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

  /** The permission that measures the phone: Screen Time on iOS, usage access on Android. */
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

  /** Opens the system prompt (iOS) or screen (Android), then moves on whatever the answer. */
  const askAccess = async () => {
    const found = preview ? null : await accessPermission().catch(() => null);
    if (found?.missing) {
      setLoading(true);
      await requestBlockerPermission(db, systemClock, found.permission);
      setLoading(false);
    }
    goTo(nextStage('access'));
  };

  /** Joins the live Winter Arc; when there is none, says so once and lets the player go on. */
  const joinWinterArc = async () => {
    if (preview || winterArcNotLive) {
      goTo(nextStage('winterArc'));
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
      playUiEffect('unlock');
      goTo(nextStage('winterArc'));
    } else {
      playUiEffect('popup');
      setWinterArcNotLive(true);
    }
  };

  const handleStore = async (run: () => Promise<PurchaseResult>) => {
    setLoading(true);
    const result = await run();
    setLoading(false);
    if (result.status === 'unavailable') {
      playUiEffect('popup');
      setStoreClosed(true);
    } else if (result.status === 'purchased') {
      playUiEffect('unlock');
      leaveToHome();
    }
  };

  if (step === 'title') {
    return (
      <View style={styles.flex}>
        <LauncherTitle
          onStart={() => goTo('introHook')}
          onSignIn={preview ? undefined : () => router.push('/auth/sign-in')}
          onExit={preview ? exitPreview : undefined}
        />
        {/* The admin picks which run plays (classic or v2), from the very first screen. */}
        {canSwitchLayout ? (
          <View style={[styles.titleSwitch, { top: insets.top + space.sm }]}>
            <OnboardingVersionSwitch />
          </View>
        ) : null}
      </View>
    );
  }

  const next = { label: en.onboarding.launcher.next, disabled: false, onPress: () => goTo(nextStage(step)) };
  /** Multi-answer and tuned questions: picking only selects; the player confirms to move on. */
  const confirm = (answered: boolean) => ({ ...next, label: en.onboarding.launcher.confirm, disabled: !answered });

  const primary = (() => {
    switch (step) {
      case 'name':
        return { ...next, disabled: !nameOk };
      case 'oracle':
        return { ...next, label: en.onboarding.oracle.cta };
      case 'battle':
        return confirm(fights.length > 0);
      // Single answers advance on tap (`pickAndGo`).
      case 'foe':
      case 'moment':
        return null;
      case 'screen':
      case 'pace':
        return confirm(true);
      case 'before':
        return { ...next, label: en.onboarding.projection.before.cta };
      case 'why':
        return why.trim() ? next : { ...next, label: en.onboarding.why.skip };
      case 'access':
        return access === 'ask'
          ? { label: en.onboarding.access.allow, disabled: false, onPress: () => void askAccess() }
          : { ...next, label: en.onboarding.access.continue };
      case 'winterArc':
        return winterArcNotLive
          ? { ...next, label: en.onboarding.access.continue }
          : { label: en.onboarding.winterArc.join, disabled: false, onPress: () => void joinWinterArc() };
      case 'forging':
        return error ? { label: en.onboarding.forging.retry, disabled: false, onPress: forge } : null;
      case 'vow':
        // Back on a sealed oath: it stays sealed and simply moves on.
        return sealed ? next : null;
      case 'pass':
        // With the store open, the offer carries its own purchase buttons.
        return isStoreOpen() ? null : { label: en.onboarding.pass.closedCta, disabled: false, onPress: leaveToHome };
      default:
        return next;
    }
  })();

  const stageArt = artForStage(step, realm, colors, pageRealm);
  /**
   * A question's art: kept whole on top (banner), on the top half under the Winter Arc's deep veil
   * with the question over it (immersion), or the guide's portrait in the chat over the plain night.
   */
  const art: StageArt =
    questionLayout && stageArt.kind === 'scene'
      ? questionLayout === 'banner'
        ? { kind: 'banner', source: stageArt.source, position: 'top' }
        : questionLayout === 'immersion'
          ? { kind: 'banner', source: stageArt.source, position: 'top' }
          : { kind: 'feature' }
      : stageArt;

  /** Each earlier question's answer, as the chat shows it. */
  const answerFor = (stage: QuestionStage): string | null => {
    switch (stage) {
      case 'oracle':
        return en.onboarding.oracle.cta;
      case 'name':
        return trimmedName || null;
      case 'battle':
        return fights.length > 0 ? fights.map((id) => FIGHT_NAMES[id]).join(', ') : null;
      case 'foe':
        return foe ? en.onboarding.foe.options[foe] : null;
      case 'screen':
        return formatDurationCompact(screenMin * 60);
      case 'pace':
        return formatDurationCompact(paceMin * 60);
      case 'moment':
        return moment ? en.onboarding.moment.options[moment] : null;
      case 'why':
        return why.trim() || en.onboarding.why.skip;
    }
  };
  const chatHistory: ChatExchange[] = isQuestion(step)
    ? QUESTIONS.slice(0, QUESTIONS.indexOf(step))
        .flatMap((stage) => {
          const answer = answerFor(stage);
          return answer ? [{ question: CHAT_LINES[stage][0] ?? '', answer }] : [];
        })
        .slice(-CHAT_HISTORY)
    : [];

  const layoutSwitch =
    canSwitchLayout && questionLayout ? (
      <Pressable
        onPress={() => {
          playUiEffect('popup');
          setStyleMenuOpen(true);
        }}
        hitSlop={8}
        style={[styles.layoutSwitch, { borderColor: withAlpha(palette.secondary, 0.6), backgroundColor: withAlpha(colors.night, 0.75) }]}
        accessibilityRole="button"
        accessibilityLabel={en.onboarding.layoutSwitch.a11y}
      >
        <MaterialCommunityIcons name="palette-outline" size={18} color={palette.secondary} />
      </Pressable>
    ) : undefined;
  const pickLayout = (next: QuestionLayout) => {
    playUiEffect('filterSmall');
    setStyleMenuOpen(false);
    if (next === layout) return;
    setTypedStage(null);
    setLayout(next);
  };
  const forging = step === 'forging';
  const singlePick = SINGLE_PICK_STAGES.has(step);
  const hudHeight = insets.top + 44 + space.sm * 2;
  /** Room kept at the bottom of the scroll view when no dock holds the bottom inset. */
  const bottomSpacer = primary || (singlePick && !questionLayout) ? 0 : insets.bottom + space.lg;
  /** Under the art band, the question starts on its fade (the HUD sits above the scroll view). */
  const padForBanner = (share: number) => Math.max(0, Math.round(screen.height * share) - hudHeight - BANNER_OVERLAP);
  /** Pages whose art band is sized to what they hold: the questions on top art, the class and the plan. */
  const fitBanner = questionLayout === 'banner' || step === 'access' || step === 'winterArc';
  const measuredStage = stageHeight > 0 && scrollHeight > 0 ? stageHeight : null;
  // The answers end just over the button; the art takes whatever is left above them.
  const bannerPad =
    fitBanner && measuredStage !== null
      ? Math.min(
          padForBanner(QUESTION_BANNER_MAX),
          Math.max(padForBanner(QUESTION_BANNER_MIN), scrollHeight - measuredStage - space.lg - bottomSpacer),
        )
      : // Immersion keeps the Winter Arc screen's band: half the page, the same deep veil.
        padForBanner(questionLayout === 'banner' ? QUESTION_BANNER : 0.5);
  /** Image layout: the art clears under the HUD, then fades over `BANNER_FADE` px with an ease-in curve. */
  const bannerFadeStart = Math.max(0.3, 1 - BANNER_FADE / Math.max(1, bannerPad + hudHeight + BANNER_OVERLAP));
  const bannerFadeStops = [0, 0.18, bannerFadeStart, ...[0.25, 0.5, 0.75, 0.9].map((t) => bannerFadeStart + (1 - bannerFadeStart) * t), 1] as const;
  /** On screen, where the immersion answers start: the art comes down to them, as in the image layout. */
  const immersionBodyY = immersionBodyTop > 0 ? hudHeight + IMMERSION_CONTENT_TOP + immersionBodyTop : null;
  const bannerHeight =
    immersion && immersionBodyY !== null ? immersionBodyY + BANNER_OVERLAP : bannerPad + hudHeight + BANNER_OVERLAP;
  /** Immersion veil: dark behind the question only, the art clear down to the answers, then the realm's night. */
  const immersionTitleEnd =
    immersionTitleBottom > 0 ? (hudHeight + IMMERSION_CONTENT_TOP + immersionTitleBottom) / bannerHeight : 0.3;
  const immersionFadeStart = Math.max(
    immersionTitleEnd + 0.1,
    immersionBodyY !== null ? (immersionBodyY - IMMERSION_FADE) / bannerHeight : 0.72,
  );
  const immersionVeilStops = [
    0,
    immersionTitleEnd * 0.6,
    Math.min(immersionFadeStart, immersionTitleEnd + 0.06),
    Math.min(0.99, immersionFadeStart),
    1,
  ] as const;
  /** Scene fade: a light veil under the HUD, the subject clear, then the realm's night for the text. */
  const sceneVeil = [withAlpha(colors.abyss, 0.5), withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0.05), withAlpha(colors.abyss, 0.92), colors.abyss] as const;
  const sceneStops = [0, 0.14, 0.42, 0.62, 0.8] as const;
  const feature = INTRO_FEATURES[step] ?? null;

  /** The stage's own blocks; in the chat they show once the question is typed. */
  const stepBody = (
    <>
      {step === 'name' ? (
        <NameStep
          name={name}
          onChangeName={setName}
          onSubmit={() => {
            if (nameOk) goTo(nextStage('name'));
          }}
        />
      ) : null}
      {step === 'oracle' && !chatQuestion ? <OracleStep /> : null}
      {step === 'battle' ? <BattleStep fights={fights} onToggle={(id) => setFights((list) => toggleFight(list, id))} /> : null}
      {step === 'foe' ? <FoeStep foe={foe} onSelect={pickAndGo(setFoe)} /> : null}
      {step === 'screen' ? <ScreenStep screenMin={screenMin} onChange={setScreenMin} /> : null}
      {step === 'moment' ? <MomentStep moment={moment} onSelect={pickAndGo(setMoment)} /> : null}
      {step === 'why' ? <WhyStep why={why} onChangeWhy={setWhy} /> : null}
      {step === 'pace' ? (
        <PaceStep
          paceMin={paceMin}
          onChangePace={setChosenPace}
        />
      ) : null}
      {forging ? (
        <ForgingStep
          done={forgeDone}
          error={error}
          stepMs={reducedMotion ? FORGE_TICK_REDUCED_MS : FORGE_TICK_MS}
          reducedMotion={reducedMotion}
        />
      ) : null}
      {step === 'before' ? (
        <BeforeStep screenMin={screenMin} paceMin={paceMin} restDays={restDays} fights={fights} foe={foe} reducedMotion={reducedMotion} />
      ) : null}
      {step === 'after' ? (
        <AfterStep
          screenMin={screenMin}
          paceMin={paceMin}
          restDays={restDays}
          fights={fights}
          foe={foe}
          reducedMotion={reducedMotion}
        />
      ) : null}
      {step === 'access' ? <AccessStep status={access} /> : null}
      {step === 'winterArc' ? <WinterArcStep quests={WINTER_ARC_QUESTS} notLive={winterArcNotLive} /> : null}
      {step === 'vow' ? (
        <VowStep name={trimmedName} paceMin={paceMin} restDays={restDays} fights={fights} sealed={sealed} onSeal={seal} />
      ) : null}
      {step === 'pass' ? (
        <LegendPassOffer
          heroName={trimmedName}
          avatarUri={null}
          busy={loading}
          onPurchase={(planId: PremiumPlanId) => void handleStore(() => purchasePlan(planId))}
          onRestore={() => void handleStore(restorePurchases)}
          onSkip={() => {
            playUiEffect('button');
            leaveToHome();
          }}
        />
      ) : null}
    </>
  );

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.abyss }]} pointerEvents="none">
        {art.kind === 'chrono' ? <ChronoBackdrop centerY={dialCenterY} /> : null}
        {art.kind === 'feature' ? <FeatureBackdrop reducedMotion={reducedMotion} /> : null}
        {art.kind === 'wallpaper' ? (
          <>
            <Image source={art.source} style={StyleSheet.absoluteFill} contentFit="cover" transition={reducedMotion ? 0 : 450} />
            <LinearGradient
              colors={
                art.dim
                  ? // A page whose words sit in the middle of the art (the forge): kept dark enough to read.
                    [withAlpha(colors.abyss, 0.85), withAlpha(colors.abyss, 0.6), withAlpha(colors.abyss, 0.65), withAlpha(colors.abyss, 0.95)]
                  : [withAlpha(colors.abyss, 0.78), withAlpha(colors.abyss, 0.35), withAlpha(colors.abyss, 0.4), withAlpha(colors.abyss, 0.92)]
              }
              locations={[0, 0.3, 0.7, 1]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
        {art.kind === 'sky' ? (
          <SkillTreeSky width={screen.width} height={screen.height} bandHeight={screen.height} accent={art.accent} />
        ) : null}
        {art.kind === 'scene' ? (
          <>
            <Image
              source={art.source}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition={art.position}
              transition={reducedMotion ? 0 : 250}
            />
            <LinearGradient colors={sceneVeil} locations={sceneStops} style={StyleSheet.absoluteFill} />
          </>
        ) : null}
        {art.kind === 'banner' ? (
          <View style={[styles.banner, { height: bannerHeight }]}>
            <Image
              source={art.source}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition={art.position ?? 'center'}
              transition={reducedMotion ? 0 : 250}
            />
            <LinearGradient
              colors={
                immersion
                  ? // Immersion: dark only behind the question, the art clear under it, then the realm's night.
                    [withAlpha(colors.abyss, 0.72), withAlpha(colors.abyss, 0.45), withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0), colors.abyss]
                  : art.deep
                  ? // Bright art (snow) under the headline and the status: kept dark enough to read on.
                    [withAlpha(colors.abyss, 0.9), withAlpha(colors.abyss, 0.8), withAlpha(colors.abyss, 0.74), colors.abyss]
                  : // A long eased fade into the night (fixed in pixels, not in share of the band), so a
                    // short band ends as softly as a tall one.
                    [
                      withAlpha(colors.abyss, 0.45),
                      withAlpha(colors.abyss, 0),
                      withAlpha(colors.abyss, 0),
                      withAlpha(colors.abyss, 0.18),
                      withAlpha(colors.abyss, 0.45),
                      withAlpha(colors.abyss, 0.75),
                      withAlpha(colors.abyss, 0.93),
                      colors.abyss,
                    ]
              }
              locations={immersion ? immersionVeilStops : art.deep ? [0, 0.35, 0.7, 1] : bannerFadeStops}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}
        {art.kind === 'emblem' ? (
          <View style={[styles.emblemStage, { paddingTop: insets.top + space.xl * 2 }]}>
            <View style={styles.emblem}>
              <View
                style={[
                  styles.emblemGlow,
                  {
                    backgroundColor: withAlpha(palette.primary, 0.16),
                    boxShadow: `0 0 90px 40px ${withAlpha(palette.primary, 0.22)}`,
                  },
                ]}
              />
              <Image source={art.source} style={StyleSheet.absoluteFill} contentFit="contain" transition={reducedMotion ? 0 : 250} />
            </View>
          </View>
        ) : null}
        {/* Over the art and under the HUD, so the headline's shade starts at the top edge. */}
        {feature && headlineBottom > 0 ? <FeatureHeadlineShade bottom={hudHeight + FEATURE_CONTENT_TOP + headlineBottom} /> : null}
      </View>
      <View style={[styles.hud, { paddingTop: insets.top + space.sm }]}>
        {forging ? (
          <View style={styles.hudSpacer} />
        ) : (
          <StageHud stage={stageIndex + 1} total={STAGES.length} onBack={canGoBack ? back : undefined} trailing={layoutSwitch} />
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          forging && styles.contentCentered,
          feature && styles.contentFeature,
          // Questions read from the top, their answers right under them, never pushed to the bottom.
          (questionLayout || fitBanner) && styles.contentTop,
          fitBanner && { paddingTop: bannerPad },
          immersion && styles.contentImmersion,
        ]}
        onLayout={(event) => setScrollHeight(event.nativeEvent.layout.height)}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Animated.View
          style={[styles.stage, (feature || immersion) && styles.featureStage, { opacity: fade }]}
          onLayout={(event) => {
            setStageHeight(Math.round(event.nativeEvent.layout.height));
          }}
        >
          {feature ? (
            <>
              <View onLayout={(event) => setHeadlineBottom(Math.round(event.nativeEvent.layout.y + event.nativeEvent.layout.height))}>
                <FeatureHeadline title={en.onboarding.features[feature].title} line={en.onboarding.features[feature].line} />
              </View>
              {/* Inside the scroll view, not the art layer: the demos take taps. */}
              <View style={styles.demo}>
                {/* Straight on the page: each demo blends into its screen's own decor. */}
                {feature === 'hook' ? <HookDemo reducedMotion={reducedMotion} /> : null}
                {feature === 'quest' ? <QuestDemo reducedMotion={reducedMotion} /> : null}
                {feature === 'focus' ? <FocusDemo reducedMotion={reducedMotion} onDialCenter={setDialCenterY} /> : null}
                {feature === 'radar' ? <RadarDemo reducedMotion={reducedMotion} /> : null}
                {feature === 'skill' ? <SkillTreeDemo reducedMotion={reducedMotion} /> : null}
                {feature === 'universe' ? <UniverseDemo reducedMotion={reducedMotion} onRealm={onUniverseRealm} /> : null}
              </View>
            </>
          ) : null}
          {chatQuestion && isQuestion(step) ? (
            <OnboardingChat
              key={step}
              portrait={stageArt.kind === 'scene' ? stageArt.source : undefined}
              history={chatHistory}
              lines={CHAT_LINES[step]}
              reducedMotion={reducedMotion}
              onTyped={() => setTypedStage(step)}
            />
          ) : null}
          {immersion && isQuestion(step) ? (
            <>
              {/* Immersion: the question centred at the top, the art in the room left, the answers at the bottom. */}
              <Text
                style={[styles.immersionTitle, { color: colors.text, textShadowColor: withAlpha(colors.abyss, 0.9) }]}
                accessibilityRole="header"
                onLayout={(event) => setImmersionTitleBottom(Math.round(event.nativeEvent.layout.y + event.nativeEvent.layout.height))}
              >
                {CHAT_LINES[step][0]}
              </Text>
              <View style={styles.flex} />
            </>
          ) : null}
          <StepTitleHiddenContext.Provider value={chatQuestion || immersion}>
            {immersion ? (
              <View style={styles.stage} onLayout={(event) => setImmersionBodyTop(Math.round(event.nativeEvent.layout.y))}>
                {stepBody}
              </View>
            ) : chatQuestion ? (
              <Animated.View
                style={[
                  styles.stage,
                  { opacity: reveal, transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
                ]}
                pointerEvents={chatReady ? 'auto' : 'none'}
              >
                {stepBody}
              </Animated.View>
            ) : (
              stepBody
            )}
          </StepTitleHiddenContext.Provider>
        </Animated.View>
        {bottomSpacer > 0 ? <View style={{ height: bottomSpacer }} /> : null}
      </ScrollView>

      {singlePick && !questionLayout ? (
        <View style={[styles.dock, { paddingBottom: insets.bottom + space.lg }]} pointerEvents="none">
          <View style={{ height: homeStage.button.height }} />
        </View>
      ) : null}
      {primary ? (
        <View style={[styles.dock, { paddingBottom: insets.bottom + space.lg }]}>
          {error && !forging ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
          <HolographicGameButton
            label={primary.label}
            onPress={primary.onPress}
            disabled={primary.disabled || loading}
            loading={loading}
            fullWidth
            tone="active"
            scheme="deep"
            edgeLight
            soundGain={CONTINUE_SOUND_GAIN}
          />
          {(step === 'access' && access === 'ask') || (step === 'winterArc' && !winterArcNotLive) ? (
            <Pressable onPress={() => goTo(nextStage(step))} disabled={loading} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.later, { color: colors.textMuted }]}>{en.onboarding.access.later}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Modal visible={styleMenuOpen} transparent animationType="fade" onRequestClose={() => setStyleMenuOpen(false)}>
        <Pressable
          style={[styles.scrim, { backgroundColor: withAlpha(colors.abyss, 0.7) }]}
          onPress={() => setStyleMenuOpen(false)}
          accessibilityRole="button"
          accessibilityLabel={en.onboarding.layoutSwitch.close}
        >
          {/* Taps on the panel stay on it. */}
          <Pressable onPress={() => undefined}>
            <Panel alpha={panelAlpha.solid} style={styles.styleMenu}>
              <Text style={[styles.styleMenuTitle, { color: colors.text }]} accessibilityRole="header">
                {en.onboarding.layoutSwitch.title}
              </Text>
              {QUESTION_LAYOUTS.map((option) => {
                const current = option === layout;
                return (
                  <Pressable
                    key={option}
                    onPress={() => pickLayout(option)}
                    accessibilityRole="radio"
                    aria-checked={current}
                    style={({ pressed }) => [
                      styles.styleOption,
                      current
                        ? { backgroundColor: colors.selected, borderColor: colors.borderStrong }
                        : { backgroundColor: withAlpha(colors.night, 0.6), borderColor: withAlpha(colors.text, 0.12) },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <MaterialCommunityIcons name={LAYOUT_ICON[option]} size={22} color={current ? palette.secondary : colors.textMuted} />
                    <View style={styles.styleOptionText}>
                      <Text style={[styles.styleOptionLabel, { color: colors.text }]}>{en.onboarding.layoutSwitch[option]}</Text>
                      <Text style={[styles.styleOptionDetail, { color: colors.textMuted }]}>{en.onboarding.layoutSwitch.detail[option]}</Text>
                    </View>
                    {current ? <MaterialCommunityIcons name="check-circle" size={20} color={palette.secondary} /> : null}
                  </Pressable>
                );
              })}
              <View style={styles.menuDivider} />
              <OnboardingVersionOptions onPicked={() => setStyleMenuOpen(false)} />
            </Panel>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={storeClosed} transparent animationType="fade" onRequestClose={() => setStoreClosed(false)}>
        <View style={[styles.scrim, { backgroundColor: withAlpha(colors.abyss, 0.7) }]}>
          <Panel alpha={panelAlpha.solid} style={styles.dialog}>
            <Text style={[styles.dialogTitle, { color: colors.text }]} accessibilityRole="header">
              {en.onboarding.pass.unavailableTitle}
            </Text>
            <Text style={[styles.dialogBody, { color: colors.textMuted }]}>{en.onboarding.pass.unavailableBody}</Text>
            <HolographicGameButton
              label={en.onboarding.pass.unavailableOk}
              onPress={() => {
                setStoreClosed(false);
                leaveToHome();
              }}
              fullWidth
              tone="active"
              scheme="deep"
              edgeLight
            />
          </Panel>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hud: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  hudSpacer: { height: 44 },
  banner: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  emblemStage: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  emblem: { width: 240, height: 240, alignItems: 'center', justifyContent: 'center' },
  emblemGlow: { width: 170, height: 170, borderRadius: 85 },
  content: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: space.xl, paddingBottom: space.lg },
  contentCentered: { justifyContent: 'center' },
  contentTop: { justifyContent: 'flex-start', paddingTop: space.md },
  contentImmersion: { paddingTop: IMMERSION_CONTENT_TOP },
  immersionTitle: {
    fontFamily: font.title,
    fontSize: 34,
    lineHeight: 40,
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  styleMenu: { gap: space.xs },
  menuDivider: { height: space.md },
  titleSwitch: { position: 'absolute', right: space.lg },
  styleMenuTitle: { ...type.title, fontSize: 22, textAlign: 'center', marginBottom: space.sm },
  styleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.md,
    borderRadius: 16,
    borderWidth: 1,
  },
  styleOptionText: { flex: 1, gap: 2 },
  styleOptionLabel: { fontFamily: font.bodyMedium, fontSize: 17 },
  styleOptionDetail: { ...type.caption },
  layoutSwitch: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
  },
  stage: { gap: space.lg },
  featureStage: { flex: 1, gap: space.lg },
  /** Feature screens: headline at the top, the frame centred in the room left, a narrower gutter. */
  contentFeature: { justifyContent: 'flex-start', paddingHorizontal: space.md, paddingTop: FEATURE_CONTENT_TOP },
  /** Room between the headline and the dock; the demo sits in its middle. */
  demo: { flex: 1, justifyContent: 'center' },
  dock: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.md },
  later: { ...type.label, textAlign: 'center', textDecorationLine: 'underline' },
  error: { ...type.caption, textAlign: 'center' },
  scrim: { flex: 1, justifyContent: 'center', padding: space.xl },
  dialog: { gap: space.md },
  dialogTitle: { ...type.title, fontSize: 22, textAlign: 'center' },
  dialogBody: { ...type.body, textAlign: 'center' },
});
