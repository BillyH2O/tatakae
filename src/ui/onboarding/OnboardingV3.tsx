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
  starterQuestDrafts,
  toggleFight,
  trainingDayCount,
  weeklyMinutesFromPace,
  type FightId,
  type FoeId,
  type StarterQuestDraft,
} from '../../domain/onboardingPlan';
import type { PremiumPlanId } from '../../domain/premium';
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
import { isStoreOpen, purchasePlan, restorePurchases, type PurchaseResult } from '../../services/purchaseService';
import { playUiEffect } from '../audio/playUiEffect';
import { CharacterRadar } from '../components/CharacterRadar';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { wallpaperForTheme } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';
import { primeTutorialStatus } from '../tour/useTutorial';
import { FeatureBackdrop, FeatureHeadline } from './features/FeatureLayout';
import { useBlockingAvailable } from './features/LockedApps';
import { RadarDemo } from './features/RadarDemo';
import { LauncherTitle } from './LauncherTitle';
import { LegendPassOffer } from './LegendPassOffer';
import { PLAN_ICON, SCREEN_ICON } from './onboardingIcons';
import { AccessStep, BattleStep, FIGHT_NAMES, FoeStep, ForgingStep, NameStep, StepTitle, VowStep } from './OnboardingSteps';
import { ClassReveal, FirstFightStep, ShockStep } from './OnboardingV2';
import { OnboardingVersionSwitch } from './OnboardingVersionMenu';
import { OptionList, OptionRow } from './OptionRow';
import { AfterStep, BeforeStep } from './ProjectionSteps';
import { StepTitleHiddenContext } from './questionLayout';
import { StageHud } from './StageHud';
import { TrialOffer } from './TrialOffer';

const t = en.onboardingV3;
const t2 = en.onboardingV2;
const tc = en.onboarding;
const V2 = PRODUCT.onboarding.v2;

/**
 * The hero run. The promise is the character, not one tool: the radar opens the run, then every
 * feature shows up on the player's own answers (the radar lights as the fights are picked, the
 * quests are theirs to tick, the plan names the timer, the lock and the skill trees), the verdict
 * compares today with eight weeks on, the oath commits, and the offer comes before the first fight.
 * One layout for every page: the title on top, the content under it, the button in the dock. No art
 * and no chat behind the questions: the components are the subject. Only the two pages that hold a
 * single message (the phone's cost, the forge) are centred. Saved on `forging`, as the v2 run.
 */
const STAGES = [
  'hook',
  'name',
  'battle',
  'quests',
  'foe',
  'screen',
  'shock',
  'pace',
  'forging',
  'class',
  'before',
  'after',
  'plan',
  'access',
  'vow',
  'pass',
  'firstFight',
] as const;
type Stage = (typeof STAGES)[number];
type Step = 'title' | Stage;

/** Single answers move on by themselves after this beat. */
const SINGLE_PICK: ReadonlySet<Step> = new Set<Step>(['foe', 'screen', 'pace']);
/** The two single-message pages, centred; every other page starts at the top. */
const CENTRED_PAGES: ReadonlySet<Step> = new Set<Step>(['shock', 'forging']);
/** The realm's wallpaper behind the emotional beats; plain night everywhere else. */
const WALLPAPER_PAGES: ReadonlySet<Step> = new Set<Step>(['forging', 'class', 'vow', 'pass', 'firstFight']);
const PICK_PAUSE_MS = 280;
const FORGE_TICK_MS = 500;
const FORGE_TICK_REDUCED_MS = 120;
const SEALED_PAUSE_MS = 700;
const BATTLE_RADAR_MAX = 170;

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const CATEGORY = Object.fromEntries(PRODUCT.categories.fixed.map((category) => [category.id, category])) as Record<
  string,
  (typeof PRODUCT.categories.fixed)[number]
>;

