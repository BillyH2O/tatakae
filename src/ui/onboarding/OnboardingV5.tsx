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
import { preparationQuests } from '../../domain/onboardingV5';
import type { PremiumPlanId } from '../../domain/premium';
import type { IsoWeekday } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { getBlockerProvider, requestBlockerPermission } from '../../services/blockerService';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { holdOnboardingRun, releaseOnboardingRun } from '../../services/onboardingRun';
import { startSystemBoot } from '../boot/systemBoot';
import { forgeOnboardingV2 } from '../../services/onboardingV2Service';
import { isStoreOpen, purchasePlan, restorePurchases, type PurchaseResult } from '../../services/purchaseService';
import { playUiEffect } from '../audio/playUiEffect';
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
import { BattleStep, FoeStep, NameStep } from './OnboardingSteps';
import { FirstFightStep } from './OnboardingV2';
import { BattleRadar } from './OnboardingV3';
import { OnboardingVersionSwitch } from './OnboardingVersionMenu';
import { StepTitleHiddenContext } from './questionLayout';
import { StageHud } from './StageHud';
import { TrialOffer } from './TrialOffer';
import { CallStep, DailyQuestStep, LevelUpStep, StatusStep } from './v5/SystemSteps';
import { OrnatePlate } from './v5/SystemUi';

const t5 = en.onboardingV5;
const t2 = en.onboardingV2;
const tc = en.onboarding;
const V2 = PRODUCT.onboarding.v2;

/**
 * The System run. A System window chooses the player (two buttons, both Accept), registers them in
 * three quick answers over the run's art (name, the stats they train, their weakness), shows their
 * status (a sealed rank, level 0, class, weakness, where training leads; the save is written
 * here), then their first daily quest. Ticking one quest, right now, awakens them: level 0 → 1,
 * rank E. Then the Legend Pass (skipped while the store is closed) and a real first fight. Every
 * window wears the holographic buttons' frame and gems, on the realm's own art and night.
 */
const STAGES = ['call', 'name', 'battle', 'foe', 'status', 'daily', 'levelUp', 'pass', 'firstFight'] as const;
type Stage = (typeof STAGES)[number];
type Step = 'title' | Stage;

const REGISTRATION: Partial<Record<Step, number>> = { name: 1, battle: 2, foe: 3 };
const REGISTRATION_TOTAL = 3;
const SINGLE_PICK: ReadonlySet<Step> = new Set<Step>(['foe']);
const SCENE_PAGES: ReadonlySet<Step> = new Set<Step>(['name', 'battle', 'foe']);
const WALLPAPER_PAGES: ReadonlySet<Step> = new Set<Step>(['call', 'levelUp', 'pass', 'firstFight']);
/** Pages that open in the middle of the screen: a single window or moment. */
const CENTRED_PAGES: ReadonlySet<Step> = new Set<Step>(['status', 'daily']);
/** Past the awakening there is no way back. */
const ONE_WAY: ReadonlySet<Step> = new Set<Step>(['title', 'levelUp', 'pass', 'firstFight']);
const PICK_PAUSE_MS = 280;
/** The tick lights up before the awakening takes the page. */
const AWAKEN_PAUSE_MS = 900;
const BATTLE_RADAR_MAX = 140;

