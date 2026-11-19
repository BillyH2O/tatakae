import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import type { WhyPhoto } from '../../domain/types';
import { en } from '../../i18n/en';
import type { IconName } from '../components/Button';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space, type } from '../theme/tokens';

const COLUMNS = 3;

interface Props {
  photos: readonly WhyPhoto[];
  max: number;
  busy: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onCover: (id: string) => void;
}

/** Square thumbnails with remove / cover chips, and an add tile while there is room. */
export function WhyPhotoGrid({ photos, max, busy, onAdd, onRemove, onCover }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const tile = width > 0 ? (width - space.sm * (COLUMNS - 1)) / COLUMNS : 0;
  const canAdd = photos.length < max;

  return (
    <View style={styles.grid} onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}>
      {tile > 0
        ? photos.map((photo, index) => (
            <View key={photo.id} style={[styles.tile, { width: tile, height: tile, borderColor: colors.border }]}>
              <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              {index === 0 ? (
                <View style={[styles.coverBadge, { backgroundColor: colors.secondary }]}>
                  <MaterialCommunityIcons name="star" size={10} color={colors.bg} />
                  <Text style={[styles.coverLabel, { color: colors.bg }]}>{en.whyPage.cover}</Text>
                </View>
              ) : (
                <TileChip
                  icon="star-outline"
                  style={styles.chipLeft}
                  label={en.whyPage.makeCover}
                  disabled={busy}
                  onPress={() => {
                    playUiEffect('button');
                    onCover(photo.id);
                  }}
                />
              )}
              <TileChip
                icon="close"
                style={styles.chipRight}
                label={en.whyPage.removePhoto}
                disabled={busy}
                onPress={() => {
                  playUiEffect('cancel');
                  onRemove(photo.id);
                }}
              />
            </View>
          ))
        : null}
      {tile > 0 && canAdd ? (
        <Pressable
          onPress={() => {
            playUiEffect('button');
            onAdd();
          }}
          disabled={busy}
          style={({ pressed }) => [
            styles.tile,
            styles.addTile,
            {
              width: tile,
              height: tile,
              borderColor: withAlpha(colors.secondary, 0.7),
              backgroundColor: withAlpha(colors.secondary, pressed ? 0.18 : 0.08),
            },
            busy && styles.disabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel={en.whyPage.addPhoto}
        >
          <MaterialCommunityIcons name="image-plus" size={26} color={colors.secondary} />
          <Text style={[styles.addLabel, { color: colors.secondary }]}>{en.whyPage.addPhoto}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function TileChip({
  icon,
  label,
  style,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  style: object;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [styles.chip, style, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <MaterialCommunityIcons name={icon} size={14} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { borderRadius: radius.md, borderWidth: 1, overflow: 'hidden' },
  addTile: { borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  addLabel: { ...type.caption, fontFamily: rpgFont.hud, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  chip: {
    position: 'absolute',
    top: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  chipLeft: { left: 6 },
  chipRight: { right: 6 },
  pressed: { opacity: 0.7 },
  coverBadge: {
    position: 'absolute',
    left: 6,
    top: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    height: 18,
    borderRadius: 9,
  },
  coverLabel: { fontSize: 10, lineHeight: 12, fontWeight: '700', fontFamily: rpgFont.hud },
});
