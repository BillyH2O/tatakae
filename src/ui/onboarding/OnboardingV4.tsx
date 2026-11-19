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
  starterQuestDrafts,
  toggleFight,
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
import { ChronoBackdrop } from '../focus/running/ChronoBackdrop';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { withAlpha } from '../theme/color';
import { wallpaperForTheme } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { primeTutorialStatus } from '../tour/useTutorial';
import { FeatureBackdrop, FeatureHeadline } from './features/FeatureLayout';
import { FocusDemo } from './features/FocusDemo';
import { useBlockingAvailable } from './features/LockedApps';
import { LauncherTitle } from './LauncherTitle';
import { artForStage, type ArtStage } from './onboardingArt';
import { PLAN_ICON, SCREEN_ICON } from './onboardingIcons';
import { BattleStep, FIGHT_NAMES, FoeStep, ForgingStep, NameStep, StepTitle, VowStep } from './OnboardingSteps';
import { ClassReveal, FirstFightStep, ShockStep } from './OnboardingV2';
import { BattleRadar, PlanStep, QuestsStep } from './OnboardingV3';
import { OnboardingVersionSwitch } from './OnboardingVersionMenu';
import { OptionList, OptionRow } from './OptionRow';
import { ProjectionStep } from './ProjectionSteps';
import { StepTitleHiddenContext } from './questionLayout';
import { StageHud } from './StageHud';
import { TrialOffer } from './TrialOffer';

const t2 = en.onboardingV2;
const t3 = en.onboardingV3;
const tc = en.onboarding;
const V2 = PRODUCT.onboarding.v2;

/**
 * The merged run: v2's promise (the Focus dial locking apps) and its ending (a real 5-minute fight,
 * Screen Time asked on that page), v3's features shown on the player's own answers (the radar lights
 * as the fights are picked, the quests are theirs to tick, the plan ties each tool to an answer), and
 * the classic run's art behind every question. One projection page instead of two, said to be an
 * estimate. The trial offer sits between the oath and the fight, and is skipped while the store is
 * closed. Saved on `forging`, as the v2 run.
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
  'projection',
  'plan',
  'vow',
  'pass',
  'firstFight',
] as const;
type Stage = (typeof STAGES)[number];
type Step = 'title' | Stage;

/** Single answers move on by themselves after this beat. */
const SINGLE_PICK: ReadonlySet<Step> = new Set<Step>(['foe', 'screen', 'pace']);
/** The question pages and the oath: their own illustration over the page, the answers at the bottom. */
const SCENE_PAGES: ReadonlySet<Step> = new Set<Step>(['name', 'battle', 'foe', 'screen', 'pace', 'vow']);
/** The realm's wallpaper behind the emotional beats. */
const WALLPAPER_PAGES: ReadonlySet<Step> = new Set<Step>(['forging', 'class', 'pass', 'firstFight']);
/** The two single-message pages, centred. */
const CENTRED_PAGES: ReadonlySet<Step> = new Set<Step>(['shock', 'forging', 'class']);
const PICK_PAUSE_MS = 280;
const FORGE_TICK_MS = 500;
const FORGE_TICK_REDUCED_MS = 120;
const SEALED_PAUSE_MS = 700;
const BATTLE_RADAR_MAX = 150;

