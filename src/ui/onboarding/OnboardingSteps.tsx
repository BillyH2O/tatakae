import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, LinearGradient as SvgGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { PRODUCT } from '../../config/product';
import {
  FIGHTS,
  FOES,
  MOMENTS,
  reminderTimeForMoment,
  screenDaysPerYear,
  trainingDayCount,
  weeklyMinutesFromPace,
  type FightId,
  type FoeId,
  type HeroClassId,
  type MomentId,
} from '../../domain/onboardingPlan';
import type { IsoWeekday } from '../../domain/types';
import { en, formatDurationCompact } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { BrandLogo } from '../components/BrandLogo';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { THEME_IDS, type ThemeId } from '../theme/palettes';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, touch, type } from '../theme/tokens';
import { DurationSlider } from './DurationSlider';
import { HoldSeal } from './HoldSeal';
import { CLASS_ICON, FIGHT_ICON, FOE_ICON, MOMENT_ICON, PLAN_ICON, SCREEN_ICON, whySuggestionIcon } from './onboardingIcons';
import { OnboardingTextField } from './OnboardingTextField';
import { OptionGrid, OptionList, OptionRow, OptionTile } from './OptionRow';
import { useStepTitleHidden } from './questionLayout';

const t = en.onboarding;
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Realms the run can start in: every theme (the player's current one is kept). */
export const ONBOARDING_REALMS: readonly ThemeId[] = THEME_IDS;
/** Domain names, as the rest of the app shows them. */
export const FIGHT_NAMES = Object.fromEntries(PRODUCT.categories.fixed.map((category) => [category.id, category.name])) as Record<
  FightId,
  string
>;

export function StepTitle({ children }: { children: string }) {
  const { colors } = useTheme();
  // A chat question: the guide has already asked it.
  if (useStepTitleHidden()) return null;
  return (
    <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
      {children}
    </Text>
  );
}

function StepNote({ children }: { children: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.note, { color: colors.textMuted }]}>{children}</Text>;
}

/** A quiet note led by a small glyph. */
function IconNote({ icon, children }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; children: string }) {
  const { colors, palette } = useTheme();
  return (
    <View style={styles.iconNote}>
      <MaterialCommunityIcons name={icon} size={18} color={palette.secondary} />
      <Text style={[styles.note, styles.iconNoteText, { color: colors.textMuted }]}>{children}</Text>
    </View>
  );
}

/** A few short serif lines under a title: the narration of the run. */
function StoryLines({ lines }: { lines: readonly string[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.lines}>
      {lines.map((line) => (
        <Text key={line} style={[styles.line, { color: colors.text }]}>
          {line}
        </Text>
      ))}
    </View>
  );
}

export function OracleStep() {
  return (
    <>
      <StepTitle>{t.oracle.title}</StepTitle>
      <StoryLines lines={t.oracle.lines} />
    </>
  );
}

export function NameStep({
  name,
  onChangeName,
  onSubmit,
}: {
  name: string;
  onChangeName: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <>
      <StepTitle>{t.hero.title}</StepTitle>
      <OnboardingTextField
        value={name}
        onChangeText={onChangeName}
        label={t.nameLabel}
        placeholder={t.namePlaceholder}
        autoFocus
        autoCapitalize="words"
        maxLength={PRODUCT.profile.maxNameLength}
        onSubmit={onSubmit}
        showCount
      />
      <StepNote>{t.hero.note}</StepNote>
    </>
  );
}

