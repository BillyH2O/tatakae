import { useIsFocused, useNavigation } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

/**
 * Mobile stack screens are transparent over the shared shell, so a push draws the
 * previous page through the new one. Hide that content while the transition runs.
 * Restore it when the native screen detaches, so a later back swipe still has it.
 * Web swaps screens without overlapping them.
 */
export function StackScene({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  const navigation = useNavigation();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (Platform.OS === 'web' || focused) {
      opacity.setValue(1);
      return undefined;
    }
    opacity.setValue(0);
    // Root `useNavigation()` is typed without native-stack transition events.
    const detached = (
      navigation as unknown as {
        addListener: (
          type: 'transitionEnd',
          callback: (event: { data: { closing: boolean } }) => void,
        ) => () => void;
      }
    ).addListener('transitionEnd', (event) => {
      if (event.data.closing) opacity.setValue(1);
    });
    return () => detached();
  }, [focused, navigation, opacity]);

  if (Platform.OS === 'web') return <View style={styles.fill}>{children}</View>;

  return (
    <Animated.View pointerEvents={focused ? 'auto' : 'none'} style={[styles.fill, { opacity }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
