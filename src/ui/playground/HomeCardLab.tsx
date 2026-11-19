import { StyleSheet, Text, View } from 'react-native';

import { getProfile } from '../../db/repositories';
import { useNextQuest } from '../../hooks/useHome';
import { useQuery } from '../../hooks/useQuery';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { HomeWhyQuestCard } from '../components/HomeWhyQuestCard';
import { HomeQuestCards } from '../home/HomeQuestCards';
import { useTheme } from '../theme/ThemeProvider';
import { playgroundUi, questUi, rpgFont, space } from '../theme/tokens';
import { PlaygroundGrid, type PlaygroundLayout } from './PlaygroundGrid';

/** Home next-quest + why block: the compact card in use and the quest-card alternative, on real data. */
export function HomeCardLab({ place }: { place: PlaygroundLayout }) {
  const { colors } = useTheme();
  const copy = en.homeCardGallery;
  const slogan = useQuery(['profile'], getProfile).data?.whySlogan ?? '';
  const quest = useNextQuest(useToday());

  return place(
    <View style={styles.menu}>
      <Text style={[styles.body, { color: colors.textMuted }]}>{copy.intro}</Text>
    </View>,
    <PlaygroundGrid>
      <View style={styles.sample}>
        <Text style={[styles.title, { color: colors.text }]}>{copy.compact}</Text>
        <HomeWhyQuestCard slogan={slogan} quest={quest} />
      </View>
      <View style={styles.sample}>
        <Text style={[styles.title, { color: colors.text }]}>{copy.cards}</Text>
        <HomeQuestCards slogan={slogan} quest={quest} />
      </View>
    </PlaygroundGrid>,
  );
}

const styles = StyleSheet.create({
  menu: { gap: space.md, maxWidth: playgroundUi.menuMaxWidth },
  body: {
    fontFamily: rpgFont.hud,
    fontSize: questUi.font.rowMeta + 1,
    lineHeight: 18,
  },
  sample: { gap: space.sm },
  title: {
    fontFamily: rpgFont.display,
    fontSize: questUi.font.section,
  },
});
