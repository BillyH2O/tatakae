import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentProps, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { touchAmbientPlayback } from '../../services/ambientPlayback';
import { AmbienceConfirmDialog } from '../audio/AmbienceConfirmDialog';
import { useDefaultAmbience } from '../audio/useDefaultAmbience';
import { AMBIENCE_TRACKS, type AmbienceId } from '../focus/prepare/ambiences';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space } from '../theme/tokens';
import { FeatureScreenHeader } from './FeatureScreenHeader';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function iconFor(id: AmbienceId): IconName {
  const track = AMBIENCE_TRACKS.find((t) => t.id === id);
  return (track?.icon ?? 'music-note') as IconName;
}

export function AmbiencePicker() {
  const { ambienceId, setAmbienceId } = useDefaultAmbience();
  const [pendingId, setPendingId] = useState<AmbienceId | null>(null);

  const requestPick = (id: AmbienceId) => {
    if (id === ambienceId) return;
    setPendingId(id);
  };

  const applyPick = () => {
    if (pendingId === null) return;
    setAmbienceId(pendingId);
    void touchAmbientPlayback();
    setPendingId(null);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.scrollPage} showsVerticalScrollIndicator={false}>
      <FeatureScreenHeader title={en.settings.ambientMusicTitle} showBack />
      <View style={styles.grid}>
        {AMBIENCE_TRACKS.map((track) => (
          <AmbienceCard
            key={track.id}
            id={track.id}
            icon={track.icon as IconName}
            selected={track.id === ambienceId}
            onPress={() => requestPick(track.id)}
          />
        ))}
      </View>
      {pendingId !== null ? (
        <AmbienceConfirmDialog
          visible
          ambienceId={pendingId}
          onConfirm={applyPick}
          onDismiss={() => setPendingId(null)}
        />
      ) : null}
    </ScrollView>
  );
}

function AmbienceCard({
  id,
  icon,
  selected,
  onPress,
}: {
  id: AmbienceId;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, palette } = useTheme();
  const label = en.ambiences[id];
  return (
    <Pressable
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      aria-selected={selected}
      accessibilityLabel={label}
    >
      <View style={[styles.artFrame, { borderColor: selected ? colors.borderStrong : colors.border }]}>
        <View style={[styles.art, { backgroundColor: palette.night }]}>
          <MaterialCommunityIcons name={icon} size={36} color={palette.secondary} />
        </View>
        <LinearGradient
          colors={[
            withAlpha(colors.abyss, 0),
            withAlpha(colors.abyss, 0.78),
            withAlpha(colors.abyss, 0.98),
          ]}
          locations={[0, 0.42, 1]}
          style={styles.caption}
        >
          <Text style={[styles.cardLabel, { color: colors.text }]} numberOfLines={2}>
            {label}
          </Text>
        </LinearGradient>
        {selected ? (
          <View style={[styles.check, { backgroundColor: colors.borderStrong }]}>
            <MaterialCommunityIcons name="check" size={14} color={colors.bg} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export function AmbienceThumbnail({ ambienceId }: { ambienceId: AmbienceId }) {
  const { colors, palette } = useTheme();
  const icon = iconFor(ambienceId);
  return (
    <View
      style={[styles.thumb, { borderColor: colors.border, backgroundColor: palette.night }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <MaterialCommunityIcons name={icon} size={18} color={palette.secondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scrollPage: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingBottom: space.lg },
  card: { width: '31.5%', marginBottom: space.sm },
  artFrame: { borderWidth: 2, borderRadius: 16, overflow: 'hidden' },
  art: { width: '100%', aspectRatio: 0.78, alignItems: 'center', justifyContent: 'center' },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 6,
    paddingTop: 28,
    paddingBottom: 8,
  },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: { fontSize: 11, lineHeight: 14, fontFamily: rpgFont.hud, textAlign: 'center' },
  thumb: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
