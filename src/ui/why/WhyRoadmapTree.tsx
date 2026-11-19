import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import type { WhyStep } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { playCheckHaptic } from '../../services/feedback';
import { toggleWhyStep } from '../../services/whyService';
import type { IconName } from '../components/Button';
import { QuestCardGlow } from '../components/QuestCardGlow';
import { QuestIconGlyph } from '../components/QuestIconGlyph';
import { QuestIcon } from '../components/QuestJournalParts';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import type { ThemeColors } from '../theme/tokens';
import { questCard, rpgFont, space, type } from '../theme/tokens';

type NodeState = 'done' | 'current' | 'later';

const NODE = 52;
const HALO = 62;
const BADGE = 20;
const ROW = 100;
const ADD_ROW = 88;
const ADD_NODE = 40;
/** A step turning done lights its circle up softly instead of at once. */
const DONE_FADE_MS = 400;

interface Tone {
  line: string;
  edge: string;
  node: string;
}

function toneOf(state: NodeState, color: string, colors: ThemeColors): Tone {
  if (state === 'done') return { line: withAlpha(color, 0.95), edge: color, node: color };
  if (state === 'current') return { line: withAlpha(colors.detail, 0.95), edge: colors.detail, node: colors.detail };
  return {
    line: withAlpha(colors.textMuted, 0.3),
    edge: withAlpha(colors.textMuted, 0.45),
    node: withAlpha(colors.textMuted, 0.45),
  };
}

/** One half of the vertical rail: sits behind the circles, centered on the axis. */
function RailHalf({
  axisX,
  top,
  height,
  colors,
  thick,
  glow,
}: {
  axisX: number;
  top: number;
  height: number;
  colors: readonly [string, string];
  thick: number;
  glow: string;
}) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[...colors]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={{ position: 'absolute', left: axisX - thick / 2, top, width: thick, height, boxShadow: glow }}
    />
  );
}

function edgeBetween(a: NodeState, b: NodeState, color: string, colors: ThemeColors) {
  const from = toneOf(a, color, colors);
  const to = toneOf(b, color, colors);
  const lit = a !== 'later' && b !== 'later';
  return {
    from: from.line,
    to: to.line,
    mid: a === 'later' ? to.line : from.line,
    thick: a === 'later' && b === 'later' ? 1 : lit ? 2 : 1.5,
    glow: lit ? `0 0 7px ${withAlpha(b === 'current' ? colors.detail : color, 0.5)}` : 'none',
    spark: lit ? to.edge : withAlpha(colors.textMuted, 0.4),
  };
}

function Diamond({ axisX, top, color, size = 6 }: { axisX: number; top: number; color: string; size?: number }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: axisX - size / 2,
        top: top - size / 2,
        width: size,
        height: size,
        transform: [{ rotate: '45deg' }],
        backgroundColor: color,
      }}
    />
  );
}

