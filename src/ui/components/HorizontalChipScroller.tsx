import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

const OVERFLOW_PX = 2;
const FADE_WIDTH = 40;

/** Horizontal chip rail, swipe to scroll; edge fades hint at hidden chips. */
export function HorizontalChipScroller({
  children,
  fadeSolid,
}: {
  children: ReactNode;
  /** Fade matches this surface; defaults to the active theme background. */
  fadeSolid?: string;
}) {
  const { colors: theme } = useTheme();
  const solid = fadeSolid ?? theme.bg;
  const [viewport, setViewport] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const maxOffset = Math.max(0, contentWidth - viewport);
  const overflow = viewport > 0 && maxOffset > OVERFLOW_PX;
  const canBack = overflow && offset > OVERFLOW_PX;
  const canForward = overflow && maxOffset - offset > OVERFLOW_PX;

  return (
    <View style={styles.scrollWrap}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        style={styles.scroll}
        scrollEventThrottle={16}
        onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
        onContentSizeChange={(width) => setContentWidth(width)}
        onScroll={(event) => setOffset(event.nativeEvent.contentOffset.x)}
      >
        {children}
      </ScrollView>
      {canBack ? <EdgeFade side="left" solid={solid} /> : null}
      {canForward ? <EdgeFade side="right" solid={solid} /> : null}
    </View>
  );
}

function EdgeFade({ side, solid }: { side: 'left' | 'right'; solid: string }) {
  const clear = withAlpha(solid, 0);
  const colors = side === 'right' ? ([clear, solid] as const) : ([solid, clear] as const);
  return (
    <LinearGradient
      pointerEvents="none"
      colors={colors}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={[styles.fade, side === 'right' ? styles.fadeRight : styles.fadeLeft]}
    />
  );
}

const styles = StyleSheet.create({
  scrollWrap: { width: '100%', minWidth: 0 },
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fade: { position: 'absolute', top: 0, bottom: 0, width: FADE_WIDTH, zIndex: 2 },
  fadeRight: { right: 0 },
  fadeLeft: { left: 0 },
});
