import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentRef, type ComponentType, type ReactElement, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { en } from '../../../i18n/en';
import { withAlpha } from '../../theme/color';
import { font } from '../../theme/fonts';
import { useTheme } from '../../theme/ThemeProvider';
import { space, type } from '../../theme/tokens';

const NATIVE = Platform.OS !== 'web';
/** One character per tick, like a model streaming its answer; a breath after each sentence. */
const CHAR_MS = 18;
const COMMA_MS = 90;
const STOP_MS = 220;
/**
 * Height of the thread's top edge where past lines dissolve, so they never smear the art above: fully
 * gone over its first third, then coming back in over the rest.
 */
export const FADE_PX = 150;

export interface ThreadMessage {
  id: number;
  from: 'system' | 'player';
  text: string;
  /** System lines written out letter by letter; the player's arrive whole. */
  stream?: boolean;
}

/** The last few lines stay lit; older ones dim a little before the top edge dissolves them. */
const ageOpacity = (age: number) => (age <= 3 ? 1 : 0.6);

/**
 * One thread for the whole run: never remounted, so every line the System said stays in place and
 * slides up as new ones come, then dissolves through a soft gradient at the thread's top edge.
 * System lines are written out letter by letter after a "writing" beat (a tap prints the line
 * whole); `onStreamed` fires once a line is fully out. The player's answers rise from the dock.
 */
export function SystemThread({
  messages,
  typing,
  reducedMotion,
  onStreamed,
}: {
  messages: readonly ThreadMessage[];
  typing: boolean;
  reducedMotion: boolean;
  onStreamed: (id: number) => void;
}) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  return (
    <FadeTop>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingTop: FADE_PX }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: !reducedMotion })}
        // The answer panel opening shrinks the thread: keep its latest line in sight.
        onLayout={() => scrollRef.current?.scrollToEnd({ animated: !reducedMotion })}
      >
        {messages.map((message, index) => (
          <Bubble
            key={message.id}
            message={message}
            age={messages.length - 1 - index}
            reducedMotion={reducedMotion}
            onStreamed={onStreamed}
          />
        ))}
        {typing ? <Typing reducedMotion={reducedMotion} /> : null}
      </ScrollView>
    </FadeTop>
  );
}

/**
 * Past lines fade out through a real gradient (alpha mask on the text itself, not a dark band
 * painted over the art): MaskedView on the phone, a CSS mask on the web build.
 */
function FadeTop({ children }: { children: ReactNode }) {
  const [height, setHeight] = useState(0);
  const webRef = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = webRef.current as unknown as HTMLElement | null;
    if (!node?.style) return;
    const mask = `linear-gradient(to bottom, transparent 0px, transparent ${FADE_PX * 0.35}px, rgba(0,0,0,0.45) ${FADE_PX * 0.72}px, black ${FADE_PX}px)`;
    node.style.setProperty('mask-image', mask);
    node.style.setProperty('-webkit-mask-image', mask);
  }, []);

  if (Platform.OS === 'web') {
    return (
      <View ref={webRef} style={styles.flex}>
        {children}
      </View>
    );
  }
  const Masked = MaskedView as unknown as ComponentType<{
    style?: StyleProp<ViewStyle>;
    onLayout?: (event: LayoutChangeEvent) => void;
    maskElement: ReactElement;
    children: ReactNode;
  }>;
  const edge = height > 0 ? Math.min(0.9, FADE_PX / height) : 0.2;
  return (
    <Masked
      style={styles.flex}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      maskElement={
        <LinearGradient
          colors={['transparent', 'transparent', 'rgba(0,0,0,0.45)', 'black', 'black']}
          locations={[0, edge * 0.35, edge * 0.72, edge, 1]}
          style={styles.flex}
        />
      }
    >
      {children}
    </Masked>
  );
}