export default function OnboardingV5Screen() {
  const db = useDb();
  const router = useRouter();
  const { colors, palette, themeId: realm } = useTheme();
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1';
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const canSwitch = useIsAdmin() === true || preview || __DEV__;
  const storeOpen = isStoreOpen();

  const [step, setStep] = useState<Step>('title');
  const [name, setName] = useState('');
  const [fights, setFights] = useState<readonly FightId[]>([]);
  const [foe, setFoe] = useState<FoeId | null>(null);
  const restDays: readonly IsoWeekday[] = DEFAULT_REST_DAYS;
  const [questIds, setQuestIds] = useState<readonly string[]>([]);
  const [saved, setSaved] = useState(false);
  const [access, setAccess] = useState<'ask' | 'granted' | 'unavailable'>('unavailable');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [advance, setAdvance] = useState<{ from: Stage; delay: number } | null>(null);
  const [fade] = useState(() => new Animated.Value(1));
  const scrollRef = useRef<ScrollViewInstance>(null);

  const stages = useMemo<readonly Stage[]>(() => (storeOpen ? STAGES : STAGES.filter((stage) => stage !== 'pass')), [storeOpen]);
  const trimmedName = name.trim();
  const nameOk = trimmedName.length >= 1 && trimmedName.length <= PRODUCT.profile.maxNameLength;
  const pace = V2.recommendedPaceMin;
  const stageIndex = stages.indexOf(step as Stage);
  const canGoBack = !ONE_WAY.has(step);
  const quests = useMemo<StarterQuestDraft[]>(() => starterQuestDrafts(fights, restDays, (id) => tc.battle.options[id].quest), [fights, restDays]);
  const preparation = useMemo(
    () => preparationQuests(fights, { now: t5.daily.now, focus: t5.daily.focus, fight: (id) => tc.battle.options[id].quest }),
    [fights],
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (reducedMotion) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [step, fade, reducedMotion]);

  const nextStage = (from: Stage): Step => stages[stages.indexOf(from) + 1] ?? 'firstFight';
  const goTo = (next: Step) => {
    setAdvance(null);
    setError(null);
    setStep(next);
  };
  const previous = (): Step => (stageIndex <= 0 ? 'title' : (stages[stageIndex - 1] ?? 'title'));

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
      setAdvance({ from: step as Stage, delay: reducedMotion ? 0 : PICK_PAUSE_MS });
    };

  const exitPreview = () => router.replace('/playground' as Href);

  /** Writes the profile, the goals and one daily quest per domain (replacing them on a second save). */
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
      setSaved(true);
    } catch (e) {
      releaseOnboardingRun();
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  // Saved each time the status opens (the answers may have changed on the way back).
  const saveStarted = useRef(false);
  useEffect(() => {
    if (step !== 'status') {
      saveStarted.current = false;
      return;
    }
    if (saveStarted.current) return;
    saveStarted.current = true;
    void save();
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
          onStart={() => goTo('call')}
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
      case 'call':
      case 'foe':
      case 'daily':
      case 'pass':
        // The window carries its own buttons, or the page moves on by itself.
        return null;
      case 'name':
        return { ...next, disabled: !nameOk };
      case 'battle':
        return { ...next, label: tc.launcher.confirm, disabled: fights.length === 0 };
      case 'status':
        return error
          ? { label: t5.status.retry, disabled: false, onPress: () => void save() }
          : { ...next, label: t5.status.cta, disabled: !saved };
      case 'levelUp':
        return { ...next, label: t5.levelUp.cta };
      case 'firstFight':
        return { label: t2.firstFight.start, disabled: false, onPress: () => void startFirstFight() };
    }
  })();
  const later = step === 'firstFight' ? { label: t2.firstFight.later, onPress: leaveToHome } : null;

  const registration = REGISTRATION[step];
  const registrationHeader = (title: string) => (
    <View style={styles.registration}>
      <OrnatePlate label={t5.registration.plate(registration ?? 1, REGISTRATION_TOTAL)} align="left" />
      <Text style={[styles.question, { color: colors.text, textShadowColor: withAlpha(colors.abyss, 0.9) }]} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );

  const body = (() => {
    switch (step) {
      case 'call':
        return (
          <CallStep
            reducedMotion={reducedMotion}
            onAccept={() => {
              playUiEffect('confirm');
              goTo(nextStage('call'));
            }}
          />
        );
      case 'name':
        return (
          <>
            {registrationHeader(t5.registration.name)}
            <StepTitleHiddenContext.Provider value>
              <NameStep
                name={name}
                onChangeName={setName}
                onSubmit={() => {
                  if (nameOk) goTo(nextStage('name'));
                }}
              />
            </StepTitleHiddenContext.Provider>
          </>
        );
      case 'battle':
        return (
          <>
            {registrationHeader(t5.registration.battle)}
            <BattleRadar fights={fights} restDays={restDays} size={Math.min(BATTLE_RADAR_MAX, width - space.xl * 4)} />
            <StepTitleHiddenContext.Provider value>
              <BattleStep fights={fights} onToggle={(id) => setFights((list) => toggleFight(list, id))} />
            </StepTitleHiddenContext.Provider>
          </>
        );
      case 'foe':
        return (
          <>
            {registrationHeader(t5.registration.foe)}
            <StepTitleHiddenContext.Provider value>
              <FoeStep foe={foe} onSelect={pickAndGo(setFoe)} />
            </StepTitleHiddenContext.Provider>
          </>
        );
      case 'status':
        return (
          <StatusStep
            name={trimmedName}
            heroClass={heroClassForFights(fights)}
            foe={foe}
            fights={fights}
            restDays={restDays}
            saved={saved}
            error={error}
            reducedMotion={reducedMotion}
          />
        );
      case 'daily':
        return (
          <DailyQuestStep
            quests={preparation}
            reducedMotion={reducedMotion}
            onCompleted={() => setAdvance({ from: 'daily', delay: reducedMotion ? 0 : AWAKEN_PAUSE_MS })}
          />
        );
      case 'levelUp':
        return <LevelUpStep passUnlocked={storeOpen} reducedMotion={reducedMotion} />;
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
  const fullPage = step === 'call' || step === 'levelUp';

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.abyss }]} pointerEvents="none">
        {art?.kind === 'scene' ? (
          <>
            <Image source={art.source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={reducedMotion ? 0 : 200} />
            <LinearGradient
              colors={
                // The domains page holds more: its title sits high, over the art, so the art is veiled sooner.
                step === 'battle'
                  ? [withAlpha(colors.abyss, 0.55), withAlpha(colors.abyss, 0.35), withAlpha(colors.abyss, 0.72), withAlpha(colors.abyss, 0.94), colors.abyss]
                  : [withAlpha(colors.abyss, 0.5), withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0.12), withAlpha(colors.abyss, 0.9), colors.abyss]
              }
              locations={step === 'battle' ? [0, 0.1, 0.22, 0.45, 0.62] : [0, 0.14, 0.32, 0.55, 0.72]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
        {WALLPAPER_PAGES.has(step) ? (
          <>
            <Image source={wallpaperForTheme(realm)} style={StyleSheet.absoluteFill} contentFit="cover" transition={reducedMotion ? 0 : 200} />
            <LinearGradient
              colors={
                // The awakening sets its words over the middle of the art: a deeper veil there.
                step === 'levelUp'
                  ? [withAlpha(colors.abyss, 0.88), withAlpha(colors.abyss, 0.74), withAlpha(colors.abyss, 0.8), withAlpha(colors.abyss, 0.97)]
                  : [withAlpha(colors.abyss, 0.86), withAlpha(colors.abyss, 0.62), withAlpha(colors.abyss, 0.66), withAlpha(colors.abyss, 0.96)]
              }
              locations={[0, 0.3, 0.65, 1]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
        {step === 'status' || step === 'daily' ? <FeatureBackdrop reducedMotion={reducedMotion} /> : null}
      </View>

      <View style={[styles.hud, { paddingTop: insets.top + space.sm }]}>
        <StageHud
          stage={stageIndex + 1}
          total={stages.length}
          onBack={canGoBack ? () => goTo(previous()) : undefined}
          trailing={canSwitch ? <OnboardingVersionSwitch /> : undefined}
        />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.content, scenePage && styles.contentBottom, CENTRED_PAGES.has(step) && styles.contentCentered]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Animated.View style={[styles.stage, fullPage && styles.fullStage, { opacity: fade }]}>{body}</Animated.View>
        {!primary ? <View style={{ height: insets.bottom + space.lg }} /> : null}
      </ScrollView>

      {singlePick ? null : primary ? (
        <View style={[styles.dock, { paddingBottom: insets.bottom + space.lg }]}>
          {error && step !== 'status' ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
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
  titleSwitch: { position: 'absolute', right: space.lg },
  content: { flexGrow: 1, justifyContent: 'flex-start', paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.lg },
  contentBottom: { justifyContent: 'flex-end' },
  contentCentered: { justifyContent: 'center', paddingHorizontal: space.lg },
  stage: { gap: space.lg },
  fullStage: { flex: 1 },
  registration: { gap: space.sm },
  question: { fontFamily: font.title, fontSize: 32, lineHeight: 37, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 10 },
  dock: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.md },
  later: { ...type.label, textAlign: 'center', textDecorationLine: 'underline' },
  error: { ...type.caption, textAlign: 'center' },
});
