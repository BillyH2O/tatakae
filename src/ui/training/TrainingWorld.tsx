import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { type GestureResponderEvent, type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import { playUiEffect } from '../audio/playUiEffect';
import { QuestCardGlow, type QuestGlowEffect } from '../components/QuestCardGlow';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space } from '../theme/tokens';
import type { TrainingIconName } from './catalog';
import { TrainingWorldLife } from './TrainingWorldLife';
import type { TrainingWorldState } from './useTrainingStatus';
import { TRAINING_WORLD_SIZE, trainingWorldArt } from './world';

export interface TrainingWorldItem {
  key: string;
  title: string;
  subtitle: string;
  icon: TrainingIconName;
  x: number;
  y: number;
  /** Things left to do today; a numbered dot when above zero. */
  count?: number;
  onPress: () => void;
  accessibilityLabel: string;
}

/** Width used to place a card until it has measured itself. */
const CARD_ESTIMATE = 140;
const CARD_MAX = 220;
const EDGE = space.sm;
const POINTER = 7;

interface ArtRect {
  width: number;
  height: number;
  left: number;
  top: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Immersive Training: the village art covers the whole scene and each feature card
 * hangs just below its landmark. Positions follow the cropped art, cards stay on screen.
 * While `editing`, cards are dragged instead of opened and report their new spot.
 */
export function TrainingWorld({
  items,
  state,
  editing = false,
  glowEffect = 'twin',
  onMove,
}: {
  items: readonly TrainingWorldItem[];
  /** What the village reflects (lit landmarks, shield…). */
  state: TrainingWorldState;
  editing?: boolean;
  /** Border light of the cards; the same as the list mode banners. */
  glowEffect?: QuestGlowEffect;
  onMove?: (key: string, x: number, y: number) => void;
}) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  };

  // Same math as `contentFit="cover"`: scale up to fill, center, crop the overflow.
  const art: ArtRect | null = size
    ? (() => {
        const scale = Math.max(size.width / TRAINING_WORLD_SIZE.width, size.height / TRAINING_WORLD_SIZE.height);
        const width = TRAINING_WORLD_SIZE.width * scale;
        const height = TRAINING_WORLD_SIZE.height * scale;
        return { width, height, left: (size.width - width) / 2, top: (size.height - height) / 2 };
      })()
    : null;

  return (
    <View style={[styles.root, editing && styles.noSelect]} onLayout={onLayout}>
      <Image source={trainingWorldArt} style={StyleSheet.absoluteFill} contentFit="cover" />
      {art ? <TrainingWorldLife art={art} state={state} /> : null}
      {size && art
        ? items.map((item) => (
            <WorldCard
              key={item.key}
              item={item}
              art={art}
              screenWidth={size.width}
              editing={editing}
              glowEffect={glowEffect}
              onMove={(x, y) => onMove?.(item.key, x, y)}
            />
          ))
        : null}
    </View>
  );
}

