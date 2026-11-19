import { StyleSheet, View } from 'react-native';

import { space } from '../theme/tokens';
import { Chip, type ChipIcon } from './Chip';
import { HorizontalChipScroller } from './HorizontalChipScroller';

export interface FilterChipOption<T extends string> {
  value: T;
  label: string;
  icon?: ChipIcon;
}

interface Props<T extends string> {
  options: readonly FilterChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  size?: 'default' | 'compact';
  /** `scroll` is one swipeable row. `wrap` stacks onto several lines. */
  layout?: 'wrap' | 'scroll';
  /** Edge fade color; defaults to theme background (quest categories). */
  scrollerFadeSolid?: string;
  /** Frosted-glass chips (see `Chip`). */
  frost?: boolean;
}

/** Exclusive chips. Mode switches (2–4 equal segments) use `SegmentedControl`. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  size = 'default',
  layout = 'wrap',
  scrollerFadeSolid,
  frost,
}: Props<T>) {
  const chips = options.map((option) => (
    <Chip
      key={option.value}
      label={option.label}
      icon={option.icon}
      size={size}
      role="radio"
      frost={frost}
      selected={option.value === value}
      onPress={() => onChange(option.value)}
    />
  ));

  if (layout === 'scroll') {
    return (
      <View style={styles.scrollShell} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
        <HorizontalChipScroller fadeSolid={scrollerFadeSolid}>
          {chips}
        </HorizontalChipScroller>
      </View>
    );
  }

  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {chips}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollShell: { gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
