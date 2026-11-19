import { en } from '../../i18n/en';
import { SegmentedControl } from './SegmentedControl';
import type { QuestKindFilter as QuestKindFilterValue } from './QuestKindSelector';

/** Daily habits, special tasks or the admin's campaigns — inline segmented filter (no modal). */
export function QuestKindFilterBar({
  value,
  onChange,
  eventPending = false,
}: {
  value: QuestKindFilterValue;
  onChange: (value: QuestKindFilterValue) => void;
  /** A joined campaign still has quests to do today: a dot on "Event". */
  eventPending?: boolean;
}) {
  const options = [
    { value: 'habits' as const, label: en.quests.filter.daily, icon: 'calendar-check' as const },
    { value: 'tasks' as const, label: en.quests.filter.special, icon: 'flag-checkered' as const },
    {
      value: 'event' as const,
      label: en.quests.filter.event,
      icon: 'calendar-star' as const,
      badge: eventPending,
      accessibilityLabel: eventPending ? en.quests.filter.eventPendingA11y : undefined,
    },
  ];
  return (
    <SegmentedControl
      compact
      options={options}
      value={value}
      onChange={onChange}
      accessibilityLabel={en.quests.filter.a11y}
    />
  );
}
