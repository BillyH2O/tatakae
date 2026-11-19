import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { checklistFlags, encodeChecklistProgress, trackingUnits } from '../../../../domain/tracking';
import { useDb } from '../../../../hooks/useDb';
import { useQuery } from '../../../../hooks/useQuery';
import { useSingleFlight } from '../../../../hooks/useSingleFlight';
import { en } from '../../../../i18n/en';
import { systemClock } from '../../../../services/clock';
import { getTask, setTaskQuestProgress } from '../../../../services/questService';
import { QuestDetailActions, QuestDetailHeader } from '../../../../ui/components/QuestDetailHeader';
import { QuestDetailView } from '../../../../ui/components/QuestDetailView';
import { QuestNotFound } from '../../../../ui/components/QuestNotFound';
import { space } from '../../../../ui/theme/tokens';

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const db = useDb();
  const [busy, run] = useSingleFlight();
  const { data: task, loading } = useQuery(['quests'], async (conn) => (id ? getTask(conn, id) : null));

  if (!task || task.status === 'archived') return <QuestNotFound loading={loading} />;

  const method = task.tracking.method;
  const complete = task.status === 'done';
  const units = trackingUnits(task.tracking, task.progress, complete);
  const checkStored = complete ? task.tracking.target : task.progress;
  const checks = method === 'checklist' ? checklistFlags(task.tracking, checkStored, false) : undefined;
  const saveProgress = (progress: number) => run(() => setTaskQuestProgress(db, systemClock, task.id, progress));

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <QuestDetailHeader
        title={task.title}
        subtitle={en.quests.detail.task}
        editing={false}
        onCancel={() => undefined}
        actions={
          <QuestDetailActions
            onEdit={() => router.push({ pathname: '/quest/task/[id]/info', params: { id: task.id, edit: '1' } } as Href)}
            onInfo={() => router.push({ pathname: '/quest/task/[id]/info', params: { id: task.id } } as Href)}
          />
        }
      />
      <QuestDetailView
        section="progress"
        title={task.title}
        color={task.color}
        icon={task.icon}
        method={method}
        progress={units.done}
        target={units.total}
        unit={task.tracking.unit}
        checks={checks}
        itemLabels={task.tracking.items}
        canAdjust
        busy={busy}
        onAdjust={(next) => void saveProgress(next)}
        onToggleCheck={(index) => {
          const flags = checklistFlags(task.tracking, checkStored, false).slice();
          const current = flags[index];
          if (current === undefined) return;
          flags[index] = !current;
          void saveProgress(encodeChecklistProgress(flags));
        }}
        onReachLevel={method === 'levels' ? (level) => void saveProgress(level) : undefined}
        onMarkDone={() => void saveProgress(task.tracking.target)}
        onReopen={() => void saveProgress(0)}
        rows={[]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
});