/** Game command menu row (pace and reminder): plain line, a cursor or a tick on the choice. */
function MenuRow({
  selected,
  label,
  detail,
  badge,
  multi,
  icon,
  onPress,
}: {
  selected: boolean;
  label: string;
  /** Small glyph before the label. */
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  detail?: string;
  /** Short accent tag after the detail, e.g. the recommended pace. */
  badge?: string;
  multi?: boolean;
  onPress: () => void;
}) {
  const { colors, palette } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('filterSmall');
        onPress();
      }}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      aria-checked={multi ? selected : undefined}
      aria-selected={multi ? undefined : selected}
      style={[styles.row, { borderBottomColor: withAlpha(colors.text, 0.18) }]}
    >
      <View style={styles.cursor}>
        {selected && !multi ? <MaterialCommunityIcons name="menu-right" size={30} color={palette.secondary} /> : null}
        {multi ? (
          <MaterialCommunityIcons
            name={selected ? 'rhombus' : 'rhombus-outline'}
            size={14}
            color={selected ? palette.secondary : withAlpha(colors.text, 0.45)}
          />
        ) : null}
      </View>
      {icon ? (
        <MaterialCommunityIcons
          name={icon}
          size={22}
          color={selected ? palette.secondary : colors.textMuted}
          style={styles.rowIcon}
        />
      ) : null}
      <Text style={[styles.rowLabel, { color: selected ? palette.secondary : colors.text }]}>{label}</Text>
      {detail || badge ? (
        <Text style={[styles.rowDetail, { color: colors.textMuted }]}>
          {detail}
          {badge ? <Text style={{ color: palette.detail }}>{detail ? `  ·  ${badge}` : badge}</Text> : null}
        </Text>
      ) : null}
    </Pressable>
  );
}

interface ChoiceOption<T extends string | number> {
  id: T;
  icon: ImageSource;
  label: string;
  detail?: string;
}

/** One answer per full-width row; a tap picks it. */
function SingleChoice<T extends string | number>({
  options,
  selected,
  onSelect,
}: {
  options: readonly ChoiceOption<T>[];
  selected: T | null;
  onSelect: (id: T) => void;
}) {
  return (
    <OptionList>
      {options.map((option) => (
        <OptionRow
          key={option.id}
          selected={selected === option.id}
          icon={option.icon}
          label={option.label}
          detail={option.detail}
          onPress={() => onSelect(option.id)}
        />
      ))}
    </OptionList>
  );
}

/** The eight domains of the app; several answers, up to `PRODUCT.onboarding.maxFights`. */
export function BattleStep({ fights, onToggle }: { fights: readonly FightId[]; onToggle: (id: FightId) => void }) {
  const { colors, palette } = useTheme();
  const max = PRODUCT.onboarding.maxFights;
  /** Full: the other tiles fade and the count lights up, so a tap that does nothing explains itself. */
  const full = fights.length >= max;
  return (
    <>
      <StepTitle>{t.battle.title}</StepTitle>
      <View style={styles.noteRow}>
        <Text style={[styles.note, styles.noteRowText, { color: colors.textMuted }]}>{t.battle.note(max)}</Text>
        <Text
          style={[styles.count, { color: full ? palette.secondary : colors.textMuted }]}
          accessibilityLiveRegion="polite"
          accessibilityLabel={t.battle.countA11y(fights.length, max)}
        >
          {`${fights.length}/${max}`}
        </Text>
      </View>
      <OptionGrid>
        {FIGHTS.map((id) => (
          <OptionTile
            key={id}
            disabled={full && !fights.includes(id)}
            selected={fights.includes(id)}
            icon={FIGHT_ICON[id]}
            label={FIGHT_NAMES[id]}
            onPress={() => onToggle(id)}
          />
        ))}
      </OptionGrid>
    </>
  );
}

export function FoeStep({ foe, onSelect }: { foe: FoeId | null; onSelect: (id: FoeId) => void }) {
  return (
    <>
      <StepTitle>{t.foe.title}</StepTitle>
      <SingleChoice
        options={FOES.map((id) => ({ id, icon: FOE_ICON[id], label: t.foe.options[id] }))}
        selected={foe}
        onSelect={onSelect}
      />
    </>
  );
}

export function MomentStep({ moment, onSelect }: { moment: MomentId | null; onSelect: (id: MomentId) => void }) {
  return (
    <>
      <StepTitle>{t.moment.title}</StepTitle>
      <SingleChoice
        options={MOMENTS.map((id) => ({
          id,
          icon: MOMENT_ICON[id],
          label: t.moment.options[id],
          detail: reminderTimeForMoment(id),
        }))}
        selected={moment}
        onSelect={onSelect}
      />
    </>
  );
}

