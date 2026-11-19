import { useEffect } from 'react';

import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';
import { markWhyRead } from '../../services/journalService';
import { WhyScreen } from '../../ui/why/WhyScreen';

export default function MonPourquoiScreen() {
  const db = useDb();

  // Opening the why counts as today's reading.
  useEffect(() => {
    void markWhyRead(db, systemClock);
  }, [db]);

  return <WhyScreen />;
}