function TreeRow({
  height,
  axisX,
  state,
  prev,
  next,
  color,
  node,
  children,
}: {
  height: number;
  axisX: number;
  state: NodeState;
  prev: NodeState | null;
  next: NodeState | null;
  color: string;
  node: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const half = height / 2;
  const up = prev ? edgeBetween(prev, state, color, colors) : null;
  const down = next ? edgeBetween(state, next, color, colors) : null;
  return (
    <View style={[styles.row, { height }]}>
      {up ? (
        <RailHalf axisX={axisX} top={0} height={half} colors={[up.mid, up.to]} thick={up.thick} glow={up.glow} />
      ) : null}
      {down ? (
        <>
          <RailHalf
            axisX={axisX}
            top={half}
            height={half}
            colors={[down.from, down.mid]}
            thick={down.thick}
            glow={down.glow}
          />
          <Diamond axisX={axisX} top={height} color={down.spark} />
        </>
      ) : null}
      <View style={{ width: axisX + HALO / 2 }}>
        <View style={{ marginLeft: axisX - HALO / 2, width: HALO, alignItems: 'center' }}>{node}</View>
      </View>
      <View style={styles.copyCol}>{children}</View>
    </View>
  );
}

function StepNode({
  step,
  state,
  color,
  onOpen,
  onToggle,
}: {
  step: WhyStep;
  state: NodeState;
  color: string;
  onOpen?: () => void;
  onToggle: () => void;
}) {
  const { colors } = useTheme();
  const done = state === 'done';
  const current = state === 'current';
  const glyph = (step.icon || 'flag-outline') as IconName;
  const lit = current ? colors.detail : color;
  const reduced = useReducedMotion();
  const [glow] = useState(() => new Animated.Value(done ? 1 : 0));

  useEffect(() => {
    if (reduced) {
      glow.setValue(done ? 1 : 0);
      return undefined;
    }
    const fade = Animated.timing(glow, { toValue: done ? 1 : 0, duration: DONE_FADE_MS, useNativeDriver: Platform.OS !== 'web' });
    fade.start();
    return () => fade.stop();
  }, [done, glow, reduced]);

  const toggle = () => {
    playCheckHaptic();
    playUiEffect(step.done ? 'button' : 'unlock');
    onToggle();
  };

  return (
    <View style={styles.halo}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.doneGlow,
          { backgroundColor: withAlpha(color, 0.2), boxShadow: `0 0 16px 2px ${withAlpha(color, 0.65)}`, opacity: glow },
        ]}
      />
      {current ? (
        <>
          <Diamond axisX={HALO / 2} top={0} color={colors.detail} size={8} />
          <Diamond axisX={HALO / 2} top={HALO} color={colors.detail} size={8} />
        </>
      ) : null}
      {current ? (
        <View pointerEvents="none" style={[styles.ring, { borderColor: withAlpha(colors.detail, 0.55) }]} />
      ) : null}
      {/* The quest card icon tile, round: done is lit, the current step glows, later steps stay dim. */}
      <Pressable
        onPress={() => {
          playUiEffect('button');
          onOpen?.();
        }}
        disabled={!onOpen}
        accessibilityRole={onOpen ? 'button' : undefined}
        accessibilityLabel={step.title}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <QuestIcon
          icon={glyph}
          color={lit}
          phase={done ? 'done' : current ? 'active' : 'idle'}
          flat
          colorMode="parts"
          glowWhenIdle={current}
          round
          size={NODE}
          renderGlyph={(_tone, size) => (
            <QuestIconGlyph
              icon={glyph}
              base="#FFFFFF"
              light={state === 'later' ? colors.textFaint : lit}
              effect="none"
              size={size}
            />
          )}
        />
      </Pressable>
      <Pressable
        onPress={toggle}
        hitSlop={8}
        accessibilityRole="checkbox"
        aria-checked={step.done}
        accessibilityLabel={en.monPourquoi.stepA11y(step.title, step.done)}
        style={[
          styles.badge,
          {
            backgroundColor: done ? color : colors.abyss,
            borderColor: done ? colors.abyss : withAlpha(colors.textMuted, 0.55),
          },
        ]}
      >
        <MaterialCommunityIcons name="check" size={11} color={done ? colors.abyss : withAlpha(colors.textMuted, 0.6)} />
      </Pressable>
    </View>
  );
}

function StepCopy({
  step,
  index,
  state,
  color,
  onOpen,
}: {
  step: WhyStep;
  index: number;
  state: NodeState;
  color: string;
  onOpen?: () => void;
}) {
  const { colors } = useTheme();
  const accent = state === 'done' ? color : state === 'current' ? colors.detail : colors.textFaint;
  const status =
    state === 'done'
      ? en.monPourquoi.stepStatusDone
      : state === 'current'
        ? en.monPourquoi.stepStatusCurrent
        : en.monPourquoi.stepStatusLater;

  // Same shell as a quest card: glowing frame in the step's color, lit on the left while open.
  return (
    <View style={styles.plateWrap}>
      <QuestCardGlow
        color={state === 'current' ? colors.detail : color}
        paint={colors}
        done={state === 'done'}
        effect="off"
        edge="left"
        strength={0.45}
      >
        <Pressable
          onPress={() => {
            playUiEffect('button');
            onOpen?.();
          }}
          disabled={!onOpen}
          accessibilityRole={onOpen ? 'button' : undefined}
          accessibilityLabel={step.title}
          style={({ pressed }) => [styles.plate, pressed && styles.pressed]}
        >
          <Text style={[styles.stepTitle, { color: colors.text }]} numberOfLines={2} ellipsizeMode="tail">
            {`${index + 1}. ${step.title}`}
          </Text>
          <Text style={[styles.status, { color: accent }]} numberOfLines={1}>
            {status}
          </Text>
        </Pressable>
      </QuestCardGlow>
    </View>
  );
}

/** Vertical skill-tree roadmap of an objective: opens a step, saves its check, adds a step. */
export function WhyRoadmapTree({
  objectiveId,
  steps,
  color,
}: {
  objectiveId: string;
  steps: readonly WhyStep[];
  color: string;
}) {
  const router = useRouter();
  const db = useDb();
  return (
    <WhyRoadmapTreeView
      steps={steps}
      color={color}
      onOpenStep={(id) => router.push({ pathname: '/mon-pourquoi/step/[id]', params: { id } } as Href)}
      onToggleStep={(step) => void toggleWhyStep(db, systemClock, step.id, !step.done)}
      onAddStep={() => router.push({ pathname: '/mon-pourquoi/step/new', params: { objectiveId } } as Href)}
    />
  );
}

