import { type Href, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { listCategories } from '../../db/repositories';
import { isQuestComplete, questCategoryId, questLookFor, type QuestRow } from '../../domain/quests';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { playCheckHaptic } from '../../services/feedback';
import { toggleOccurrenceComplete, toggleTaskComplete } from '../../services/questService';
import { QuestCard } from '../components/QuestCard';
import { QuestJournalRow } from '../components/QuestJournalRow';
import { useTheme } from '../theme/ThemeProvider';
import { homeStage } from '../theme/tokens';

interface Props {
  slogan: string;
  /** Next open quest of the day; `null` once every quest is done, `undefined` while loading. */
  quest: QuestRow | null | undefined;
}

/**
 * Home alternative to `HomeWhyQuestCard`: the next quest as the real quest card (checking it off
 * brings the following one; nothing once all are done), then the why as a card with a target icon
 * and its slogan only, no check.
 */
export function HomeQuestCards({ slogan, quest }: Props) {
  const router = useRouter();
  const db = useDb();
  const today = useToday();
  const { palette } = useTheme();
  const categories = useQuery(['categories'], listCategories).data;
  const text = slogan.trim() ? slogan.trim() : en.home.why.placeholder;

  const questCard = (row: QuestRow) => {
    const categoryId = questCategoryId(row);
    const category = categories?.find((item) => item.id === categoryId) ?? null;
    const look = questLookFor(row, category);
    const tracking = row.kind === 'task' ? row.task.tracking : row.habit.tracking;
    const toggle = () => {
      if (!isQuestComplete(row)) playCheckHaptic();
      return row.kind === 'task'
        ? toggleTaskComplete(db, systemClock, row.task.id, today)
        : toggleOccurrenceComplete(db, systemClock, row.occurrence.id);
    };
    return (
      <QuestJournalRow
        // A new key per quest, so the next one starts fresh instead of reusing the finished card.
        key={row.kind === 'task' ? row.task.id : row.occurrence.id}
        title={row.kind === 'task' ? row.task.title : row.habit.title}
        color={look.color}
        icon={look.icon}
        tracking={tracking}
        progress={row.kind === 'task' ? row.task.progress : row.occurrence.progress}
        complete={isQuestComplete(row)}
        category={category?.name ?? en.focus.prepare.uncategorized}
        colorMode="full"
        glowEffect="pulsar"
        glowEffectDone="travel"
        iconTone="white"
        quit={row.kind === 'habit' && row.habit.polarity === 'quit'}
        onOpen={() => router.push('/quests' as Href)}
        onToggle={tracking.method === 'duration' ? undefined : () => void toggle()}
      />
    );
  };

  return (
    <View style={styles.stack}>
      {quest ? questCard(quest) : null}
      <QuestCard
        title={text}
        color={palette.secondary}
        icon="bullseye-arrow"
        done={0}
        total={1}
        chrome="glow"
        iconTone="white"
        // An empty entry body: the slogan alone, no counter, bar or check.
        description={<View />}
        onPress={() => router.push('/mon-pourquoi' as Href)}
        openLabel={en.home.why.openA11y(text)}
        toggleLabel=""
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { alignSelf: 'stretch', marginHorizontal: homeStage.button.marginHorizontal },
});
