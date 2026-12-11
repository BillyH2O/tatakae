import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  KeyboardAvoidingView,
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

import { PRODUCT } from '../../config/product';
import {
  DEFAULT_REST_DAYS,
  dailyGoalsFromPace,
  heroClassForFights,
  projectFightStats,
  screenYearsOfLife,
  starterQuestDrafts,
  toggleFight,
  weeklyMinutesFromPace,
  type FightId,
  type HeroClassId,
  type StarterQuestDraft,
} from '../../domain/onboardingPlan';
import { hoursReclaimedPerYear } from '../../domain/onboardingProjection';
import type { IsoWeekday } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en, formatDurationCompact } from '../../i18n/en';
import { getBlockerProvider, requestBlockerPermission } from '../../services/blockerService';
import { systemClock } from '../../services/clock';
import { playSealHaptic } from '../../services/feedback';
import { newId } from '../../services/ids';
import { holdOnboardingRun, releaseOnboardingRun } from '../../services/onboardingRun';
import { startSystemBoot } from '../boot/systemBoot';
import { forgeOnboardingV2 } from '../../services/onboardingV2Service';
import { playUiEffect } from '../audio/playUiEffect';
import { CharacterRadar } from '../components/CharacterRadar';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { wallpaperForTheme } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import { glowRoom, radius, space, type } from '../theme/tokens';
import { primeTutorialStatus } from '../tour/useTutorial';
import { ChronoBackdrop } from '../focus/running/ChronoBackdrop';
import { useDemoClock } from './features/demoMotion';
import { FeatureBackdrop, FeatureHeadline } from './features/FeatureLayout';
import { FocusDemo } from './features/FocusDemo';
import { useBlockingAvailable } from './features/LockedApps';
import { LauncherTitle } from './LauncherTitle';
import { artForStage } from './onboardingArt';
import { OnboardingChat, type ChatExchange } from './OnboardingChat';
import { CLASS_ICON, PLAN_ICON, SCREEN_ICON } from './onboardingIcons';
import { BattleStep, FIGHT_NAMES, ForgingStep, NameStep, VowStep } from './OnboardingSteps';
import { OnboardingVersionSwitch } from './OnboardingVersionMenu';
import { OptionList, OptionRow } from './OptionRow';
import { StepTitleHiddenContext } from './questionLayout';
import { StageHud } from './StageHud';

const t = en.onboardingV2;
const tc = en.onboarding;
const V2 = PRODUCT.onboarding.v2;

/**
 * The short run, one idea per page and a real fight at the end: the promise (the Focus dial), three
 * questions asked by the guide (name, fights, phone time), the cost of the phone on its own page,
 * the pace (small on purpose), the forge, the class reveal with where the oath takes the hero, the
 * oath, then the first fight. Screen Time is asked on the fight's page, where locking apps makes
 * sense; "same time tomorrow?" is offered once the fight is won (session summary).
 */
const STAGES = ['hook', 'name', 'battle', 'screen', 'shock', 'pace', 'forging', 'class', 'vow', 'firstFight'] as const;
type Stage = (typeof STAGES)[number];
type Step = 'title' | Stage;

const QUESTIONS = ['name', 'battle', 'screen', 'pace'] as const;
type QuestionStage = (typeof QUESTIONS)[number];
const isQuestion = (step: Step): step is QuestionStage => (QUESTIONS as readonly Step[]).includes(step);

/** Single answers move on by themselves after this beat. */
const SINGLE_PICK: ReadonlySet<Step> = new Set<Step>(['screen', 'pace']);
const PICK_PAUSE_MS = 280;
/** The answers come in right under the question, without waiting for the guide to finish typing. */
const ANSWERS_DELAY_MS = 150;
const FORGE_TICK_MS = 500;
const FORGE_TICK_REDUCED_MS = 120;
const SEALED_PAUSE_MS = 700;
const CHAT_HISTORY = 1;
const FORGING_INDEX = STAGES.indexOf('forging');
/** Class reveal: the crest lands, then the radar grows to the end of the projection. */
const REVEAL_GROW_MS = 1800;
const RADAR_MAX = 230;

const screenChoice = (minutes: number) => Math.max(0, (V2.screenChoicesMin as readonly number[]).indexOf(minutes));

