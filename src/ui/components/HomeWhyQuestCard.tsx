import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BlurView } from 'expo-blur';
import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { QuestRow } from '../../domain/quests';
import { resolveHabitStyle } from '../../domain/habitStyle';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { homeStage, rpgFont } from '../theme/tokens';
import { tourAnchorRef } from '../tour/tourAnchors';

interface Props {
  slogan: string;
  /** Next open quest of the day; `null`/`undefined` hides the quest row. */
  quest: QuestRow | null | undefined;
}

/** Semi-transparent card on Home: the next quest of the day, then the "why" slogan. */
export function HomeWhyQuestCard({ slogan, quest }: Props) {
  const router = useRouter();
  const { colors, palette } = useTheme();
  const text = slogan.trim() ? slogan.trim() : en.home.why.placeholder;

  const item = quest ? (quest.kind === 'habit' ? quest.habit : quest.task) : null;
  const look = item ? resolveHabitStyle(item) : null;
  const minutes = item && item.tracking.method === 'duration' ? item.tracking.target : null;

  return (
    <View
      ref={tourAnchorRef('quest')}
      collapsable={false}
      style={[
        styles.card,
        // Frosted glass steeped in the realm's background colour, rimmed with its accent.
        {
          backgroundColor: withAlpha(palette.bg, 0.6),
          borderColor: withAlpha(palette.secondary, 0.22),
        },
      ]}
    >
      <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />
      {item && look ? (
        <>
          <Pressable
            onPress={() => router.push('/quests' as Href)}
            style={styles.row}
            accessibilityRole="button"
            accessibilityLabel={en.home.nextQuest.a11y(item.title)}
          >
            <MaterialCommunityIcons
              name={look.icon as keyof typeof MaterialCommunityIcons.glyphMap}
              size={20}
              color={colors.text}
            />
            <Text style={[styles.quest, { color: colors.text }]} numberOfLines={1}>
              {item.title}
            </Text>
            {minutes !== null ? (
              <Text style={[styles.minutes, { color: colors.text }]}>{en.home.nextQuest.minutes(minutes)}</Text>
            ) : null}
            <MaterialCommunityIcons name="chevron-right" size={18} color={withAlpha(colors.text, 0.6)} />
          </Pressable>
          <View style={[styles.divider, { backgroundColor: withAlpha(colors.text, 0.14) }]} />
        </>
      ) : null}

      <Pressable
        onPress={() => router.push('/mon-pourquoi' as Href)}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={en.home.why.openA11y(text)}
      >
        <MaterialCommunityIcons name="bullseye-arrow" size={20} color={colors.text} />
        <Text style={[styles.slogan, { color: colors.text }]} numberOfLines={1}>
          {text}
        </Text>
        <MaterialCommunityIcons name="chevron-right" size={18} color={withAlpha(colors.text, 0.6)} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    marginHorizontal: homeStage.button.marginHorizontal,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  divider: { height: StyleSheet.hairlineWidth },
  slogan: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: rpgFont.hud,
    fontWeight: '400',
  },
  quest: { flex: 1, fontSize: 15, lineHeight: 20, fontFamily: rpgFont.hud },
  minutes: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: rpgFont.hud,
    fontWeight: '400',
  },
});
