import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getProfile, listWhyPhotos } from '../../db/repositories';
import { useQuery } from '../../hooks/useQuery';
import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { questCard, radius, rpgFont, type } from '../theme/tokens';
import { QuestCardGlow } from '../components/QuestCardGlow';

const THUMB = 56;

/** Compact reminder of the why (cover photo + slogan) that opens the full "My why" page. */
export function WhyNoteLink() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useQuery(['profile'], getProfile);
  const photos = useQuery(['why'], listWhyPhotos);
  const cover = photos.data?.[0];
  const slogan = profile.data?.whySlogan.trim() ?? '';

  return (
    <View style={styles.wrap}>
      <QuestCardGlow color={colors.secondary} paint={colors} done={false} effect="pulsar">
        <Pressable
          onPress={() => {
            playUiEffect('button');
            router.push('/mon-pourquoi' as Href);
          }}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={en.whyPage.openA11y}
        >
          <View style={[styles.thumb, { borderColor: withAlpha(colors.secondary, 0.6), backgroundColor: colors.abyss }]}>
            {cover ? (
              <Image source={{ uri: cover.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <MaterialCommunityIcons name="bullseye-arrow" size={26} color={colors.secondary} />
            )}
          </View>
          <View style={styles.copy}>
            <Text style={[styles.kicker, { color: colors.secondary }]}>{en.journal.whyNote}</Text>
            <Text style={[styles.slogan, { color: slogan ? colors.text : colors.textFaint }]} numberOfLines={2}>
              {slogan || en.home.why.placeholder}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
        </Pressable>
      </QuestCardGlow>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: questCard.shared.glowPad,
    paddingVertical: questCard.shared.glowPad,
    overflow: 'visible',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: questCard.shared.gap,
    paddingLeft: questCard.shared.padLeft,
    paddingRight: questCard.shared.padRight,
    paddingVertical: questCard.shared.padY,
  },
  pressed: { opacity: questCard.shared.pressOpacity },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 2 },
  kicker: { ...type.caption, fontFamily: rpgFont.hud, fontWeight: '700' },
  slogan: { ...type.body, fontFamily: rpgFont.display, fontSize: 17, lineHeight: 22 },
});