export default function OnboardingV2Screen() {
  const db = useDb();
  const router = useRouter();
  const { colors, palette, themeId: realm } = useTheme();
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1';
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const canSwitch = useIsAdmin() === true || preview || __DEV__;
  const blockingAvailable = useBlockingAvailable();

  const [step, setStep] = useState<Step>('title');
  const [name, setName] = useState('');
  const [fights, setFights] = useState<readonly FightId[]>([]);
  const [screenMin, setScreenMin] = useState<number | null>(null);
  const [paceMin, setPaceMin] = useState<number | null>(null);
  const restDays: readonly IsoWeekday[] = DEFAULT_REST_DAYS;
  const [forgeDone, setForgeDone] = useState(0);
  const [questIds, setQuestIds] = useState<readonly string[]>([]);
  const [quests, setQuests] = useState<readonly StarterQuestDraft[]>([]);
  const [access, setAccess] = useState<'ask' | 'granted' | 'unavailable'>('unavailable');
  const [sealed, setSealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [advance, setAdvance] = useState<{ from: Stage; delay: number } | null>(null);
  const [fade] = useState(() => new Animated.Value(1));
  const [reveal] = useState(() => new Animated.Value(1));
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [dialCenterY, setDialCenterY] = useState<number | undefined>(undefined);

  const trimmedName = name.trim();
  const nameOk = trimmedName.length >= 1 && trimmedName.length <= PRODUCT.profile.maxNameLength;
  const pace = paceMin ?? V2.recommendedPaceMin;
  const screen = screenMin ?? PRODUCT.onboarding.screenTime.defaultMin;
  const stageIndex = STAGES.indexOf(step as Stage);
  const question = isQuestion(step);
  /** The class is a one-way door: once revealed, the forge is not replayed. */
  const canGoBack = step !== 'title' && step !== 'forging' && step !== 'class';

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (reducedMotion) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [step, fade, reducedMotion]);

  useEffect(() => {
    if (!question || reducedMotion) {
      reveal.setValue(1);
      return;
    }
    reveal.setValue(0);
    Animated.timing(reveal, {
      toValue: 1,
      duration: 260,
      delay: ANSWERS_DELAY_MS,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [step, question, reveal, reducedMotion]);

  const nextStage = (from: Stage): Step => STAGES[STAGES.indexOf(from) + 1] ?? 'firstFight';
  const goTo = (next: Step) => {
    setAdvance(null);
    setError(null);
    setStep(next);
  };
  const previous = (): Step => {
    if (stageIndex <= 0) return 'title';
    const prev = STAGES[stageIndex - 1] ?? 'title';
    return prev === 'forging' ? (STAGES[FORGING_INDEX - 1] ?? 'title') : prev;
  };

  useEffect(() => {
    if (!advance || advance.from !== step) return;
    const id = setTimeout(() => goTo(nextStage(advance.from)), advance.delay);
    return () => clearTimeout(id);
  });

  useEffect(() => {
    if (Platform.OS !== 'android' || step === 'title') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack) goTo(previous());
      return true;
    });
    return () => subscription.remove();
  });

  const pickAndGo =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      if (step === 'title') return;
      setAdvance({ from: step, delay: reducedMotion ? 0 : PICK_PAUSE_MS });
    };

  const exitPreview = () => router.replace('/playground' as Href);

  /** Saves the profile, the goals and the starter quests (again, replacing them, on a second forge). */
  const save = async (): Promise<boolean> => {
    const drafts = starterQuestDrafts(fights, restDays, (id) => tc.battle.options[id].quest);
    setQuests(drafts);
    if (preview) return true;
    holdOnboardingRun();
    try {
      const ids = await forgeOnboardingV2(
        db,
        systemClock,
        {
          displayName: trimmedName,
          avatarUri: null,
          dailyGoals: dailyGoalsFromPace(pace, restDays),
          weeklyGoalMin: weeklyMinutesFromPace(pace, restDays),
          focusMin: PRODUCT.onboarding.defaultFocusSpanMin,
          startTutorial: true,
        },
        drafts,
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

  const forge = () => {
    setError(null);
    setForgeDone(0);
    const total = tc.forging.steps.length;
    const tick = reducedMotion ? FORGE_TICK_REDUCED_MS : FORGE_TICK_MS;
    const ticks = new Promise<void>((resolve) => {
      let done = 0;
      const id = setInterval(() => {
        done += 1;
        setForgeDone(done);
        if (done >= total) {
          clearInterval(id);
          resolve();
        }
      }, tick);
    });
    void Promise.all([save(), ticks]).then(([ok]) => {
      if (!ok) return;
      playUiEffect('unlock');
      setTimeout(() => setStep((current) => (current === 'forging' ? 'class' : current)), tick);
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
    if (step !== 'firstFight') return;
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

  const seal = () => {
    if (sealed) return;
    setSealed(true);
    playUiEffect('unlock');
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

  /**
   * Asks for the lock first when it is missing (the primer on the page said so), then Home
   * underneath and the Focus screen on top: the fight starts from the first quest's domain.
   */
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
      router.push({
        pathname: '/focus',
        params: { minutes: String(V2.firstFightMin), ...(categoryId ? { categoryId } : {}) },
      } as Href);
    }, 0);
  };

  if (step === 'title') {
    return (
      <View style={styles.flex}>
        <LauncherTitle
          onStart={() => goTo('hook')}
          onSignIn={preview ? undefined : () => router.push('/auth/sign-in' as Href)}
          onExit={preview ? exitPreview : undefined}
        />
        {canSwitch ? (
          <View style={[styles.titleSwitch, { top: insets.top + space.sm }]}>
            <OnboardingVersionSwitch />
          </View>
        ) : null}
      </View>
    );
  }

  // ---- The guide's lines and the last answer read back ----
  const chatLines = (stage: QuestionStage): string[] => {
    switch (stage) {
      case 'name':
        return [...t.name.lines];
      case 'battle':
        return [t.battle.greet(trimmedName), t.battle.question];
      case 'screen':
        return [t.screen.question, t.screen.note];
      case 'pace':
        return [t.pace.reaction, t.pace.question];
    }
  };
  const questionOf: Record<QuestionStage, string> = {
    name: t.name.lines[1] ?? '',
    battle: t.battle.question,
    screen: t.screen.question,
    pace: t.pace.question,
  };
  const answerOf = (stage: QuestionStage): string | null => {
    switch (stage) {
      case 'name':
        return trimmedName || null;
      case 'battle':
        return fights.length > 0 ? fights.map((id) => FIGHT_NAMES[id]).join(', ') : null;
      case 'screen':
        return screenMin !== null ? (t.screen.choices[screenChoice(screenMin)] ?? null) : null;
      case 'pace':
        return paceMin !== null ? formatDurationCompact(paceMin * 60) : null;
    }
  };
  const history: ChatExchange[] = question
    ? QUESTIONS.slice(0, QUESTIONS.indexOf(step))
        .flatMap((stage) => {
          const answer = answerOf(stage);
          return answer ? [{ question: questionOf[stage], answer }] : [];
        })
        .slice(-CHAT_HISTORY)
    : [];

  // ---- The dock ----
  const next = { label: tc.launcher.next, disabled: false, onPress: () => goTo(nextStage(step)) };
  const primary = ((): { label: string; disabled: boolean; onPress: () => void } | null => {
    switch (step) {
      case 'name':
        return { ...next, disabled: !nameOk };
      case 'battle':
        return { ...next, label: tc.launcher.confirm, disabled: fights.length === 0 };
      case 'screen':
      case 'pace':
        return null;
      case 'shock':
        return { ...next, label: t.shock.cta };
      case 'forging':
        return error ? { label: tc.forging.retry, disabled: false, onPress: forge } : null;
      case 'vow':
        return sealed ? next : null;
      case 'firstFight':
        return { label: t.firstFight.start, disabled: false, onPress: () => void startFirstFight() };
      default:
        return next;
    }
  })();
  const later = step === 'firstFight' ? { label: t.firstFight.later, onPress: leaveToHome } : null;

  // ---- The art behind the page ----
  const portrait = question ? artForStage(step, realm, palette) : null;
  const wallpaper = step === 'forging' || step === 'class' || step === 'vow' || step === 'firstFight';

  const body = (() => {
    switch (step) {
      case 'hook':
        // The promise first, in three seconds; on a build that cannot lock apps, the one it keeps.
        return (
          <View style={styles.featureStage}>
            <FeatureHeadline
              title={tc.features.focus.title}
              line={blockingAvailable === false ? t.hook.lineNoBlock : tc.features.focus.line}
            />
            <View style={styles.demo}>
              <FocusDemo reducedMotion={reducedMotion} onDialCenter={setDialCenterY} />
            </View>
          </View>
        );
      case 'name':
        return (
          <NameStep
            name={name}
            onChangeName={setName}
            onSubmit={() => {
              if (nameOk) goTo(nextStage('name'));
            }}
          />
        );
      case 'battle':
        return <BattleStep fights={fights} onToggle={(id) => setFights((list) => toggleFight(list, id))} />;
      case 'screen':
        return (
          <OptionList>
            {V2.screenChoicesMin.map((minutes, index) => (
              <OptionRow
                key={minutes}
                selected={screenMin === minutes}
                icon={SCREEN_ICON}
                label={t.screen.choices[index] ?? formatDurationCompact(minutes * 60)}
                onPress={() => pickAndGo(setScreenMin)(minutes)}
              />
            ))}
          </OptionList>
        );
      case 'shock':
        return <ShockStep screenMin={screen} reducedMotion={reducedMotion} />;
      case 'pace':
        return (
          <OptionList>
            {V2.paceChoicesMin.map((minutes) => (
              <OptionRow
                key={minutes}
                selected={paceMin === minutes}
                icon={PLAN_ICON.perDay}
                label={formatDurationCompact(minutes * 60)}
                detail={t.pace.detail[minutes]}
                onPress={() => pickAndGo(setPaceMin)(minutes)}
              />
            ))}
          </OptionList>
        );
      case 'forging':
        return (
          <ForgingStep
            done={forgeDone}
            error={error}
            stepMs={reducedMotion ? FORGE_TICK_REDUCED_MS : FORGE_TICK_MS}
            reducedMotion={reducedMotion}
          />
        );
      case 'class':
        return <ClassReveal heroClass={heroClassForFights(fights)} fights={fights} paceMin={pace} restDays={restDays} reducedMotion={reducedMotion} />;
      case 'vow':
        return <VowStep name={trimmedName} paceMin={pace} restDays={restDays} fights={fights} sealed={sealed} onSeal={seal} />;
      case 'firstFight':
        return <FirstFightStep quests={quests} askLock={access === 'ask'} />;
    }
  })();

  const singlePick = SINGLE_PICK.has(step);
  const shock = step === 'shock';

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.abyss }]} pointerEvents="none">
        {shock ? <FeatureBackdrop reducedMotion={reducedMotion} /> : null}
        {step === 'hook' ? <ChronoBackdrop centerY={dialCenterY} /> : null}
        {question && portrait?.kind === 'scene' ? (
          <>
            {/* The question's own art over the whole page: clear on top, the realm's night under the chat. */}
            <Image source={portrait.source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={reducedMotion ? 0 : 200} />
            <LinearGradient
              colors={[withAlpha(colors.abyss, 0.55), withAlpha(colors.abyss, 0.1), withAlpha(colors.abyss, 0.35), withAlpha(colors.abyss, 0.92), colors.abyss]}
              locations={[0, 0.12, 0.3, 0.5, 0.68]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
        {wallpaper ? (
          <>
            <Image source={wallpaperForTheme(realm)} style={StyleSheet.absoluteFill} contentFit="cover" transition={reducedMotion ? 0 : 200} />
            <LinearGradient
              colors={
                step === 'vow'
                  ? // The oath sits low: the realm stays clear on top.
                    [withAlpha(colors.abyss, 0.45), withAlpha(colors.abyss, 0.1), withAlpha(colors.abyss, 0.85), colors.abyss]
                  : [withAlpha(colors.abyss, 0.88), withAlpha(colors.abyss, 0.72), withAlpha(colors.abyss, 0.62), withAlpha(colors.abyss, 0.96)]
              }
              locations={step === 'vow' ? [0, 0.3, 0.55, 0.8] : [0, 0.3, 0.6, 1]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
      </View>

      <View style={[styles.hud, { paddingTop: insets.top + space.sm }]}>
        {step === 'forging' ? (
          <View style={styles.hudSpacer} />
        ) : (
          <StageHud
            stage={stageIndex + 1}
            total={STAGES.length}
            onBack={canGoBack ? () => goTo(previous()) : undefined}
            trailing={canSwitch ? <OnboardingVersionSwitch /> : undefined}
          />
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          (step === 'hook' || step === 'firstFight' || step === 'class') && styles.contentTop,
          (step === 'forging' || shock) && styles.contentCentered,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Animated.View style={[styles.stage, step === 'hook' && styles.featureStage, { opacity: fade }]}>
          {question ? (
            <>
              <OnboardingChat
                key={step}
                portrait={undefined}
                history={history}
                lines={chatLines(step)}
                reducedMotion={reducedMotion}
                onTyped={() => undefined}
              />
              <StepTitleHiddenContext.Provider value>
                <Animated.View
                  style={[
                    styles.stage,
                    { opacity: reveal, transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] },
                  ]}
                >
                  {body}
                </Animated.View>
              </StepTitleHiddenContext.Provider>
            </>
          ) : (
            body
          )}
        </Animated.View>
        {!primary ? <View style={{ height: insets.bottom + space.lg }} /> : null}
      </ScrollView>

      {singlePick ? null : primary ? (
        <View style={[styles.dock, { paddingBottom: insets.bottom + space.lg }]}>
          {error && step !== 'forging' ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
          <HolographicGameButton
            label={primary.label}
            onPress={primary.onPress}
            disabled={primary.disabled || loading}
            loading={loading}
            fullWidth
            tone="active"
            scheme="deep"
            edgeLight
          />
          {later ? (
            <Pressable onPress={later.onPress} disabled={loading} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.later, { color: colors.textMuted }]}>{later.label}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** The cost of the phone, alone on its page: the years of life in big, how they were counted under them. */
export function ShockStep({ screenMin, reducedMotion }: { screenMin: number; reducedMotion: boolean }) {
  const { colors, palette } = useTheme();
  const years = screenYearsOfLife(screenMin);
  const [pop] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) return;
    Animated.spring(pop, { toValue: 1, delay: 250, friction: 5, tension: 90, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [pop, reducedMotion]);
  return (
    <View style={styles.shock} accessible accessibilityRole="header" accessibilityLabel={`${t.shock.lead} ${t.shock.years(years)} ${t.shock.after}`}>
      <Text style={[styles.shockLead, { color: colors.text }]}>{t.shock.lead}</Text>
      <Animated.Text
        style={[
          styles.shockYears,
          { color: palette.secondary, textShadowColor: withAlpha(palette.primaryBright, 0.8), opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {t.shock.years(years)}
      </Animated.Text>
      <Text style={[styles.shockLead, { color: colors.text }]}>{t.shock.after}</Text>
      <Text style={[styles.shockBasis, { color: colors.textMuted }]}>
        {t.shock.basis(formatDurationCompact(screenMin * 60), V2.lifeYearsAhead)}
      </Text>
    </View>
  );
}

/**
 * The hero just born: the class crest lands with a glow, then the character radar grows from today
 * to the end of the projection on the fights picked only (the real domain rules), and one line
 * says where the oath takes them.
 */
export function ClassReveal({
  heroClass,
  fights,
  paceMin,
  restDays,
  reducedMotion,
  reason,
  compact = false,
}: {
  /** Why this class, from the answers (the v3 run). */
  reason?: string;
  /** The crest and the reason only: the projection has its own page (the v4 run). */
  compact?: boolean;
  heroClass: HeroClassId;
  fights: readonly FightId[];
  paceMin: number;
  restDays: readonly IsoWeekday[];
  reducedMotion: boolean;
}) {
  const { colors, palette } = useTheme();
  const { width } = useWindowDimensions();
  const weeks = V2.projectionWeeks;
  const [land] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) return;
    Animated.spring(land, { toValue: 1, friction: 5, tension: 70, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [land, reducedMotion]);
  const grown = useDemoClock(REVEAL_GROW_MS, { loop: false, reducedMotion });
  const progress = reducedMotion ? 1 : grown / REVEAL_GROW_MS;
  const eased = 1 - (1 - progress) ** 3;
  const stats = useMemo(() => projectFightStats(fights, paceMin, restDays, weeks, eased), [fights, paceMin, restDays, weeks, eased]);
  const final = useMemo(() => projectFightStats(fights, paceMin, restDays, weeks), [fights, paceMin, restDays, weeks]);
  const lead = final.find((stat) => stat.categoryId === (fights[0] ?? 'learning'));

  return (
    <View style={styles.reveal}>
      <Animated.View
        style={[
          styles.crest,
          {
            borderColor: withAlpha(palette.secondary, 0.7),
            backgroundColor: withAlpha(palette.primary, 0.18),
            boxShadow: `0 0 50px 12px ${withAlpha(palette.secondary, 0.4)}`,
            opacity: land,
            transform: [{ scale: land.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
          },
        ]}
      >
        <Image source={CLASS_ICON[heroClass]} style={styles.crestIcon} contentFit="contain" />
      </Animated.View>
      <Text style={[styles.kicker, { color: palette.secondary }]}>{tc.heroClass.intro}</Text>
      <Text style={[styles.title, styles.center, { color: colors.text }]} accessibilityRole="header">
        {tc.heroClass.title[heroClass]}
      </Text>
      <Text style={[styles.lead, styles.center, { color: colors.textMuted }]}>{tc.heroClass.line[heroClass]}</Text>
      {reason ? <Text style={[styles.body, styles.center, { color: colors.text }]}>{reason}</Text> : null}

      {compact ? null : (
        <>
          <Text style={[styles.horizon, { color: colors.textMuted }]}>{t.reveal.horizon(weeks)}</Text>
          <CharacterRadar stats={stats} selected={fights[0] ?? null} onSelect={() => undefined} size={Math.min(RADAR_MAX, width - space.xl * 3)} scaleLevel={Math.ceil(lead?.level ?? 1)} />
        </>
      )}
      {lead && !compact ? (
        <View style={styles.checks}>
          <RevealLine icon="arrow-up-bold-circle-outline">{t.reveal.level(Math.floor(lead.level), lead.name)}</RevealLine>
          <RevealLine icon="cellphone-lock">{t.reveal.won(hoursReclaimedPerYear(paceMin, restDays))}</RevealLine>
        </View>
      ) : null}
    </View>
  );
}

function RevealLine({ icon, children }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; children: string }) {
  const { colors, palette } = useTheme();
  return (
    <View style={[styles.check, { backgroundColor: withAlpha(colors.night, 0.6), borderColor: withAlpha(colors.text, 0.14) }]}>
      <MaterialCommunityIcons name={icon} size={22} color={palette.secondary} />
      <Text style={[styles.checkText, { color: colors.text }]}>{children}</Text>
    </View>
  );
}

/** A look-alike of the system prompt, with the button to press pointed at, before the real one. */
function PermissionPrimer() {
  const { colors, palette } = useTheme();
  const p = t.access.primer;
  return (
    <View style={styles.primerWrap}>
      <View style={[styles.primer, { backgroundColor: withAlpha('#F2F2F7', 0.96) }]}>
        <Text style={styles.primerTitle}>{p.title}</Text>
        <Text style={styles.primerBody}>{p.body}</Text>
        <View style={styles.primerButtons}>
          <View style={[styles.primerButton, styles.primerAllow, { borderColor: palette.secondary }]}>
            <Text style={[styles.primerButtonText, styles.primerAllowText]}>{p.allow}</Text>
          </View>
          <View style={styles.primerButton}>
            <Text style={styles.primerButtonText}>{p.deny}</Text>
          </View>
        </View>
      </View>
      <View style={styles.primerHint}>
        <MaterialCommunityIcons name="arrow-up-bold" size={20} color={palette.secondary} />
        <Text style={[styles.hint, { color: colors.textMuted }]}>{p.hint}</Text>
      </View>
    </View>
  );
}

const CATEGORY_ICON = Object.fromEntries(PRODUCT.categories.fixed.map((category) => [category.id, category])) as Record<
  string,
  (typeof PRODUCT.categories.fixed)[number]
>;

/** The last page: the fight to win now, the daily quests it opens, and the lock asked in context. */
export function FirstFightStep({
  quests,
  askLock,
  primer = true,
}: {
  quests: readonly StarterQuestDraft[];
  askLock: boolean;
  /** The look-alike of the iOS prompt; off where the real prompt looks otherwise (Android). */
  primer?: boolean;
}) {
  const { colors, palette } = useTheme();
  return (
    <>
      <Text style={[styles.kicker, { color: palette.secondary }]}>{t.firstFight.kicker}</Text>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {t.firstFight.title(V2.firstFightMin)}
      </Text>
      <Text style={[styles.body, { color: colors.textMuted }]}>{t.firstFight.line}</Text>
      {quests.length > 0 ? (
        <View style={styles.checks}>
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t.firstFight.quests}</Text>
          {quests.map((quest) => {
            const style = CATEGORY_ICON[quest.categoryId];
            return (
              <View
                key={quest.categoryId}
                style={[styles.check, { backgroundColor: withAlpha(colors.night, 0.7), borderColor: withAlpha(style?.color ?? colors.text, 0.5) }]}
              >
                <MaterialCommunityIcons
                  name={(style?.icon ?? 'sword-cross') as keyof typeof MaterialCommunityIcons.glyphMap}
                  size={22}
                  color={style?.color ?? palette.secondary}
                />
                <Text style={[styles.checkText, { color: colors.text }]}>{quest.title}</Text>
              </View>
            );
          })}
        </View>
      ) : null}
      {askLock ? (
        <>
          <Text style={[styles.body, { color: colors.text }]}>{t.firstFight.lock}</Text>
          {primer ? <PermissionPrimer /> : null}
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hud: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  hudSpacer: { height: 44 },
  titleSwitch: { position: 'absolute', right: space.lg },
  content: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: space.xl, paddingBottom: space.lg },
  contentTop: { justifyContent: 'flex-start', paddingTop: space.md },
  contentCentered: { justifyContent: 'center' },
  stage: { gap: space.lg },
  featureStage: { flex: 1, gap: space.lg },
  demo: { flex: 1, justifyContent: 'center' },
  dock: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.md },
  later: { ...type.label, textAlign: 'center', textDecorationLine: 'underline' },
  error: { ...type.caption, textAlign: 'center' },
  title: { fontFamily: font.title, fontSize: 34, lineHeight: 38 },
  lead: { fontFamily: font.titleMedium, fontSize: 20, lineHeight: 26 },
  center: { textAlign: 'center' },
  body: { ...type.body, fontSize: 16, lineHeight: 22 },
  kicker: { ...type.label, fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase', textAlign: 'center' },
  hint: { ...type.caption },
  shock: { alignSelf: 'stretch', alignItems: 'center', gap: space.sm },
  shockLead: { fontFamily: font.titleMedium, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  shockYears: {
    fontFamily: font.title,
    fontSize: 84,
    lineHeight: 96,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 24,
    ...glowRoom(24),
  },
  shockBasis: { ...type.caption, textAlign: 'center', marginTop: space.md },
  reveal: { alignItems: 'center', gap: space.sm },
  crest: { width: 96, height: 96, borderRadius: 48, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  crestIcon: { width: 60, height: 60 },
  horizon: { ...type.label, marginTop: space.md, textAlign: 'center' },
  primerWrap: { alignItems: 'center', gap: space.sm },
  primer: { width: '86%', borderRadius: 14, paddingTop: space.md, overflow: 'hidden' },
  primerTitle: { fontFamily: font.bodyMedium, fontSize: 16, color: '#111111', textAlign: 'center', paddingHorizontal: space.md },
  primerBody: { fontSize: 13, lineHeight: 18, color: '#3C3C43', textAlign: 'center', paddingHorizontal: space.md, marginTop: 4, marginBottom: space.md },
  primerButtons: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#C6C6C8' },
  primerButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#C6C6C8' },
  primerAllow: { borderWidth: 2, borderRadius: 10, margin: 4 },
  primerButtonText: { fontSize: 17, color: '#007AFF' },
  primerAllowText: { fontWeight: '600' },
  primerHint: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  checks: { gap: space.sm, alignSelf: 'stretch' },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1 },
  checkText: { fontFamily: font.titleMedium, fontSize: 18, lineHeight: 23, flex: 1 },
});
