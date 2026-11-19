import { Children, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { playgroundUi } from '../theme/tokens';

/** How a lab hands its filters and its samples to the playground, which places them. */
export type PlaygroundLayout = (filters: ReactNode, samples: ReactNode) => ReactNode;

/**
 * Samples side by side. On a phone each one takes the full width; on a wide screen (desktop web)
 * every sample keeps a phone-card width and they wrap into columns, so more fit on screen at once.
 */
export function PlaygroundGrid({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const wide = width >= playgroundUi.wideMin;
  return (
    <View style={[styles.grid, wide && styles.wide]}>
      {Children.toArray(children).map((child, index) => (
        <View key={index} style={wide ? styles.tile : undefined}>
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: playgroundUi.gap },
  wide: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: playgroundUi.columnGap },
  tile: { width: playgroundUi.tileWidth },
});
