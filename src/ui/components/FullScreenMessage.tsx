import { useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { space, type, veil } from '../theme/tokens';
import { ScreenBackground } from './ScreenBackground';

interface Props {
  title: string;
  body?: string;
  detail?: string;
  busy?: boolean;
}

function LoadingDots({ color }: { color: string }) {
  // Lazy state, not a ref: the values are read while rendering, and are still created only once.
  const [anims] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  useEffect(() => {
    const loops = anims.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.delay((2 - i) * 160),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [anims]);
  return (
    <View style={styles.dots} accessibilityRole="progressbar">
      {anims.map((v, i) => (
        <Animated.View
          key={i}
          style={[
            styles.dot,
            {
              backgroundColor: color,
              shadowColor: color,
              opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
              transform: [
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) },
                { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

export function FullScreenMessage({ title, body, detail, busy }: Props) {
  const { colors: theme } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <ScreenBackground veil={veil.focus} />
      <ScrollView contentContainerStyle={[styles.content, busy && styles.centered]}>
        {busy ? <LoadingDots color={theme.actionBright} /> : null}
        <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
          {title}
        </Text>
        {body ? <Text style={[styles.body, { color: theme.textMuted }]}>{body}</Text> : null}
        {detail ? <Text style={[styles.detail, { color: theme.textFaint }]}>{detail}</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.md },
  centered: { alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 12, height: 32, alignItems: 'flex-end', marginBottom: space.sm },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  title: { ...type.title, fontSize: 20, textAlign: 'center' },
  body: { ...type.body },
  detail: { ...type.caption, fontFamily: 'monospace' },
});