export function WhyStep({ why, onChangeWhy }: { why: string; onChangeWhy: (value: string) => void }) {
  const { colors, palette } = useTheme();
  return (
    <>
      <StepTitle>{t.why.title}</StepTitle>
      <OnboardingTextField
        value={why}
        onChangeText={onChangeWhy}
        label={t.why.label}
        placeholder={t.why.placeholder}
        autoCapitalize="sentences"
        maxLength={PRODUCT.profile.maxWhySloganLength}
        multiline
      />
      <View style={styles.suggestions}>
        {t.why.suggestions.map((line, index) => {
          const picked = why.trim() === line;
          return (
            <Pressable
              key={line}
              onPress={() => {
                playUiEffect('filterSmall');
                onChangeWhy(line);
              }}
              accessibilityRole="button"
              style={[
                styles.suggestion,
                {
                  backgroundColor: withAlpha(picked ? palette.secondary : colors.night, picked ? 0.2 : 0.6),
                  borderColor: picked ? palette.secondary : withAlpha(colors.text, 0.14),
                },
              ]}
            >
              <Image source={whySuggestionIcon(index)} style={styles.suggestionIcon} contentFit="contain" />
              <Text style={[styles.suggestionText, { color: picked ? colors.text : colors.textMuted }]}>{line}</Text>
            </Pressable>
          );
        })}
      </View>
      <StepNote>{t.why.note}</StepNote>
    </>
  );
}

/** Daily focus goal, picked on the gauge. Rest days keep their default. */
export function PaceStep({ paceMin, onChangePace }: { paceMin: number; onChangePace: (minutes: number) => void }) {
  const { minMin, maxMin, stepMin } = PRODUCT.onboarding.pace;
  return (
    <>
      <StepTitle>{t.pace.title}</StepTitle>
      <DurationSlider value={paceMin} onChange={onChangePace} minMin={minMin} maxMin={maxMin} stepMin={stepMin} label={t.pace.label} />
    </>
  );
}

/** Daily screen time, as the player estimates it (what it adds up to is shown on the class reveal). */
export function ScreenStep({ screenMin, onChange }: { screenMin: number; onChange: (minutes: number) => void }) {
  const { minMin, maxMin, stepMin } = PRODUCT.onboarding.screenTime;
  return (
    <>
      <StepTitle>{t.screen.title}</StepTitle>
      <StepNote>{t.screen.note}</StepNote>
      <DurationSlider value={screenMin} onChange={onChange} minMin={minMin} maxMin={maxMin} stepMin={stepMin} label={t.screen.label} />
    </>
  );
}

/** "Building your plan": the crest, then each line ticks off as the save goes through. */
const NATIVE_DRIVER = Platform.OS !== 'web';
/** One pass of the light running along the forge bar. */
const FORGE_SHEEN_MS = 1300;
const FORGE_SHEEN_WIDTH = 72;

/**
 * Forge bar: it glides without a stop from one checklist line to the next (each leg lasts `stepMs`,
 * the same beat as the ticks), under a light that keeps running, so the wait reads as work done
 * instead of three jumps. Slides a full-width fill rather than growing a width, so it runs on the
 * native driver.
 */
