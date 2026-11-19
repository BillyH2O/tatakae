import { useEffect } from 'react';

import { getProfile } from '../../db/repositories';
import { useActiveSession } from '../../hooks/useActiveSession';
import { useDb } from '../../hooks/useDb';
import { useFocusTotals } from '../../hooks/useFocusTotals';
import { useHeaderData } from '../../hooks/useHeaderData';
import { useRecentDiscipline } from '../../hooks/useDiscipline';
import { useHomeStreak, useNextQuest } from '../../hooks/useHome';
import { useQuery } from '../../hooks/useQuery';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { clearPriorityMissionIfInvalid, ensureOccurrenceHorizon } from '../../services/questService';
import { HomeScreenBody } from '../../ui/home/HomeScreenBody';
import { HomeSystemBody } from '../../ui/home/HomeSystemBody';
import { useHomeLayout } from '../../ui/home/useHomeLayout';
import { useHomeShellSettings } from '../../ui/home/useHomeShellSettings';
import { parseHomeLayout } from '../../ui/home/types';
import { TabScene } from '../../ui/components/TabScene';

export default function HomeScreen() {
  const db = useDb();
  const today = useToday();
  const active = useActiveSession().data;
  const profile = useQuery(['profile'], getProfile).data;
  const header = useHeaderData(today);
  const focusByDay = useFocusTotals(today, today);
  const focusSec = focusByDay ? (focusByDay.get(today) ?? 0) : undefined;
  const weekFocusSec = header?.totals.week.focusSec;
  const streakDays = useHomeStreak(today);
  const discipline = useRecentDiscipline(today);
  const nextQuest = useNextQuest(today);
  const { layout } = useHomeLayout();
  const shell = useHomeShellSettings();
  const name = profile?.displayName?.trim() || en.header.defaultName;

  useEffect(() => {
    void ensureOccurrenceHorizon(db, systemClock, newId).then(() => clearPriorityMissionIfInvalid(db, systemClock));
  }, [db, today]);

  if (!layout || !shell.ready) {
    return <TabScene>{null}</TabScene>;
  }

  if (shell.displayMode === 'system') {
    return (
      <TabScene>
        <HomeSystemBody
          name={name}
          whySlogan={profile?.whySlogan ?? ''}
          nextQuest={nextQuest}
          focusSec={focusSec}
          streakDays={streakDays}
          discipline={discipline}
          level={header}
          active={active}
          soundOn={shell.soundOn}
          onToggleSound={shell.toggleSound}
          onToggleDisplay={shell.toggleDisplayMode}
        />
      </TabScene>
    );
  }

  return (
    <TabScene>
      <HomeScreenBody
        layout={parseHomeLayout(layout)}
        name={name}
        whySlogan={profile?.whySlogan ?? ''}
        nextQuest={nextQuest}
        focusSec={focusSec}
        weekFocusSec={weekFocusSec}
        streakDays={streakDays}
        discipline={discipline}
        active={active}
        flowWash={shell.flowWash}
        soundOn={shell.soundOn}
        onToggleSound={shell.toggleSound}
        onToggleDisplay={shell.toggleDisplayMode}
      />
    </TabScene>
  );
}