function WorldCard({
  item,
  art,
  screenWidth,
  editing,
  glowEffect,
  onMove,
}: {
  item: TrainingWorldItem;
  art: ArtRect;
  screenWidth: number;
  editing: boolean;
  glowEffect: QuestGlowEffect;
  onMove: (x: number, y: number) => void;
}) {
  const { colors } = useTheme();
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  // Cards size to their text; placement uses the measured width.
  const [cardWidth, setCardWidth] = useState(CARD_ESTIMATE);
  const onCardLayout = (e: LayoutChangeEvent) => {
    const width = Math.round(e.nativeEvent.layout.width);
    setCardWidth((prev) => (prev === width ? prev : width));
  };

  const center = art.left + item.x * art.width;
  const left = Math.min(screenWidth - EDGE - cardWidth, Math.max(EDGE, center - cardWidth / 2));
  const top = art.top + item.y * art.height;
  // The pointer keeps aiming at the landmark when the card is pushed back on screen.
  const pointerLeft = Math.min(cardWidth - 2 * POINTER - radius.md, Math.max(radius.md, center - left - POINTER));

  // Plain responder props: each render's handlers see the current layout.
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const handlers = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      setStart({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
      setDrag({ dx: 0, dy: 0 });
    },
    onResponderMove: (e: GestureResponderEvent) => {
      if (start) setDrag({ dx: e.nativeEvent.pageX - start.x, dy: e.nativeEvent.pageY - start.y });
    },
    onResponderRelease: (e: GestureResponderEvent) => {
      if (start) {
        // From the card as drawn (after the edge clamp), so it never jumps on release.
        const x = (left + cardWidth / 2 + e.nativeEvent.pageX - start.x - art.left) / art.width;
        const y = (top + e.nativeEvent.pageY - start.y - art.top) / art.height;
        onMove(clamp01(x), clamp01(y));
      }
      setStart(null);
      setDrag(null);
    },
    onResponderTerminate: () => {
      setStart(null);
      setDrag(null);
    },
  };

  const card = (
    <>
      <View style={[styles.pointer, { left: pointerLeft, borderBottomColor: colors.borderStrong }]} />
      <View>
        <QuestCardGlow color={colors.secondary} paint={colors} done effect={glowEffect} pulseHalo spotScale={1.2} innerBoost={1.3} minHeight={0}>
          <View style={[styles.card, editing && styles.editing]}>
            <View
              style={[
                styles.badge,
                { borderColor: withAlpha(colors.borderStrong, 0.8), backgroundColor: withAlpha(colors.selected, 0.55) },
              ]}
            >
              <MaterialCommunityIcons name={editing ? 'cursor-move' : item.icon} size={16} color={colors.text} />
            </View>
            <View style={styles.copy}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
                {item.subtitle}
              </Text>
            </View>
          </View>
        </QuestCardGlow>
        {item.count ? (
          <View style={[styles.count, { backgroundColor: colors.danger, borderColor: colors.nightRaised }]}>
            <Text style={[styles.countText, { color: colors.text }]}>{item.count > 99 ? '99+' : item.count}</Text>
          </View>
        ) : null}
      </View>
    </>
  );

  if (editing) {
    return (
      <View
        {...handlers}
        onLayout={onCardLayout}
        style={[
          styles.spot,
          { left, top },
          drag && [styles.dragging, { transform: [{ translateX: drag.dx }, { translateY: drag.dy }] }],
        ]}
        accessibilityLabel={item.accessibilityLabel}
      >
        {card}
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => {
        playUiEffect('confirm');
        item.onPress();
      }}
      onLayout={onCardLayout}
      style={({ pressed }) => [styles.spot, { left, top }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={item.count ? `${item.accessibilityLabel}, ${item.count}` : item.accessibilityLabel}
    >
      {card}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  /** Web: a mouse drag would otherwise select the art. */
  noSelect: { userSelect: 'none' },
  spot: { position: 'absolute', maxWidth: CARD_MAX, paddingTop: POINTER },
  pressed: { transform: [{ scale: 0.96 }] },
  dragging: { zIndex: 1, opacity: 0.9 },
  editing: { opacity: 0.85 },
  pointer: {
    position: 'absolute',
    top: 0,
    width: 0,
    height: 0,
    borderLeftWidth: POINTER,
    borderRightWidth: POINTER,
    borderBottomWidth: POINTER,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    paddingVertical: space.xs + 2,
    paddingHorizontal: space.sm,
  },
  badge: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 13,
  },
  copy: { flexShrink: 1, minWidth: 0 },
  count: {
    position: 'absolute',
    top: -8,
    right: -8,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 10,
  },
  countText: { fontSize: 11, lineHeight: 13, fontWeight: '700', fontFamily: rpgFont.hud },
  title: { fontSize: 13, lineHeight: 16, fontWeight: '600', fontFamily: rpgFont.display },
  subtitle: { fontSize: 10, lineHeight: 13, fontWeight: '500', fontFamily: rpgFont.hud },
});
