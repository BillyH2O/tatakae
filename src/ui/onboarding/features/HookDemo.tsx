import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { en } from '../../../i18n/en';
import { TrainingFeatureList } from '../../components/TrainingFeatureList';
import { skillCardHeight, trainingUi } from '../../theme/tokens';
import { trainingFeatures } from '../../training/catalog';
import { TRAINING_BANNER_STYLE } from '../../why/bannerStyle';

/** Cards come in one after the other, then their lights turn on their own. */
const ENTER_MS = 360;
const STAGGER_MS = 120;
const RISE = 12;
/** Fixed room for the whole list: below a card's own height the cards would squash. */
export const TRAINING_LIST_HEIGHT =
  trainingFeatures.length * skillCardHeight(TRAINING_BANNER_STYLE.height) +
  (trainingFeatures.length - 1) * trainingUi.space.bannerGap;

/** The Training screen's cards, as a look only (also shown in the realm mockups). */
export const TRAINING_DEMO_ITEMS = trainingFeatures.map((feature) => {
  const copy = en.training[feature.id];
  return {
    title: copy.title,
    subtitle: copy.subtitle,
    image: feature.image,
    icon: feature.icon,
    featured: feature.featured,
    // A look only: the cards open nothing during the onboarding.
    disabled: true,
    onPress: () => undefined,
    accessibilityLabel: `${copy.title}, ${copy.subtitle}`,
  };
});

/** Every tool at a glance: the Training screen's own cards, in the Training look. */
export function HookDemo({ reducedMotion }: { reducedMotion: boolean }) {
  const [enter] = useState(() => TRAINING_DEMO_ITEMS.map(() => new Animated.Value(reducedMotion ? 1 : 0)));

  useEffect(() => {
    if (reducedMotion) {
      for (const value of enter) value.setValue(1);
      return undefined;
    }
    const intro = Animated.stagger(
      STAGGER_MS,
      enter.map((value) =>
        Animated.timing(value, { toValue: 1, duration: ENTER_MS, useNativeDriver: Platform.OS !== 'web' }),
      ),
    );
    intro.start();
    return () => intro.stop();
  }, [enter, reducedMotion]);

  return (
    <View style={styles.hook}>
      <TrainingFeatureList
        items={TRAINING_DEMO_ITEMS}
        look={TRAINING_BANNER_STYLE}
        slotStyle={(index) => {
          const value = enter[index];
          if (!value) return {};
          return {
            opacity: value,
            transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] }) }],
          };
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hook: { height: TRAINING_LIST_HEIGHT },
});