function ForgeBar({ done, total, stepMs, paused, reducedMotion }: {
  done: number;
  total: number;
  stepMs: number;
  paused: boolean;
  reducedMotion: boolean;
}) {
  const { colors, palette } = useTheme();
  const [width, setWidth] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));
  const [sheen] = useState(() => new Animated.Value(0));
  const reached = Math.min(done, total) / total;
  // Heads for the end of the line being worked on, so it is already moving before the next tick.
  const target = Math.min(1, (Math.min(done, total) + 1) / total);

  useEffect(() => {
    if (done === 0) progress.setValue(0);
    if (reducedMotion) {
      progress.setValue(reached);
      return;
    }
    if (paused) {
      progress.stopAnimation();
      return;
    }
    const run = Animated.timing(progress, {
      toValue: target,
      duration: stepMs,
      easing: Easing.linear,
      useNativeDriver: NATIVE_DRIVER,
    });
    run.start();
    return () => run.stop();
  }, [done, target, reached, stepMs, paused, reducedMotion, progress]);

  useEffect(() => {
    if (reducedMotion || paused) return;
    sheen.setValue(0);
    const loop = Animated.loop(
      Animated.timing(sheen, { toValue: 1, duration: FORGE_SHEEN_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
    );
    loop.start();
    return () => loop.stop();
  }, [sheen, reducedMotion, paused]);

  const slide = progress.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] });
  const sweep = sheen.interpolate({ inputRange: [0, 1], outputRange: [-FORGE_SHEEN_WIDTH, width] });
  return (
    <View
      style={[styles.forgeTrack, { backgroundColor: withAlpha(colors.text, 0.12), borderColor: withAlpha(palette.secondary, 0.35) }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: Math.min(done, total) }}
    >
      {width > 0 ? (
        <Animated.View style={[styles.forgeFill, { transform: [{ translateX: slide }] }]}>
          <LinearGradient
            colors={[palette.primary, palette.secondary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          {reducedMotion ? null : (
            <Animated.View style={[styles.forgeSheen, { transform: [{ translateX: sweep }] }]}>
              <LinearGradient
                colors={[withAlpha('#FFFFFF', 0), withAlpha('#FFFFFF', 0.55), withAlpha('#FFFFFF', 0)]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          )}
        </Animated.View>
      ) : null}
    </View>
  );
}

export function ForgingStep({
  done,
  error,
  stepMs,
  reducedMotion,
}: {
  done: number;
  error: string | null;
  /** Time between two checklist ticks; the bar takes exactly that long per line. */
  stepMs: number;
  reducedMotion: boolean;
}) {
  const { colors, palette } = useTheme();
  const total = t.forging.steps.length;
  return (
    <View style={styles.forging}>
      <BrandLogo size={96} />
      <StepTitle>{t.forging.title}</StepTitle>
      <View style={[styles.forgeGlow, { boxShadow: `0 0 16px ${withAlpha(palette.secondary, 0.45)}` }]}>
        <ForgeBar done={done} total={total} stepMs={stepMs} paused={error !== null} reducedMotion={reducedMotion} />
      </View>
      <View style={styles.forgeSteps}>
        {t.forging.steps.map((label, index) => {
          const ticked = index < done;
          return (
            <View key={label} style={styles.forgeRow}>
              <MaterialCommunityIcons
                name={ticked ? 'check-circle' : 'circle-outline'}
                size={18}
                color={ticked ? palette.secondary : withAlpha(colors.text, 0.35)}
              />
              <Text style={[styles.forgeLabel, { color: ticked ? colors.text : colors.textMuted }]}>{label}</Text>
            </View>
          );
        })}
      </View>
      {error ? <Text style={[styles.note, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

/** One answer read back as a stat: a painted icon, a short label, the value on the right. */
function ClassStat({ icon, label, value }: { icon: ImageSource; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { borderBottomColor: withAlpha(colors.text, 0.12) }]}>
      <Image source={icon} style={styles.statIcon} contentFit="contain" />
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function ClassStep({
  heroClass,
  foe,
  screenMin,
  moment,
}: {
  heroClass: HeroClassId;
  foe: FoeId | null;
  /** Daily screen time the player gave, in minutes. */
  screenMin: number;
  moment: MomentId | null;
}) {
  const { colors, palette } = useTheme();
  return (
    <>
      <View style={styles.classHead}>
        <View style={[styles.classCrest, { boxShadow: `0 0 40px 6px ${withAlpha(palette.secondary, 0.3)}` }]}>
          <Image source={CLASS_ICON[heroClass]} style={styles.classIcon} contentFit="contain" />
        </View>
        <Text style={[styles.classIntro, { color: colors.textMuted }]}>{t.heroClass.intro}</Text>
        <StepTitle>{t.heroClass.title[heroClass]}</StepTitle>
        <Text style={[styles.classLine, { color: palette.secondary }]}>{t.heroClass.line[heroClass]}</Text>
      </View>
      <View>
        {foe ? <ClassStat icon={FOE_ICON[foe]} label={t.heroClass.stats.foe} value={t.foe.options[foe]} /> : null}
        <ClassStat
          icon={SCREEN_ICON}
          label={t.heroClass.stats.screen}
          value={t.heroClass.screenValue(screenDaysPerYear(screenMin))}
        />
        {moment ? (
          <ClassStat
            icon={MOMENT_ICON[moment]}
            label={t.heroClass.stats.moment}
            value={`${t.moment.options[moment]} · ${reminderTimeForMoment(moment)}`}
          />
        ) : null}
      </View>
    </>
  );
}

/** Seven bars: the planned minutes of each weekday, rest days left as a stub. */
function WeekBars({ paceMin, restDays }: { paceMin: number; restDays: readonly IsoWeekday[] }) {
  const { colors, palette } = useTheme();
  const width = 320;
  const height = 120;
  const slot = width / 7;
  const barW = slot * 0.56;
  const top = 22;
  const base = height - 22;
  return (
    <Svg
      width="100%"
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      accessibilityLabel={t.plan.chartA11y(paceMin, trainingDayCount(restDays))}
    >
      <Defs>
        <SvgGradient id="weekBar" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={palette.secondary} stopOpacity={1} />
          <Stop offset="1" stopColor={palette.primary} stopOpacity={0.85} />
        </SvgGradient>
      </Defs>
      {WEEKDAYS.map((weekday, index) => {
        const rest = restDays.includes(weekday);
        const x = index * slot + (slot - barW) / 2;
        const barTop = rest ? base - 6 : top;
        const label = (en.weekdays.short[weekday - 1] ?? '').charAt(0);
        return (
          <G key={weekday}>
            <Rect
              x={x}
              y={barTop}
              width={barW}
              height={base - barTop}
              rx={6}
              fill={rest ? withAlpha(colors.text, 0.16) : 'url(#weekBar)'}
            />
            <SvgText
              x={x + barW / 2}
              y={barTop - 6}
              fontSize={11}
              fontFamily={font.bodyMedium}
              fill={rest ? colors.textFaint : colors.text}
              textAnchor="middle"
            >
              {rest ? t.plan.rest : `${paceMin}′`}
            </SvgText>
            <SvgText x={x + barW / 2} y={height - 4} fontSize={12} fontFamily={font.bodyMedium} fill={colors.textMuted} textAnchor="middle">
              {label}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

function Figure({ icon, value, label }: { icon: ImageSource; value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.figure}>
      <Text style={[styles.figureValue, { color: colors.figure }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <View style={styles.figureCaption}>
        <Image source={icon} style={styles.figureIcon} contentFit="contain" />
        <Text style={[styles.figureLabel, { color: colors.textMuted }]}>{label}</Text>
      </View>
    </View>
  );
}

export function PlanStep({ paceMin, restDays, spanMin }: { paceMin: number; restDays: readonly IsoWeekday[]; spanMin: number }) {
  const { colors } = useTheme();
  const line = withAlpha(colors.text, 0.14);
  return (
    <>
      <StepTitle>{t.plan.title}</StepTitle>
      <View style={[styles.chartPanel, { backgroundColor: withAlpha(colors.night, 0.7), borderColor: line }]}>
        <WeekBars paceMin={paceMin} restDays={restDays} />
      </View>
      <View style={styles.figureGrid}>
        <Figure icon={PLAN_ICON.perDay} value={t.minutes(paceMin)} label={t.plan.perDay} />
        <Figure icon={PLAN_ICON.days} value={String(trainingDayCount(restDays))} label={t.plan.days} />
        <Figure icon={PLAN_ICON.session} value={t.minutes(spanMin)} label={t.plan.session} />
        <Figure icon={PLAN_ICON.weekly} value={formatDurationCompact(weeklyMinutesFromPace(paceMin, restDays) * 60)} label={t.plan.weekly} />
      </View>
      <StepNote>{t.plan.note}</StepNote>
    </>
  );
}

/** One line of a checklist: a glyph in the realm's accent, then the text. */
function CheckLine({ icon, children }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; children: string }) {
  const { colors, palette } = useTheme();
  return (
    <View style={[styles.suggestion, { backgroundColor: withAlpha(colors.night, 0.6), borderColor: withAlpha(colors.text, 0.14) }]}>
      <MaterialCommunityIcons name={icon} size={22} color={palette.secondary} />
      <Text style={[styles.suggestionText, { color: colors.text }]}>{children}</Text>
    </View>
  );
}

/** Screen Time / usage access: what it is for, asked before the event. */
export function AccessStep({ status }: { status: 'ask' | 'granted' | 'unavailable' }) {
  return (
    <>
      <StepTitle>{t.access.title}</StepTitle>
      <StoryLines lines={t.access.lines} />
      <View style={styles.suggestions}>
        <CheckLine icon="cellphone-check">{t.access.points.measure}</CheckLine>
        <CheckLine icon="shield-lock-outline">{t.access.points.block}</CheckLine>
        <CheckLine icon="lock-outline">{t.access.points.private}</CheckLine>
      </View>
      {status === 'granted' ? <IconNote icon="check-circle">{t.access.granted}</IconNote> : null}
      {status === 'unavailable' ? <IconNote icon="information-outline">{t.access.unavailable}</IconNote> : null}
    </>
  );
}

/** The Winter Arc event: every daily habit of the period, then "Join the quest" in the dock. */
export function WinterArcStep({ quests, notLive }: { quests: readonly { id: string; title: string; icon: string }[]; notLive: boolean }) {
  const { colors, palette } = useTheme();
  return (
    <>
      <View style={styles.eventHead}>
        <Text style={[styles.eventBadge, { color: palette.secondary, borderColor: withAlpha(palette.secondary, 0.6) }]}>
          {t.winterArc.badge}
        </Text>
        <StepTitle>{t.winterArc.title}</StepTitle>
        <Text style={[styles.note, { color: colors.textMuted }]}>{t.winterArc.line}</Text>
      </View>
      <Text style={[styles.figureLabel, { color: colors.textMuted }]}>{t.winterArc.habitsTitle}</Text>
      <View style={styles.suggestions}>
        {quests.map((quest) => (
          <CheckLine key={quest.id} icon={quest.icon as keyof typeof MaterialCommunityIcons.glyphMap}>
            {quest.title}
          </CheckLine>
        ))}
      </View>
      {notLive ? <IconNote icon="calendar-clock">{t.winterArc.notLive}</IconNote> : null}
    </>
  );
}

function joinFights(fights: readonly FightId[]): string {
  const words = fights.map((id) => t.battle.options[id].inline);
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} ${t.vow.and} ${words[words.length - 1]}`;
}

export function VowStep({
  name,
  paceMin,
  restDays,
  fights,
  sealed,
  onSeal,
}: {
  name: string;
  paceMin: number;
  restDays: readonly IsoWeekday[];
  fights: readonly FightId[];
  sealed: boolean;
  onSeal: () => void;
}) {
  const { colors } = useTheme();
  return (
    <>
      <StepTitle>{t.vow.title}</StepTitle>
      <View style={styles.vow}>
        <Text style={[styles.vowText, { color: colors.text }]}>{t.vow.text(name, paceMin, trainingDayCount(restDays))}</Text>
        {fights.length > 0 ? (
          <Text style={[styles.vowText, { color: colors.text }]}>{t.vow.fights(joinFights(fights))}</Text>
        ) : null}
        <Text style={[styles.vowText, { color: colors.text }]}>{t.vow.close}</Text>
      </View>
      <HoldSeal sealed={sealed} onSeal={onSeal} />
    </>
  );
}

export function FirstQuestStep({
  questTitle,
  onChangeQuestTitle,
  spanMin,
  reminderTime,
  reminderOn,
  onToggleReminder,
}: {
  questTitle: string;
  onChangeQuestTitle: (value: string) => void;
  spanMin: number;
  reminderTime: string | null;
  reminderOn: boolean;
  onToggleReminder: () => void;
}) {
  return (
    <>
      <StepTitle>{t.firstQuest.title}</StepTitle>
      <OnboardingTextField
        value={questTitle}
        onChangeText={onChangeQuestTitle}
        label={t.firstQuest.questLabel}
        maxLength={PRODUCT.habits.maxTitleLength}
      />
      <IconNote icon="timer-outline">{t.firstQuest.schedule(spanMin)}</IconNote>
      {reminderTime ? (
        <MenuRow
          multi
          selected={reminderOn}
          icon="bell-outline"
          label={t.firstQuest.reminder(reminderTime)}
          onPress={onToggleReminder}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.title, fontSize: 34, lineHeight: 38 },
  lines: { gap: space.xs },
  line: { fontFamily: font.titleMedium, fontSize: 24, lineHeight: 30 },
  note: { ...type.body, fontSize: 15 },
  iconNote: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  noteRowText: { flex: 1 },
  count: { fontFamily: font.bodyMedium, fontSize: 15, fontVariant: ['tabular-nums'] },
  iconNoteText: { flex: 1 },
  rowIcon: { marginRight: space.sm },
  pressed: { opacity: 0.8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cursor: { width: 30, marginLeft: -8, alignItems: 'center' },
  rowLabel: { fontFamily: font.title, fontSize: 23, lineHeight: 28, flex: 1 },
  rowDetail: { ...type.body, fontSize: 15 },
  days: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  day: {
    width: touch.min,
    height: touch.min,
    borderWidth: 1,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: { fontFamily: font.bodyMedium, fontSize: 16 },
  suggestions: { gap: space.sm },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: touch.min,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  suggestionIcon: { width: 24, height: 24 },
  suggestionText: { fontFamily: font.titleMedium, fontSize: 18, lineHeight: 23, flex: 1 },
  forging: { alignItems: 'center', gap: space.lg, paddingBottom: space.xl * 2 },
  forgeGlow: { alignSelf: 'stretch', borderRadius: 5 },
  forgeTrack: { height: 10, borderRadius: 5, borderWidth: 1, overflow: 'hidden' },
  forgeFill: { ...StyleSheet.absoluteFill, borderRadius: 5, overflow: 'hidden' },
  forgeSheen: { position: 'absolute', top: 0, bottom: 0, left: 0, width: FORGE_SHEEN_WIDTH },
  forgeSteps: { alignSelf: 'stretch', gap: space.sm },
  forgeRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  forgeLabel: { ...type.body, fontSize: 16 },
  classHead: { alignItems: 'center', gap: space.xs },
  classCrest: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  classIcon: { width: 80, height: 80 },
  classIntro: { ...type.label, fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase' },
  classLine: { fontFamily: font.titleMedium, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statIcon: { width: 24, height: 24 },
  statLabel: { ...type.body, fontSize: 15 },
  statValue: { flex: 1, textAlign: 'right', fontFamily: font.bodyMedium, fontSize: 16 },
  chartPanel: { borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.sm, paddingTop: space.sm, paddingBottom: space.xs },
  figureGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
  figure: { width: '50%', gap: 2 },
  figureValue: { fontFamily: font.title, fontSize: 32, lineHeight: 38 },
  figureCaption: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  figureIcon: { width: 18, height: 18 },
  figureLabel: { ...type.label, fontSize: 13 },
  eventHead: { gap: space.xs },
  eventBadge: {
    alignSelf: 'flex-start',
    ...type.label,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  vow: { gap: space.sm },
  vowText: { fontFamily: font.titleMedium, fontSize: 22, lineHeight: 29, fontStyle: 'italic' },
});