export default function OnboardingV3Screen() {
  const db = useDb();
  const router = useRouter();
  const { colors, themeId: realm } = useTheme();
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1';
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const canSwitch = useIsAdmin() === true || preview || __DEV__;
  const blockingAvailable = useBlockingAvailable();
  const storeOpen = isStoreOpen();

  const [step, setStep] = useState<Step>('title');
  const [name, setName] = useState('');
  const [fights, setFights] = useState<readonly FightId[]>([]);
  const [foe, setFoe] = useState<FoeId | null>(null);
  const [screenMin, setScreenMin] = useState<number | null>(null);
  const [paceMin, setPaceMin] = useState<number | null>(null);
  const restDays: readonly IsoWeekday[] = DEFAULT_REST_DAYS;
  const [forgeDone, setForgeDone] = useState(0);
  const [questIds, setQuestIds] = useState<readonly string[]>([]);
  const [access, setAccess] = useState<'ask' | 'granted' | 'unavailable'>('ask');
  const [sealed, setSealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [advance, setAdvance] = useState<{ from: Stage; delay: number } | null>(null);
  const [fade] = useState(() => new Animated.Value(1));
  const scrollRef = useRef<ScrollViewInstance>(null);

  /** A build that cannot lock apps never shows the access page. */
  const stages = useMemo<readonly Stage[]>(() => (blockingAvailable === false ? STAGES.filter((stage) => stage !== 'access') : STAGES), [blockingAvailable]);
  const trimmedName = name.trim();
  const nameOk = trimmedName.length >= 1 && trimmedName.length <= PRODUCT.profile.maxNameLength;
  const pace = paceMin ?? V2.recommendedPaceMin;
  const screen = screenMin ?? PRODUCT.onboarding.screenTime.defaultMin;
  const stageIndex = stages.indexOf(step as Stage);
  const forgingIndex = stages.indexOf('forging');
  /** The class is a one-way door: once revealed, the forge is not replayed. */
  const canGoBack = step !== 'title' && step !== 'forging' && step !== 'class';
  const quests = useMemo<StarterQuestDraft[]>(() => starterQuestDrafts(fights, restDays, (id) => tc.battle.options[id].quest), [fights, restDays]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (reducedMotion) return;
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 220,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [step, fade, reducedMotion]);

  const nextStage = (from: Stage): Step => stages[stages.indexOf(from) + 1] ?? 'firstFight';
  const goTo = (next: Step) => {
    setAdvance(null);
    setError(null);
    setStep(next);
  };
  const previous = (): Step => {
    if (stageIndex <= 0) return 'title';
    const prev = stages[stageIndex - 1] ?? 'title';
    return prev === 'forging' ? (stages[forgingIndex - 1] ?? 'title') : prev;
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

  /** Screen Time (iOS) or usage access (Android): what locks the apps during a fight. */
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
      await requestBlockerPermission(db, systemClock, found.permission).catch(() => undefined);
      setLoading(false);
    }
    goTo(nextStage('access'));
  };

  const seal = () => {
    if (sealed) return;
    setSealed(true);
    playUiEffect('unlock');
    playSealHaptic();
    setAdvance({ from: 'vow', delay: reducedMotion ? 0 : SEALED_PAUSE_MS });
  };

  /** A purchase or a restore: on to the first fight once the store confirms it, never before. */
  const handleStore = async (run: () => Promise<PurchaseResult>) => {
    setError(null);
    setLoading(true);
    const result = await run();
    setLoading(false);
    if (result.status === 'purchased') {
      playUiEffect('unlock');
      goTo(nextStage('pass'));
    } else if (result.status === 'unavailable') {
      playUiEffect('popup');
      setError(tc.pass.unavailableBody);
    }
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

  /** Home underneath and the Focus screen on top: the fight starts from the first quest's domain. */
  const startFirstFight = () => {
    playUiEffect('unlock');
    if (preview) {
      exitPreview();
      return;
    }
    releaseOnboardingRun();
    const categoryId = quests[0]?.categoryId;
    router.replace('/');
    setTimeout(() => {
      router.push({
        pathname: '/focus',
        params: {
          minutes: String(V2.firstFightMin),
          ...(categoryId ? { categoryId } : {}),
        },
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

  // ---- The dock ----
  const next = {
    label: tc.launcher.next,
    disabled: false,
    onPress: () => goTo(nextStage(step)),
  };
  const primary = ((): {
    label: string;
    disabled: boolean;
    onPress: () => void;
  } | null => {
    switch (step) {
      case 'name':
        return { ...next, disabled: !nameOk };
      case 'battle':
        return {
          ...next,
          label: tc.launcher.confirm,
          disabled: fights.length === 0,
        };
      case 'foe':
      case 'screen':
      case 'pace':
        return null;
      case 'shock':
        return { ...next, label: t2.shock.cta };
      case 'forging':
        return error ? { label: tc.forging.retry, disabled: false, onPress: forge } : null;
      case 'before':
        return { ...next, label: tc.projection.before.cta };
      case 'access':
        return access === 'ask'
          ? {
              label: tc.access.allow,
              disabled: false,
              onPress: () => void askAccess(),
            }
          : { ...next, label: tc.access.continue };
      case 'vow':
        return sealed ? next : null;
      case 'pass':
        // Open store: the offer carries its own button and its way out.
        return storeOpen ? null : { ...next, label: tc.pass.closedCta };
      case 'firstFight':
        return {
          label: t2.firstFight.start,
          disabled: false,
          onPress: startFirstFight,
        };
      default:
        return next;
    }
  })();
  const later =
    step === 'firstFight'
      ? { label: t2.firstFight.later, onPress: leaveToHome }
      : step === 'access' && access === 'ask'
        ? { label: tc.access.later, onPress: () => goTo(nextStage('access')) }
        : null;

  const leadFight = fights[0] ?? 'learning';
  const classReason = foe ? t.classReason(FIGHT_NAMES[leadFight], t.foeInline[foe]) : t.classReasonNoFoe(FIGHT_NAMES[leadFight]);
  const projection = {
    screenMin: screen,
    paceMin: pace,
    restDays,
    fights,
    foe,
    reducedMotion,
  };

  const body = (() => {
    switch (step) {
      case 'hook':
        // The promise first: the hero's stats, growing in every area of a life.
        return (
          <>
            <FeatureHeadline title={t.hook.title} line={t.hook.line} />
            <RadarDemo reducedMotion={reducedMotion} />
          </>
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
        return (
          <>
            <StepTitle>{t2.battle.question}</StepTitle>
            <BattleRadar fights={fights} restDays={restDays} size={Math.min(BATTLE_RADAR_MAX, width - space.xl * 4)} />
            {/* The title is drawn above the radar: the step does not draw its own again. */}
            <StepTitleHiddenContext.Provider value>
              <BattleStep fights={fights} onToggle={(id) => setFights((list) => toggleFight(list, id))} />
            </StepTitleHiddenContext.Provider>
          </>
        );
      case 'quests':
        return <QuestsStep quests={quests} />;
      case 'foe':
        return <FoeStep foe={foe} onSelect={pickAndGo(setFoe)} />;
      case 'screen':
        return (
          <>
            <StepTitle>{t2.screen.question}</StepTitle>
            <Text style={[styles.body, { color: colors.textMuted }]}>{t2.screen.note}</Text>
            <OptionList>
              {V2.screenChoicesMin.map((minutes, index) => (
                <OptionRow
                  key={minutes}
                  selected={screenMin === minutes}
                  icon={SCREEN_ICON}
                  label={t2.screen.choices[index] ?? formatDurationCompact(minutes * 60)}
                  onPress={() => pickAndGo(setScreenMin)(minutes)}
                />
              ))}
            </OptionList>
          </>
        );
      case 'shock':
        return <ShockStep screenMin={screen} reducedMotion={reducedMotion} />;
      case 'pace':
        return (
          <>
            <StepTitle>{t2.pace.question}</StepTitle>
            <OptionList>
              {V2.paceChoicesMin.map((minutes) => (
                <OptionRow
                  key={minutes}
                  selected={paceMin === minutes}
                  icon={PLAN_ICON.perDay}
                  label={formatDurationCompact(minutes * 60)}
                  detail={t2.pace.detail[minutes]}
                  onPress={() => pickAndGo(setPaceMin)(minutes)}
                />
              ))}
            </OptionList>
          </>
        );
      case 'forging':
        return <ForgingStep done={forgeDone} error={error} stepMs={reducedMotion ? FORGE_TICK_REDUCED_MS : FORGE_TICK_MS} reducedMotion={reducedMotion} />;
      case 'class':
        return (
          <ClassReveal
            heroClass={heroClassForFights(fights)}
            fights={fights}
            paceMin={pace}
            restDays={restDays}
            reducedMotion={reducedMotion}
            reason={classReason}
          />
        );
      case 'before':
        return <BeforeStep {...projection} />;
      case 'after':
        return <AfterStep {...projection} />;
      case 'plan':
        return (
          <PlanStep
            name={trimmedName}
            quests={quests}
            fights={fights}
            foe={foe}
            paceMin={pace}
            restDays={restDays}
            lock={blockingAvailable === true}
            legend={storeOpen}
          />
        );
      case 'access':
        return <AccessStep status={access} />;
      case 'vow':
        return <VowStep name={trimmedName} paceMin={pace} restDays={restDays} fights={fights} sealed={sealed} onSeal={seal} />;
      case 'pass':
        return storeOpen ? (
          <TrialOffer
            heroName={trimmedName}
            busy={loading}
            error={error}
            onPurchase={(planId: PremiumPlanId) => void handleStore(() => purchasePlan(planId))}
            onRestore={() => void handleStore(restorePurchases)}
            onSkip={() => goTo(nextStage('pass'))}
          />
        ) : (
          // Store closed: the announcement only, no price and nothing to buy.
          <LegendPassOffer
            heroName={trimmedName}
            avatarUri={null}
            busy={false}
            onPurchase={() => undefined}
            onRestore={() => undefined}
            onSkip={() => undefined}
          />
        );
      case 'firstFight':
        return <FirstFightStep quests={quests} askLock={false} />;
    }
  })();

  const singlePick = SINGLE_PICK.has(step);
  const wallpaper = WALLPAPER_PAGES.has(step);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.abyss }]} pointerEvents="none">
        {wallpaper ? (
          <>
            <Image source={wallpaperForTheme(realm)} style={StyleSheet.absoluteFill} contentFit="cover" transition={reducedMotion ? 0 : 200} />
            <LinearGradient
              colors={[withAlpha(colors.abyss, 0.88), withAlpha(colors.abyss, 0.72), withAlpha(colors.abyss, 0.62), withAlpha(colors.abyss, 0.96)]}
              locations={[0, 0.3, 0.6, 1]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : (
          <FeatureBackdrop reducedMotion={reducedMotion} />
        )}
      </View>

      <View style={[styles.hud, { paddingTop: insets.top + space.sm }]}>
        {step === 'forging' ? (
          <View style={styles.hudSpacer} />
        ) : (
          <StageHud
            stage={stageIndex + 1}
            total={stages.length}
            onBack={canGoBack ? () => goTo(previous()) : undefined}
            trailing={canSwitch ? <OnboardingVersionSwitch /> : undefined}
          />
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.content, CENTRED_PAGES.has(step) && styles.contentCentered]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Animated.View style={[styles.stage, { opacity: fade }]}>{body}</Animated.View>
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

/**
 * The character radar over the fights question: each domain picked lights its axis, at the level
 * the recommended pace takes it to (the real domain rules), so the stats explain themselves.
 */
export function BattleRadar({ fights, restDays, size }: { fights: readonly FightId[]; restDays: readonly IsoWeekday[]; size: number }) {
  const { colors } = useTheme();
  const stats = useMemo(() => projectFightStats(fights, V2.recommendedPaceMin, restDays, V2.projectionWeeks, fights.length > 0 ? 1 : 0), [fights, restDays]);
  const top = Math.max(2, ...stats.map((stat) => Math.ceil(stat.level)));
  return (
    <View style={styles.battleRadar}>
      <CharacterRadar stats={stats} selected={fights[fights.length - 1] ?? null} onSelect={() => undefined} size={size} scaleLevel={top} />
      <Text style={[styles.hint, styles.center, { color: colors.textMuted }]}>{t.battle.radar}</Text>
    </View>
  );
}

/** The quests the fights open, shown before they are saved: ticking one is a try, and says what a tick earns. */
export function QuestsStep({ quests }: { quests: readonly StarterQuestDraft[] }) {
  const { colors, palette } = useTheme();
  const [ticked, setTicked] = useState<readonly string[]>([]);
  const xp = PRODUCT.categoryStats.habitDoneXp;
  const last = ticked[ticked.length - 1];
  return (
    <>
      <Text style={[styles.kicker, { color: palette.secondary }]}>{t.quests.kicker}</Text>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {t.quests.title}
      </Text>
      <Text style={[styles.body, { color: colors.textMuted }]}>{t.quests.line(xp)}</Text>
      <View style={styles.rows}>
        {quests.map((quest) => {
          const style = CATEGORY[quest.categoryId];
          const accent = style?.color ?? palette.secondary;
          const done = ticked.includes(quest.categoryId);
          return (
            <Pressable
              key={quest.categoryId}
              onPress={() => {
                if (!done) playUiEffect('unlock');
                setTicked((list) => (done ? list.filter((id) => id !== quest.categoryId) : [...list, quest.categoryId]));
              }}
              accessibilityRole="checkbox"
              aria-checked={done}
              accessibilityLabel={t.quests.tickA11y(quest.title)}
              style={[
                styles.row,
                {
                  backgroundColor: done ? withAlpha(accent, 0.16) : withAlpha(colors.night, 0.7),
                  borderColor: withAlpha(accent, done ? 0.9 : 0.5),
                },
              ]}
            >
              <MaterialCommunityIcons name={(style?.icon ?? 'sword-cross') as IconName} size={22} color={accent} />
              <View style={styles.rowCopy}>
                <Text style={[styles.rowTitle, { color: colors.text }, done && styles.rowDone]}>{quest.title}</Text>
                <Text style={[styles.hint, { color: accent }]}>{style?.name ?? ''}</Text>
              </View>
              <MaterialCommunityIcons
                name={done ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                size={28}
                color={done ? accent : colors.textMuted}
              />
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.body, styles.center, { color: last ? colors.text : palette.secondary }]} accessibilityLiveRegion="polite">
        {last ? t.quests.ticked(xp, CATEGORY[last]?.name ?? '') : t.quests.tryIt}
      </Text>
      <Text style={[styles.hint, styles.center, { color: colors.textFaint }]}>{t.quests.note}</Text>
    </>
  );
}

/** The plan, one line per feature, each tied to an answer: quests, timer, lock, hero, skill trees. */
export function PlanStep({
  name,
  quests,
  fights,
  foe,
  paceMin,
  restDays,
  lock,
  legend,
  hero = true,
}: {
  /** The "Lv X in 8 weeks" row; off where a projection page just showed the growth (the v4 run). */
  hero?: boolean;
  name: string;
  quests: readonly StarterQuestDraft[];
  fights: readonly FightId[];
  foe: FoeId | null;
  paceMin: number;
  restDays: readonly IsoWeekday[];
  /** Only on a build that can really lock apps. */
  lock: boolean;
  /** The lock wears the pass's tag once the pass is on sale. */
  legend: boolean;
}) {
  const { colors, palette } = useTheme();
  const weeks = V2.projectionWeeks;
  const lead = useMemo(() => {
    const id = fights[0] ?? 'learning';
    return projectFightStats(fights, paceMin, restDays, weeks).find((stat) => stat.categoryId === id);
  }, [fights, paceMin, restDays, weeks]);
  const p = t.plan;
  return (
    <>
      <Text style={[styles.kicker, { color: palette.secondary }]}>{p.kicker}</Text>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {p.title(name)}
      </Text>
      <View style={styles.rows}>
        <PlanRow icon="checkbox-marked-circle-outline" title={p.quests.title(quests.length)} body={quests.map((quest) => quest.title).join(' · ')} />
        <PlanRow icon="timer-sand" title={p.focus.title(formatDurationCompact(paceMin * 60))} body={p.focus.body(trainingDayCount(restDays))} />
        {lock ? (
          <PlanRow
            icon="shield-lock-outline"
            title={p.lock.title}
            body={foe === 'phone' ? p.lock.bodyPhone : p.lock.body}
            tag={legend ? tc.pass.passLabel : undefined}
          />
        ) : null}
        {lead && hero ? <PlanRow icon="chart-donut" title={p.hero.title(Math.floor(lead.level), lead.name, weeks)} body={p.hero.body} /> : null}
        <PlanRow icon="family-tree" title={p.tree.title} body={p.tree.body} />
      </View>
    </>
  );
}

function PlanRow({ icon, title, body, tag }: { icon: IconName; title: string; body: string; tag?: string }) {
  const { colors, palette } = useTheme();
  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: withAlpha(colors.night, 0.7),
          borderColor: withAlpha(colors.text, 0.14),
        },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={24} color={palette.secondary} />
      <View style={styles.rowCopy}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>{body}</Text>
      </View>
      {tag ? <Text style={[styles.tag, { color: colors.crystal, borderColor: colors.crystal }]}>{tag.toUpperCase()}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hud: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  hudSpacer: { height: 44 },
  titleSwitch: { position: 'absolute', right: space.lg },
  content: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.lg,
  },
  contentCentered: { justifyContent: 'center' },
  stage: { gap: space.lg },
  dock: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.md },
  later: {
    ...type.label,
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
  error: { ...type.caption, textAlign: 'center' },
  title: { fontFamily: font.title, fontSize: 34, lineHeight: 38 },
  center: { textAlign: 'center' },
  body: { ...type.body, fontSize: 16, lineHeight: 22 },
  kicker: {
    ...type.label,
    fontSize: 13,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  hint: { ...type.caption },
  battleRadar: { alignItems: 'center', gap: space.xs },
  rows: { gap: space.sm, alignSelf: 'stretch' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 60,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: font.titleMedium, fontSize: 19, lineHeight: 24 },
  rowDone: { textDecorationLine: 'line-through' },
  tag: {
    fontFamily: font.button,
    fontSize: 10,
    letterSpacing: 1.2,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
});
