import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { WhyPhoto } from '../../domain/types';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space } from '../theme/tokens';
import { WhyPhotoArrows } from './WhyPhotoArrows';

const AUTO_ADVANCE_MS = 6000;
/** After a manual swipe, wait this long before turning pages again. */
const RESUME_AFTER_MS = 9000;

interface Props {
  photos: readonly WhyPhoto[];
  slogan: string;
  height: number;
  onOpen: (index: number) => void;
  /** `full`: big slogan over the photo; `compact`: small slogan for short banners; `none`: photos only. */
  overlay?: 'full' | 'compact' | 'none';
}

/** Full-width photos that slowly turn by themselves, with the slogan written over a dark fade. */
export function WhyPhotoCarousel({ photos, slogan, height, onOpen, overlay = 'full' }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const pausedUntil = useRef(0);
  const count = photos.length;
  const current = Math.min(page, Math.max(0, count - 1));

  useEffect(() => {
    if (count < 2 || width === 0) return;
    const timer = setInterval(() => {
      if (systemClock.now() < pausedUntil.current) return;
      setPage((prev) => {
        const next = (Math.min(prev, count - 1) + 1) % count;
        scroller.current?.scrollTo({ x: next * width, animated: true });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [count, width]);

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const pause = () => {
    pausedUntil.current = systemClock.now() + RESUME_AFTER_MS;
  };
  /** Wraps around both ends; a manual move pauses the auto-advance. */
  const step = (delta: number) => {
    if (count < 2 || width === 0) return;
    pause();
    const next = (current + delta + count) % count;
    setPage(next);
    scroller.current?.scrollTo({ x: next * width, animated: true });
  };
  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width === 0) return;
    setPage(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  return (
    <View
      style={[styles.frame, { height, borderColor: colors.border, backgroundColor: colors.abyss }]}
      onLayout={onLayout}
    >
      {width > 0 ? (
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={pause}
          onMomentumScrollEnd={onScrollEnd}
          onScrollEndDrag={onScrollEnd}
          scrollEventThrottle={16}
        >
          {photos.map((photo, index) => (
            <Pressable
              key={photo.id}
              onPress={() => {
                pause();
                playUiEffect('popup');
                onOpen(index);
              }}
              accessibilityRole="imagebutton"
              accessibilityLabel={en.whyPage.photoA11y(index + 1, count)}
            >
              <Image source={{ uri: photo.uri }} style={{ width, height }} contentFit="cover" transition={300} />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {overlay !== 'none' ? (
        <LinearGradient
          pointerEvents="none"
          colors={[withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0.55), withAlpha(colors.abyss, 0.95)]}
          locations={overlay === 'compact' ? [0.1, 0.5, 1] : [0.35, 0.68, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View pointerEvents="none" style={[styles.copy, overlay === 'compact' && styles.copyCompact]}>
        {overlay !== 'none' ? (
          <>
            {overlay === 'full' ? (
              <Text style={[styles.kicker, { color: colors.secondary }]}>{en.whyPage.kicker}</Text>
            ) : null}
            <Text
              style={[styles.slogan, overlay === 'compact' && styles.sloganCompact, { color: colors.text }]}
              numberOfLines={overlay === 'compact' ? 2 : 4}
            >
              {slogan.trim() || en.home.why.placeholder}
            </Text>
          </>
        ) : null}
        {count > 1 ? (
          <View style={styles.dots}>
            {photos.map((photo, index) => (
              <View
                key={photo.id}
                style={[
                  styles.dot,
                  index === current
                    ? [styles.dotActive, { backgroundColor: colors.secondary }]
                    : { backgroundColor: withAlpha(colors.text, 0.35) },
                ]}
              />
            ))}
          </View>
        ) : null}
      </View>
      {count > 1 ? <WhyPhotoArrows onPrev={() => step(-1)} onNext={() => step(1)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  copy: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, gap: space.xs },
  copyCompact: { left: space.md, right: space.md, bottom: space.md },
  sloganCompact: { fontSize: 20, lineHeight: 25 },
  kicker: { fontFamily: rpgFont.hud, fontWeight: '700', fontSize: 12, lineHeight: 16, letterSpacing: 2 },
  slogan: {
    fontFamily: rpgFont.display,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 10,
  },
  dots: { flexDirection: 'row', gap: 6, marginTop: space.sm },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { width: 18 },
});
