import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { ListGroup, ListRow } from './ListRow';
import { QuestFilterCell } from './QuestFilterCell';
import { SessionFocusModal } from './SessionFocusModal';

/** `event`: the admin's campaigns (Winter Arc…), apart from the player's own habits and tasks. */
export type QuestKindFilter = 'habits' | 'tasks' | 'event';

const OPTIONS: readonly { value: QuestKindFilter; label: string; icon: 'calendar-check' | 'flag-checkered' | 'calendar-star' }[] = [
  { value: 'habits', label: en.quests.filter.daily, icon: 'calendar-check' },
  { value: 'tasks', label: en.quests.filter.special, icon: 'flag-checkered' },
  { value: 'event', label: en.quests.filter.event, icon: 'calendar-star' },
];

interface Props {
  value: QuestKindFilter;
  onChange: (value: QuestKindFilter) => void;
  compact?: boolean;
}

function labelFor(value: QuestKindFilter): string {
  return value === 'habits' ? en.quests.filter.daily : value === 'tasks' ? en.quests.filter.special : en.quests.filter.event;
}

/** Mission type (daily habits vs special tasks) as a list row + picker modal. */
export function QuestKindSelector({ value, onChange, compact }: Props) {
  const { colors: theme } = useTheme();
  const [open, setOpen] = useState(false);
  const current = labelFor(value);

  const pick = (next: QuestKindFilter) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <>
      {compact ? (
        <QuestFilterCell
          value={current}
          icon="script-text-outline"
          onPress={() => setOpen(true)}
          accessibilityLabel={en.quests.filter.kindRowA11y(current)}
        />
      ) : (
        <ListRow
          icon="script-text-outline"
          label={en.quests.filter.a11y}
          value={current}
          onPress={() => setOpen(true)}
          accessibilityLabel={en.quests.filter.kindRowA11y(current)}
        />
      )}
      <SessionFocusModal
        visible={open}
        onClose={() => setOpen(false)}
        wide
        badgeIcon="sword-cross"
        title={en.quests.filter.a11y}
        actions={[{ label: en.common.cancel, variant: 'ghost', onPress: () => setOpen(false) }]}
      >
        <ScrollView
          style={styles.scroll}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <ListGroup>
            {OPTIONS.map((option, index) => {
              const selected = value === option.value;
              return (
                <ListRow
                  key={option.value}
                  icon={option.icon}
                  label={option.label}
                  selected={selected}
                  separated={index > 0}
                  showChevron={false}
                  trailing={
                    selected ? <MaterialCommunityIcons name="check" size={18} color={theme.text} /> : undefined
                  }
                  onPress={() => pick(option.value)}
                  accessibilityLabel={en.quests.filter.kindOptionA11y(option.label, selected)}
                />
              );
            })}
          </ListGroup>
        </ScrollView>
      </SessionFocusModal>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 280 },
});
