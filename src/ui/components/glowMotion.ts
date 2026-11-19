import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

/** 0 → 1 → 0 forever, eased like breathing. Stays at 1 when `still`. */
export function useBreath(periodMs: number, still: boolean) {
  const [value] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (still) {
      value.setValue(1);
      return;
    }
    const half = { duration: periodMs / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true };
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { ...half, toValue: 0 }),
        Animated.timing(value, { ...half, toValue: 1 }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [periodMs, still, value]);
  return value;
}

/** 0 → 1 at constant speed, then `restMs` at 1, forever. Rests at 0 while off. */
export function useLap(on: boolean, durationMs: number, restMs = 0) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) {
      value.setValue(0);
      return;
    }
    // Restarted by hand: a looped single timing stalls at the end of its first lap on web.
    let lap: Animated.CompositeAnimation | null = null;
    const run = () => {
      value.setValue(0);
      const sweep = Animated.timing(value, { toValue: 1, duration: durationMs, easing: Easing.linear, useNativeDriver: true });
      lap = restMs > 0 ? Animated.sequence([sweep, Animated.delay(restMs)]) : sweep;
      lap.start(({ finished }) => {
        if (finished) run();
      });
    };
    run();
    return () => lap?.stop();
  }, [on, durationMs, restMs, value]);
  return value;
}
