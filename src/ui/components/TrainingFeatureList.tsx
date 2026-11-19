import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';

import { trainingUi } from '../theme/tokens';
import type { BannerStyle } from '../why/bannerStyle';
import { TrainingFeatureBanner, type TrainingFeatureBannerProps } from './TrainingFeatureBanner';

export function TrainingFeatureList({
  items,
  look,
  style,
  slotStyle,
}: {
  items: readonly TrainingFeatureBannerProps[];
  look: BannerStyle;
  style?: ViewStyle;
  /** Extra (animated) style per card, e.g. the onboarding's staggered entrance. */
  slotStyle?: (index: number) => Animated.WithAnimatedValue<ViewStyle>;
}) {
  return (
    <View style={[styles.list, style]}>
      {items.map((item, index) => (
        <Animated.View key={item.accessibilityLabel} style={[styles.slot, slotStyle?.(index)]}>
          <TrainingFeatureBanner {...item} look={look} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, gap: trainingUi.space.bannerGap },
  /** Shares the screen height; below the card's own height the list scrolls instead. */
  slot: { flex: 1 },
});