export default function OnboardingV4Screen() {
  const db = useDb();
  const router = useRouter();
  const { colors, palette, themeId: realm } = useTheme();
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
  const [access, setAccess] = useState<'ask' | 'granted' | 'unavailable'>('unavailable');
  const [sealed, setSealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [advance, setAdvance] = useState<{ from: Stage; delay: number } | null>(null);
  const [fade] = useState(() => new Animated.Value(1));
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [dialCenterY, setDialCenterY] = useState<number | undefined>(undefined);

  /** Nothing to sell while the store is closed: the offer page is skipped, not shown empty. */
  const stages = useMemo<readonly Stage[]>(() => (storeOpen ? STAGES : STAGES.filter((stage) => stage !== 'pass')), [storeOpen]);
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
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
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

  /** Asks for the lock where it makes sense (right before the fight), then Home with the Focus screen on top. */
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

  // ---- The dock ----
  const next = { label: tc.launcher.next, disabled: false, onPress: () => goTo(nextStage(step)) };
  const primary = ((): { label: string; disabled: boolean; onPress: () => void } | null => {
    switch (step) {
      case 'name':
        return { ...next, disabled: !nameOk };
      case 'battle':
        return { ...next, label: tc.launcher.confirm, disabled: fights.length === 0 };
      case 'foe':
      case 'screen':
      case 'pace':
        return null;
      case 'shock':
        return { ...next, label: t2.shock.cta };
      case 'forging':
        return error ? { label: tc.forging.retry, disabled: false, onPress: forge } : null;
      case 'vow':
        return sealed ? next : null;
      case 'pass':
        // The offer carries its own button and its way out.
        return null;
      case 'firstFight':
        return { label: t2.firstFight.start, disabled: false, onPress: () => void startFirstFight() };
      default:
        return next;
    }
  })();
  const later = step === 'firstFight' ? { label: t2.firstFight.later, onPress: leaveToHome } : null;

  const leadFight = fights[0] ?? 'learning';
  const classReason = foe ? t3.classReason(FIGHT_NAMES[leadFight], t3.foeInline[foe]) : t3.classReasonNoFoe(FIGHT_NAMES[leadFight]);
  const projection = { screenMin: screen, paceMin: pace, restDays, fights, foe, reducedMotion };

  const body = (() => {
    switch (step) {
      case 'hook':
        // The promise in three seconds: the timer runs and the apps lock. A build that cannot lock says what it keeps.
        return (
          <View style={styles.featureStage}>
            <FeatureHeadline title={tc.features.focus.title} line={blockingAvailable === false ? t2.hook.lineNoBlock : tc.features.focus.line} />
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
            compact
          />
        );
      case 'projection':
        return <ProjectionStep {...projection} />;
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
            hero={false}
          />
        );
      case 'vow':
        return <VowStep name={trimmedName} paceMin={pace} restDays={restDays} fights={fights} sealed={sealed} onSeal={seal} />;
      case 'pass':
        return (
          <TrialOffer
            heroName={trimmedName}
            busy={loading}
            error={error}
            onPurchase={(planId: PremiumPlanId) => void handleStore(() => purchasePlan(planId))}
            onRestore={() => void handleStore(restorePurchases)}
            onSkip={() => goTo(nextStage('pass'))}
          />
        );
      case 'firstFight':
        return <FirstFightStep quests={quests} askLock={access === 'ask'} primer={Platform.OS === 'ios'} />;
    }
  })();

  const singlePick = SINGLE_PICK.has(step);
  const scenePage = SCENE_PAGES.has(step);
  const art = scenePage ? artForStage(step as ArtStage, realm, palette) : null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.abyss }]} pointerEvents="none">
        {step === 'hook' ? <ChronoBackdrop centerY={dialCenterY} /> : null}
        {art?.kind === 'scene' ? (
          <>
            {/* The question's own art: its subject clear up top, the realm's night under the answers. */}
            <Image source={art.source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={reducedMotion ? 0 : 200} />
            <LinearGradient
              colors={[withAlpha(colors.abyss, 0.5), withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0.1), withAlpha(colors.abyss, 0.9), colors.abyss]}
              locations={[0, 0.14, 0.32, 0.55, 0.72]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
        {WALLPAPER_PAGES.has(step) ? (
          <>
            <Image source={wallpaperForTheme(realm)} style={StyleSheet.absoluteFill} contentFit="cover" transition={reducedMotion ? 0 : 200} />
            <LinearGradient
              colors={[withAlpha(colors.abyss, 0.88), withAlpha(colors.abyss, 0.72), withAlpha(colors.abyss, 0.62), withAlpha(colors.abyss, 0.96)]}
              locations={[0, 0.3, 0.6, 1]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
        {step === 'shock' || step === 'quests' || step === 'projection' || step === 'plan' ? <FeatureBackdrop reducedMotion={reducedMotion} /> : null}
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
        contentContainerStyle={[
          styles.content,
          scenePage && styles.contentBottom,
          CENTRED_PAGES.has(step) && styles.contentCentered,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Animated.View style={[styles.stage, step === 'hook' && styles.featureStage, { opacity: fade }]}>{body}</Animated.View>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hud: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  hudSpacer: { height: 44 },
  titleSwitch: { position: 'absolute', right: space.lg },
  content: { flexGrow: 1, justifyContent: 'flex-start', paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.lg },
  /** Under a scene, the answers sit low so the illustration keeps the top of the page. */
  contentBottom: { justifyContent: 'flex-end' },
  contentCentered: { justifyContent: 'center' },
  stage: { gap: space.lg },
  featureStage: { flex: 1, gap: space.lg },
  demo: { flex: 1, justifyContent: 'center' },
  dock: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.md },
  later: { ...type.label, textAlign: 'center', textDecorationLine: 'underline' },
  error: { ...type.caption, textAlign: 'center' },
  body: { ...type.body, fontSize: 16, lineHeight: 22 },
});
