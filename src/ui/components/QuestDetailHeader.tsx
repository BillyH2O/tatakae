import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';

import { en } from '../../i18n/en';
import { DeleteButton } from './DeleteButton';
import { FeatureScreenHeader, HeaderActionRow, HeaderChip } from './FeatureScreenHeader';

interface Props {
  title: string;
  subtitle?: string;
  editing: boolean;
  onCancel: () => void;
  /** Shown beside the title when the page is not editing. */
  actions?: ReactNode;
}

/**
 * Quest page title is the quest name. Header chips for view actions, and Cancel alone while editing:
 * the header scrolls away, so Save lives in `EditSaveDock` at the bottom of the screen.
 */
export function QuestDetailHeader({ title, subtitle, editing, onCancel, actions }: Props) {
  return (
    <FeatureScreenHeader
      showBack
      title={title}
      subtitle={subtitle}
      trailing={
        editing ? (
          <HeaderChip
            icon="close"
            label={en.common.cancel}
            accessibilityLabel={en.common.cancel}
            effect="cancel"
            onPress={onCancel}
          />
        ) : (
          actions
        )
      }
    />
  );
}

/** Pencil chip: always first in a quest header, on the progress page and the Info page alike. */
export function QuestDetailEditAction({ onPress }: { onPress: () => void }) {
  return (
    <HeaderChip
      icon="pencil"
      label={en.quests.detail.edit}
      accessibilityLabel={en.quests.detail.edit}
      onPress={onPress}
    />
  );
}

/** Delete at the end of a quest's edit form, through the shared delete button and confirmation. */
export function QuestDeleteButton({ questTitle, onConfirm }: { questTitle: string; onConfirm: () => void }) {
  return (
    <DeleteButton label={en.quests.detail.delete} body={en.quests.deleteConfirmBody(questTitle)} onConfirm={onConfirm} />
  );
}

/** Edit first, then Info (method description and details), then Data (that habit's record). */
export function QuestDetailActions({
  onEdit,
  onInfo,
  onData,
}: {
  onEdit: () => void;
  onInfo: () => void;
  onData?: () => void;
}) {
  return (
    <HeaderActionRow>
      <QuestDetailEditAction onPress={onEdit} />
      <HeaderChip
        icon="information-outline"
        accessibilityLabel={en.quests.detail.info}
        onPress={onInfo}
      />
      {onData ? (
        <HeaderChip
          icon="chart-timeline-variant"
          accessibilityLabel={en.quests.detail.data}
          onPress={onData}
        />
      ) : null}
    </HeaderActionRow>
  );
}

/** Info page header: Edit, plus Data for a habit, so its record stays one tap away from Info too. */
export function QuestDetailInfoActions({ onEdit, onData }: { onEdit: () => void; onData?: () => void }) {
  return (
    <HeaderActionRow>
      <QuestDetailEditAction onPress={onEdit} />
      {onData ? (
        <HeaderChip icon="chart-timeline-variant" accessibilityLabel={en.quests.detail.data} onPress={onData} />
      ) : null}
    </HeaderActionRow>
  );
}

/** Opens the Info page straight in edit mode when it was reached with `?edit=1`. Runs once. */
export function useEditOnArrival(ready: boolean, startEdit: () => void) {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const started = useRef(false);
  useEffect(() => {
    if (edit !== '1' || !ready || started.current) return;
    started.current = true;
    startEdit();
  }, [edit, ready, startEdit]);
}
