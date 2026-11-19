import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, type HostInstance, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getProfile } from '../../db/repositories';
import { useQuery } from '../../hooks/useQuery';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { BrandLogo } from '../components/BrandLogo';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { mixHex, withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, touch, type } from '../theme/tokens';
import { getTourAnchor, type TourAnchorId } from './tourAnchors';
import { useTutorial } from './useTutorial';

const t = en.tour;

interface TourStep {
  key: string;
  anchor: TourAnchorId | null;
  title: string;
  body: string;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Room left around the spotlighted block, and between it and the dialog. */
const HOLE_PAD = 6;
const GAP = 14;
/** How long to wait for an anchor to appear (Home lays out after its data loads). */
const FIND_TRIES = 25;
const FIND_EVERY_MS = 120;

function stepsFor(name: string): readonly TourStep[] {
  return [
    { key: 'intro', anchor: null, title: t.intro.title(name), body: t.intro.body },
    { key: 'hud', anchor: 'hud', ...t.hud },
    { key: 'quest', anchor: 'quest', ...t.quest },
    { key: 'tabs', anchor: 'tabs', ...t.tabs },
    // Last on purpose: its button opens Training, so the tour ends on the first session.
    { key: 'start', anchor: 'start', ...t.start },
  ];
}

/** Shown on Home while the tutorial is pending (first launch after onboarding, or replayed). */
export function GuidedTour() {
  const pathname = usePathname();
  const { pending, finish } = useTutorial();
  const router = useRouter();
  const profile = useQuery(['profile'], getProfile).data;
  if (!pending || pathname !== '/' || !profile) return null;
  return (
    <TourOverlay
      name={profile.displayName || en.header.defaultName}
      onSkip={finish}
      onDone={() => {
        finish();
        router.push('/training');
      }}
    />
  );
}

/**
 * Dims Home, cuts a lit window around one element at a time and explains it in a game dialog box.
 * Taps outside the dialog are swallowed so the player cannot wander off mid-tour.
 */
function TourOverlay({ name, onSkip, onDone }: { name: string; onSkip: () => void; onDone: () => void }) {
  const { colors, palette } = useTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const steps = stepsFor(name);
  const [index, setIndex] = useState(0);
  /** Where the current step's element sits; `rect` is null when there is nothing to point at. */
  const [measured, setMeasured] = useState<{ index: number; rect: Rect | null } | null>(null);
  const ready = measured?.index === index;
  const rect = ready ? measured.rect : null;
  const [fade] = useState(() => new Animated.Value(0));
  const rootRef = useRef<HostInstance>(null);
  const step = steps[index] ?? steps[0]!;
  const last = index === steps.length - 1;

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let tries = 0;

    const show = (next: Rect | null) => {
      if (cancelled) return;
      setMeasured({ index, rect: next });
    };

    const find = () => {
      if (!step.anchor) {
        show(null);
        return;
      }
      const node = getTourAnchor(step.anchor);
      const root = rootRef.current;
      const retry = () => {
        tries += 1;
        if (tries >= FIND_TRIES) show(null);
        else timer = setTimeout(find, FIND_EVERY_MS);
      };
      if (!node || !root) {
        retry();
        return;
      }
      root.measureInWindow((ox, oy) => {
        node.measureInWindow((x, y, width, height) => {
          if (cancelled) return;
          if (width <= 0 || height <= 0) retry();
          else show({ x: x - ox, y: y - oy, width, height });
        });
      });
    };

    // Home may still be fading in on the first step: give it a frame before measuring.
    timer = setTimeout(find, index === 0 ? 300 : 0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [index, step.anchor, screen.width, screen.height]);

  useEffect(() => {
    if (!ready) return;
    if (reducedMotion) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [ready, fade, reducedMotion]);

  const advance = () => {
    if (last) {
      playUiEffect('unlock');
      onDone();
      return;
    }
    playUiEffect('arrow');
    setIndex((value) => value + 1);
  };

  const skip = () => {
    playUiEffect('back');
    onSkip();
  };

  const scrim = withAlpha(mixHex(palette.abyss, palette.primary, 0.12), 0.82);
  const hole = rect
    ? {
        x: Math.max(0, rect.x - HOLE_PAD),
        y: Math.max(0, rect.y - HOLE_PAD),
        width: Math.min(screen.width, rect.width + HOLE_PAD * 2),
        height: rect.height + HOLE_PAD * 2,
      }
    : null;
  // The dialog goes on the side of the hole with more room; centred when there is no hole.
  const below = hole ? hole.y + hole.height / 2 < screen.height / 2 : false;
  const dialogPosition = hole
    ? below
      ? { top: hole.y + hole.height + GAP }
      : { bottom: screen.height - hole.y + GAP }
    : { top: Math.max(insets.top, screen.height * 0.3) };

  return (
    <View ref={rootRef} style={StyleSheet.absoluteFill} pointerEvents="box-none" collapsable={false}>
      {hole ? (
        <>
          <View style={[styles.shade, { top: 0, left: 0, right: 0, height: hole.y, backgroundColor: scrim }]} />
          <View style={[styles.shade, { top: hole.y + hole.height, left: 0, right: 0, bottom: 0, backgroundColor: scrim }]} />
          <View style={[styles.shade, { top: hole.y, left: 0, width: hole.x, height: hole.height, backgroundColor: scrim }]} />
          <View
            style={[
              styles.shade,
              { top: hole.y, left: hole.x + hole.width, right: 0, height: hole.height, backgroundColor: scrim },
            ]}
          />
          {/* Swallows taps on the lit element too: the tour explains, the player acts once it ends. */}
          <View style={[styles.shade, { top: hole.y, left: hole.x, width: hole.width, height: hole.height }]} />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ring,
              {
                top: hole.y,
                left: hole.x,
                width: hole.width,
                height: hole.height,
                borderColor: palette.secondary,
                boxShadow: `0 0 18px ${withAlpha(palette.secondary, 0.65)}`,
                opacity: fade,
              },
            ]}
          />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: scrim }]} />
      )}

      {ready ? (
        <Animated.View
          style={[styles.dialog, dialogPosition, { opacity: fade }]}
          accessibilityViewIsModal
          accessibilityLiveRegion="polite"
        >
          <View
            style={[
              styles.box,
              {
                // Same mid-page tone as the portal shell of Stats/Quests, not the darker top-of-page `bg`.
                backgroundColor: palette.night,
                borderColor: withAlpha(palette.secondary, 0.75),
                boxShadow: `0 0 18px ${withAlpha(palette.secondary, 0.35)}, 0 10px 30px ${withAlpha(palette.abyss, 0.6)}`,
              },
            ]}
          >
            <View style={styles.head}>
              {step.anchor ? null : <BrandLogo size={40} />}
              <View style={styles.headText}>
                <Text style={[styles.progress, { color: palette.secondary }]}>{t.progress(index + 1, steps.length)}</Text>
                <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
                  {step.title}
                </Text>
              </View>
            </View>
            <Text style={[styles.body, { color: colors.textMuted }]}>{step.body}</Text>
            <View style={styles.actions}>
              {last ? (
                <View style={styles.skip} />
              ) : (
                <Pressable onPress={skip} hitSlop={8} style={styles.skip} accessibilityRole="button">
                  <Text style={[styles.skipText, { color: colors.textMuted }]}>{t.skip}</Text>
                </Pressable>
              )}
              <View style={styles.next}>
                <HolographicGameButton
                  label={last ? t.done : index === 0 ? t.begin : t.next}
                  onPress={advance}
                  fullWidth
                  height={48}
                  tone="active"
                  scheme="deep"
                  edgeLight={last}
                />
              </View>
            </View>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute' },
  ring: { position: 'absolute', borderWidth: 2, borderRadius: radius.lg },
  dialog: { position: 'absolute', left: space.lg, right: space.lg },
  box: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  headText: { flex: 1, gap: 2 },
  progress: { fontFamily: font.button, fontSize: 12, letterSpacing: 2 },
  title: { fontFamily: font.title, fontSize: 26, lineHeight: 30 },
  body: { ...type.body, fontSize: 15, lineHeight: 21 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  skip: { minWidth: 56, minHeight: touch.min, justifyContent: 'center' },
  skipText: { ...type.label, fontSize: 14, textDecorationLine: 'underline' },
  next: { flex: 1 },
});
