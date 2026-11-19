import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { useReducedMotion } from '../../hooks/useReducedMotion';

const ENTER_MS = 340;
const SHIFT = 16;

/**
 * Root of every tab screen. Scenes are transparent over the root shell.
 * Unfocused tabs are hidden so they do not show through on web.
 * A focused tab fades and rises in. Stack pushes fade on their own.
 */
export function TabScene({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(SHIFT));
  const nativeDriver = Platform.OS !== 'web';

  useLayoutEffect(() => {
    if (!focused) return undefined;
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return undefined;
    }
    opacity.setValue(0);
    translateY.setValue(SHIFT);
    const animation = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: ENTER_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: nativeDriver,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: ENTER_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: nativeDriver,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [focused, nativeDriver, opacity, reducedMotion, translateY]);

  return (
    <View style={[styles.root, !focused && styles.hidden]}>
      <Animated.View style={[styles.root, { opacity, transform: [{ translateY }] }]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hidden: { display: 'none' },
});
