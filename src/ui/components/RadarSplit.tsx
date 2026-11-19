import { type ReactNode, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from 'react-native';

import { space } from '../theme/tokens';

// Presentation only. Under this width (or with large text) the rows go under the chart.
const MIN_SPLIT_WIDTH = 300;
const LARGE_FONT_SCALE = 1.2;
const SPLIT_CHART = 150;
const STACKED_CHART = 220;

interface Props {
  /** Draws the radar at the given size (smaller beside the rows, larger when stacked). */
  chart: (size: number) => ReactNode;
  /** The score rows, read next to the shape. */
  rows: ReactNode;
}

/**
 * A radar on the left and its scores on the right, so the shape and the figures are read together
 * and the block stays short. Stacks on very narrow widths or with large text.
 */
export function RadarSplit({ chart, rows }: Props) {
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState<number | null>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.floor(event.nativeEvent.layout.width);
    setWidth((current) => (current === next ? current : next));
  };
  const stacked = fontScale > LARGE_FONT_SCALE || (width !== null && width < MIN_SPLIT_WIDTH);

  return (
    <View onLayout={onLayout} style={stacked ? styles.stacked : styles.split}>
      <View style={stacked ? null : styles.chart}>{chart(stacked ? STACKED_CHART : SPLIT_CHART)}</View>
      <View style={stacked ? null : styles.rows}>{rows}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stacked: { gap: space.sm },
  // Room for the icons drawn just outside the chart's box.
  chart: { paddingHorizontal: space.xs },
  rows: { flex: 1, minWidth: 0 },
});
