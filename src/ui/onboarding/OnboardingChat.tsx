import { Image, type ImageSource } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

export interface ChatExchange {
  question: string;
  answer: string;
}

const NATIVE_DRIVER = Platform.OS !== 'web';
/** "Typing…" before the guide's line, then one character per tick: short, the player never waits on it. */
const THINK_MS = 200;
const CHAR_MS = 12;
const LINE_PAUSE_MS = 160;

/**
 * The run told as a chat with its guide: the question's art as the guide's portrait, the last
 * answers given above (faded, the player's own on the right), then the new question typed live.
 * `onTyped` fires once the last line is out, so the answers can appear under it. A tap on the
 * guide's lines prints them whole at once.
 */
export function OnboardingChat({
  portrait,
  history,
  lines,
  reducedMotion,
  onTyped,
}: {
  portrait?: ImageSource;
  history: readonly ChatExchange[];
  /** The guide's lines for this stage; the first is the question itself. */
  lines: readonly string[];
  reducedMotion: boolean;
  onTyped: () => void;
}) {
  const { colors, palette } = useTheme();
  const full = lines.join('\n');
  const [shown, setShown] = useState(reducedMotion ? full.length : 0);
  const [thinking, setThinking] = useState(!reducedMotion);
  /** Set by a tap that printed every line: the typing stops there. */
  const finished = useRef(false);

  // Mounted once per question (keyed by its stage), so the starting state above already fits it.
  useEffect(() => {
    if (reducedMotion) {
      onTyped();
      return undefined;
    }
    let count = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (finished.current) return;
      count += 1;
      setShown(count);
      if (count >= full.length) {
        onTyped();
        return;
      }
      // A beat between two lines, as if the guide were thinking the next one.
      timer = setTimeout(tick, full[count] === '\n' ? LINE_PAUSE_MS : CHAR_MS);
    };
    timer = setTimeout(() => {
      setThinking(false);
      tick();
    }, THINK_MS);
    return () => clearTimeout(timer);
    // Restarts only when the question changes; `onTyped` is a fresh closure on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, reducedMotion]);

  const typed = full.slice(0, shown).split('\n');
  const done = shown >= full.length;

  /** Tap to skip: the rest of the lines at once. */
  const finish = () => {
    if (done || finished.current) return;
    finished.current = true;
    setThinking(false);
    setShown(full.length);
    onTyped();
  };

  return (
    <View style={styles.root}>
      {portrait ? (
        <View style={[styles.portraitGlow, { boxShadow: `0 0 60px 14px ${withAlpha(palette.primary, 0.35)}` }]}>
          <View style={[styles.portrait, { borderColor: withAlpha(palette.secondary, 0.55) }]}>
            <Image source={portrait} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={reducedMotion ? 0 : 250} />
          </View>
        </View>
      ) : null}

      {history.map((exchange, index) => {
        // The older the exchange, the fainter.
        const fade = 0.6 + (0.3 * (index + 1)) / history.length;
        return (
          <View key={exchange.question} style={[styles.exchange, { opacity: fade }]}>
            <Text style={[styles.pastQuestion, { color: colors.textMuted }]}>{exchange.question}</Text>
            <View style={[styles.answer, { backgroundColor: withAlpha(palette.secondary, 0.18), borderColor: withAlpha(palette.secondary, 0.5) }]}>
              <Text style={[styles.answerText, { color: colors.text }]} numberOfLines={2}>
                {exchange.answer}
              </Text>
            </View>
          </View>
        );
      })}

      <Pressable onPress={finish} accessible accessibilityRole="header" accessibilityLabel={lines.join(' ')} accessibilityLiveRegion="polite">
        {thinking ? <TypingDots color={palette.secondary} /> : null}
        {thinking
          ? null
          : typed.map((line, index) => (
              <Text
                key={index}
                style={[index === 0 ? styles.question : styles.followUp, { color: index === 0 ? colors.text : colors.textMuted }]}
              >
                {line}
                {!done && index === typed.length - 1 ? <Text style={{ color: palette.secondary }}>▍</Text> : null}
              </Text>
            ))}
      </Pressable>
    </View>
  );
}

/** Three dots pulsing one after the other: the guide is writing. */
function TypingDots({ color }: { color: string }) {
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 3, duration: 900, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <View style={styles.dots}>
      {[0, 1, 2].map((index) => (
        <Animated.View
          key={index}
          style={[
            styles.dot,
            {
              backgroundColor: color,
              opacity: pulse.interpolate({
                inputRange: [0, index, index + 0.5, index + 1, 3],
                outputRange: [0.3, 0.3, 1, 0.3, 0.3],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  portraitGlow: { alignSelf: 'center', borderRadius: 56, marginBottom: space.sm },
  portrait: { width: 112, height: 112, borderRadius: 56, overflow: 'hidden', borderWidth: 2 },
  exchange: { gap: space.sm },
  pastQuestion: { fontFamily: font.titleMedium, fontSize: 19, lineHeight: 24 },
  answer: {
    alignSelf: 'flex-end',
    maxWidth: '80%',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    borderWidth: 1,
  },
  answerText: { ...type.body, fontSize: 16 },
  question: { fontFamily: font.title, fontSize: 30, lineHeight: 35 },
  followUp: { fontFamily: font.titleMedium, fontSize: 22, lineHeight: 28, marginTop: space.xs },
  dots: { flexDirection: 'row', gap: 6, height: 35, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