/**
 * The tree itself, driven by props: one circle per step on a shared axis, texts on the right.
 * Without `onAddStep` there is no "Add step" row (onboarding demo).
 */
export function WhyRoadmapTreeView({
  steps,
  color,
  onOpenStep,
  onToggleStep,
  onAddStep,
}: {
  steps: readonly WhyStep[];
  color: string;
  onOpenStep?: (id: string) => void;
  onToggleStep: (step: WhyStep) => void;
  onAddStep?: () => void;
}) {
  const { colors } = useTheme();
  const axisX = HALO / 2;
  const atLimit = steps.length >= PRODUCT.why.maxStepsPerObjective;
  const currentId = steps.find((step) => !step.done)?.id ?? null;
  const states: NodeState[] = steps.map((step) => (step.done ? 'done' : step.id === currentId ? 'current' : 'later'));
  const lastState = states[states.length - 1] ?? null;

  const openNew = () => {
    playUiEffect('button');
    onAddStep?.();
  };
  const open = onOpenStep ? (id: string) => () => onOpenStep(id) : () => undefined;

  return (
    <View style={styles.tree}>
      {steps.map((step, index) => {
        const state = states[index] ?? 'later';
        const onOpen = open(step.id);
        return (
          <TreeRow
            key={step.id}
            height={ROW}
            axisX={axisX}
            state={state}
            prev={index === 0 ? null : (states[index - 1] ?? null)}
            next={states[index + 1] ?? (onAddStep ? 'later' : null)}
            color={color}
            node={<StepNode step={step} state={state} color={color} onOpen={onOpen} onToggle={() => onToggleStep(step)} />}
          >
            <StepCopy step={step} index={index} state={state} color={color} onOpen={onOpen} />
          </TreeRow>
        );
      })}
      {onAddStep ? (
        <TreeRow
          height={ADD_ROW}
          axisX={axisX}
          state="later"
          prev={lastState}
          next={null}
          color={color}
          node={
            <Pressable
              disabled={atLimit}
              onPress={openNew}
              accessibilityRole="button"
              accessibilityLabel={en.monPourquoi.addStep}
              style={({ pressed }) => [
                styles.addNode,
                { borderColor: withAlpha(colors.textMuted, atLimit ? 0.2 : 0.5), backgroundColor: colors.abyss },
                pressed && styles.pressed,
              ]}
            >
              <MaterialCommunityIcons name="plus" size={18} color={colors.textMuted} />
            </Pressable>
          }
        >
          {atLimit ? (
            <Text style={[styles.status, { color: colors.textFaint }]}>{en.monPourquoi.limitReached}</Text>
          ) : (
            <Pressable
              onPress={openNew}
              accessibilityRole="button"
              accessibilityLabel={en.monPourquoi.addStep}
              style={({ pressed }) => [
                styles.plate,
                { backgroundColor: withAlpha(colors.abyss, 0.62) },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.stepTitle, { color: colors.textMuted }]}>{en.monPourquoi.addStep}</Text>
              {steps.length === 0 ? (
                <Text style={[styles.status, { color: colors.textFaint }]}>{en.monPourquoi.addStepHint}</Text>
              ) : null}
            </Pressable>
          )}
        </TreeRow>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tree: { alignSelf: 'center', paddingVertical: space.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  copyCol: { justifyContent: 'center', paddingLeft: space.sm, maxWidth: 220 },
  halo: { width: HALO, height: HALO, alignItems: 'center', justifyContent: 'center' },
  doneGlow: {
    position: 'absolute',
    width: HALO,
    height: HALO,
    borderRadius: HALO / 2,
  },
  ring: {
    position: 'absolute',
    width: HALO,
    height: HALO,
    borderRadius: HALO / 2,
    borderWidth: 1,
  },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: {
    position: 'absolute',
    right: HALO - NODE - 2,
    bottom: HALO - NODE - 2,
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addNode: {
    width: ADD_NODE,
    height: ADD_NODE,
    borderRadius: ADD_NODE / 2,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateWrap: { alignSelf: 'flex-start', maxWidth: '100%', padding: questCard.shared.glowPad },
  plate: {
    paddingLeft: questCard.shared.padLeft,
    paddingRight: questCard.shared.padRight,
    paddingVertical: space.sm,
    gap: 2,
  },
  stepTitle: { ...type.body, fontFamily: rpgFont.hudMedium, fontWeight: '600' },
  status: { ...type.caption },
  pressed: { opacity: 0.84 },
});