function Bubble({
  message,
  age,
  reducedMotion,
  onStreamed,
}: {
  message: ThreadMessage;
  age: number;
  reducedMotion: boolean;
  onStreamed: (id: number) => void;
}) {
  const { colors, palette } = useTheme();
  const [enter] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const [dim] = useState(() => new Animated.Value(1));
  const [shown, setShown] = useState(message.stream && !reducedMotion ? 0 : message.text.length);
  const player = message.from === 'player';
  const done = shown >= message.text.length;

  useEffect(() => {
    if (reducedMotion) return;
    Animated.spring(enter, { toValue: 1, stiffness: 170, damping: 18, mass: 0.9, useNativeDriver: NATIVE }).start();
  }, [enter, reducedMotion]);

  useEffect(() => {
    Animated.timing(dim, {
      toValue: ageOpacity(age),
      duration: reducedMotion ? 0 : 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE,
    }).start();
  }, [age, dim, reducedMotion]);

  // The stream: one character per tick, a breath after commas and sentence ends.
  useEffect(() => {
    if (done) return undefined;
    const last = message.text[shown - 1] ?? '';
    const delay = /[.?!]/.test(last) ? STOP_MS : last === ',' ? COMMA_MS : CHAR_MS;
    const timer = setTimeout(() => setShown((count) => count + 1), shown === 0 ? 0 : delay);
    return () => clearTimeout(timer);
  }, [done, shown, message.text]);

  useEffect(() => {
    if (done) onStreamed(message.id);
    // Fires once, when the line is fully out; `onStreamed` is a fresh closure on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const motion = {
    opacity: Animated.multiply(enter, dim),
    transform: [
      // The player's answer rises from the dock; the System's line slides in from its side.
      { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [player ? 46 : 10, 0] }) },
      { translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [player ? 0 : -18, 0] }) },
      { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [player ? 0.9 : 0.97, 1] }) },
    ],
  };

  if (player) {
    return (
      <Animated.View
        style={[
          styles.playerBubble,
          { backgroundColor: withAlpha(palette.secondary, 0.2), borderColor: withAlpha(palette.secondary, 0.6) },
          motion,
        ]}
      >
        <Text style={[styles.playerText, { color: colors.text }]}>{message.text}</Text>
      </Animated.View>
    );
  }
  return (
    <Animated.View style={[styles.systemLine, motion]}>
      <View style={[styles.systemBar, { backgroundColor: palette.secondary, boxShadow: `0 0 10px ${withAlpha(palette.secondary, 0.7)}` }]} />
      {/* A tap prints the rest of the line at once. */}
      <Pressable
        onPress={() => setShown(message.text.length)}
        disabled={done}
        style={styles.systemPress}
        accessible
        accessibilityLabel={message.text}
        accessibilityLiveRegion={age === 0 ? 'polite' : 'none'}
      >
        <Text style={[styles.systemText, { color: colors.text, textShadowColor: withAlpha(colors.abyss, 0.9) }]}>
          {message.text.slice(0, shown)}
          {done ? null : <Text style={{ color: palette.secondary }}>▍</Text>}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

/** Three dots lighting one after the other: the System is writing. */
function Typing({ reducedMotion }: { reducedMotion: boolean }) {
  const { palette } = useTheme();
  const [pulse] = useState(() => new Animated.Value(0));
  const [enter] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 180, useNativeDriver: NATIVE }).start();
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 3, duration: 900, easing: Easing.linear, useNativeDriver: NATIVE }));
    loop.start();
    return () => loop.stop();
  }, [enter, pulse]);
  return (
    <Animated.View style={[styles.typing, { opacity: enter }]} accessible accessibilityLabel={en.onboardingV6.typingA11y}>
      {[0, 1, 2].map((index) => (
        <Animated.View
          key={index}
          style={[
            styles.dot,
            {
              backgroundColor: palette.secondary,
              opacity: pulse.interpolate({
                inputRange: [0, index, index + 0.5, index + 1, 3],
                outputRange: [0.25, 0.25, 1, 0.25, 0.25],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.md },
  systemLine: { flexDirection: 'row', gap: space.md, alignItems: 'stretch', maxWidth: '92%' },
  systemBar: { width: 2, borderRadius: 1 },
  systemPress: { flexShrink: 1 },
  systemText: {
    fontFamily: font.title,
    fontSize: 23,
    lineHeight: 29,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  playerBubble: {
    alignSelf: 'flex-end',
    maxWidth: '80%',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm + 2,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    borderWidth: 1,
  },
  playerText: { ...type.body, fontSize: 16, lineHeight: 22 },
  typing: { flexDirection: 'row', gap: 6, height: 29, alignItems: 'center', paddingLeft: space.md + 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
