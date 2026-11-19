import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, type StyleProp, Text, type ViewStyle } from 'react-native';

import { playOnboardingSound, stopOnboardingSound } from '../../audio/playOnboardingSound';
import { withAlpha } from '../../theme/color';
import { font } from '../../theme/fonts';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';

const NATIVE = Platform.OS !== 'web';
/** Speech bubble: one character per tick, like the System typing. */
const CHAR_MS = 16;

/** A line the System says in big: the accent is coloured. */
export interface SystemLine {
  lead: string;
  accent: string;
  tail: string;
}

/** The System's line in big, its accent in the realm's light. */
export function BigLine({ line, align = 'center' }: { line: SystemLine; align?: 'center' | 'left' }) {
  const { colors, palette } = useTheme();
  return (
    <Text style={[styles.bigLine, align === 'left' && styles.left, { color: colors.text }]} accessibilityRole="header">
      {line.lead}
      {line.accent ? <Text style={{ color: palette.secondary }}>{line.accent}</Text> : null}
      {line.tail}
    </Text>
  );
}

/** Rises in a beat after the ones before it, so a page's blocks arrive one by one. */
export function Reveal({
  index,
  reducedMotion,
  children,
  style,
}: {
  index: number;
  reducedMotion: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const [enter] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) return;
    Animated.spring(enter, { toValue: 1, delay: 90 + index * 70, stiffness: 150, damping: 18, mass: 0.9, useNativeDriver: NATIVE }).start();
  }, [enter, index, reducedMotion]);
  return (
    <Animated.View style={[style, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** The System's question beside it: the bubble pops out of its side, then the words type in. */
export function SpeechBubble({
  text,
  reducedMotion,
  onDone,
}: {
  text: string;
  reducedMotion: boolean;
  onDone: () => void;
}) {
  const { colors, palette } = useTheme();
  const [pop] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const [shown, setShown] = useState(reducedMotion ? text.length : 0);
  const done = shown >= text.length;

  useEffect(() => {
    if (reducedMotion) return;
    Animated.spring(pop, { toValue: 1, delay: 180, stiffness: 180, damping: 16, mass: 0.8, useNativeDriver: NATIVE }).start();
  }, [pop, reducedMotion]);

  useEffect(() => {
    if (done) return undefined;
    const last = text[shown - 1] ?? '';
    const id = setTimeout(() => setShown((count) => count + 1), shown === 0 ? 420 : /[.?!,]/.test(last) ? 120 : CHAR_MS);
    return () => clearTimeout(id);
  }, [done, shown, text]);

  // The keys sound while the question types, and stop with it.
  useEffect(() => {
    if (reducedMotion || done) return undefined;
    playOnboardingSound('typing');
    return () => stopOnboardingSound('typing');
  }, [done, reducedMotion]);

  useEffect(() => {
    if (done) onDone();
    // Fires once, when the question is fully typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  return (
    <Animated.View
      style={[
        styles.bubble,
        {
          backgroundColor: withAlpha(colors.nightRaised, 0.28),
          borderColor: withAlpha(palette.secondary, 0.4),
          boxShadow: `0 8px 24px ${withAlpha(colors.abyss, 0.45)}, inset 0 1px 0 ${withAlpha('#FFFFFF', 0.14)}`,
          opacity: pop,
          transform: [
            { translateX: pop.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) },
            { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
          ],
        },
      ]}
    >
      {/* Frosted glass: the page shows through, blurred, with a sheen across the top like a mirror. */}
      <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />
      <LinearGradient
        colors={[withAlpha('#FFFFFF', 0.13), withAlpha('#FFFFFF', 0.03), withAlpha(palette.secondary, 0.06)]}
        locations={[0, 0.45, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Pressable onPress={() => setShown(text.length)} disabled={done} accessible accessibilityLabel={text} accessibilityRole="header">
        <Text style={[styles.bubbleText, { color: colors.text }]}>
          {text.slice(0, shown)}
          {done ? null : <Text style={{ color: palette.secondary }}>▍</Text>}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // A soft dark halo under the words: they stay readable over the illustrations (v8).
  bigLine: {
    fontFamily: font.title,
    fontSize: 34,
    lineHeight: 40,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 14,
  },
  left: { textAlign: 'left' },
  bubble: { alignSelf: 'stretch', overflow: 'hidden', borderWidth: 1, borderRadius: 18, borderTopLeftRadius: 4, paddingHorizontal: space.lg, paddingVertical: space.md },
  bubbleText: { fontFamily: font.title, fontSize: 22, lineHeight: 28 },
});
