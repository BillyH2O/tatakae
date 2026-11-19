import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useHeaderData } from '../../hooks/useHeaderData';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { FeatureScreenHeader } from '../components/FeatureScreenHeader';
import { LevelXpBar } from '../components/LevelXpBar';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space, type } from '../theme/tokens';
import { QuestBoardSections } from './QuestBoardSections';

const BOARD_ART = require('../../../assets/images/training/quests-banner.webp') as ImageSource;

/** Level, this week's quests and the admin's limited-time quests, on the village notice board. */
export function QuestBoardScreen() {
  const { colors } = useTheme();
  const header = useHeaderData(useToday());

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <FeatureScreenHeader title={en.questBoard.title} showBack />

      <View style={[styles.hero, { borderColor: withAlpha(colors.secondary, 0.35) }]}>
        <Image source={BOARD_ART} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right" />
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', withAlpha(colors.abyss, 0.55), withAlpha(colors.abyss, 0.94)]}
          locations={[0.15, 0.55, 1]}
          start={{ x: 0.7, y: 0 }}
          end={{ x: 0.2, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {header ? (
          <View
            style={styles.heroCopy}
            accessible
            accessibilityLabel={en.questBoard.xpA11y(header.level, header.xpIntoLevel, header.xpForNext)}
          >
            <Text style={[styles.level, { color: colors.text }]}>{en.questBoard.level(header.level)}</Text>
            <LevelXpBar progress={header.levelProgress} />
            <Text style={[styles.xp, { color: colors.secondary }]}>
              {en.questBoard.xpToNext(header.xpIntoLevel, header.xpForNext)}
            </Text>
          </View>
        ) : null}
      </View>

      <QuestBoardSections />

      <View style={styles.sources}>
        <Text style={[styles.sourcesTitle, { color: colors.textMuted }]}>{en.questBoard.sourcesTitle}</Text>
        {en.questBoard.sources.map((line) => (
          <Text key={line} style={[styles.note, { color: colors.textMuted }]}>
            {line}
          </Text>
        ))}
        <Text style={[styles.note, { color: colors.textFaint }]}>{en.questBoard.sourcesNote}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.md },
  hero: {
    height: 172,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroCopy: { padding: space.lg, gap: space.xs + 2, maxWidth: 260 },
  level: { fontFamily: rpgFont.display, fontSize: 34, lineHeight: 38 },
  xp: { fontFamily: rpgFont.hudMedium, fontSize: 13, lineHeight: 16, fontVariant: ['tabular-nums'] },
  note: { ...type.caption },
  sources: { gap: 2, marginTop: space.md },
  sourcesTitle: { ...type.caption, fontFamily: rpgFont.hudMedium, marginBottom: 2 },
});
