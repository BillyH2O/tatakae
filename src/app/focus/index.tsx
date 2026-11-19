import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useActiveSession } from '../../hooks/useActiveSession';
import { useQuery } from '../../hooks/useQuery';
import { touchAmbientPlayback } from '../../services/ambientPlayback';
import { getActiveBreak } from '../../services/sessionService';
import { BreakView } from '../../ui/focus/BreakView';
import { PrepareView } from '../../ui/focus/PrepareView';
import { RunningView } from '../../ui/focus/RunningView';
import { colors, type } from '../../ui/theme/tokens';

/** Focus: the running session when there is one, else a break in progress, else preparation. */
export default function FocusScreen() {
  // A session is tied to a category only, never to a to-do or a habit.
  const { categoryId, minutes } = useLocalSearchParams<{
    categoryId?: string;
    minutes?: string;
  }>();
  const initialMinutes = minutes !== undefined && Number.isInteger(Number(minutes)) ? Number(minutes) : undefined;
  const active = useActiveSession().data;
  const activeBreak = useQuery(['sessions'], getActiveBreak).data;

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => void touchAmbientPlayback(), 50);
      return () => clearTimeout(timer);
    }, []),
  );

  if (active === undefined || activeBreak === undefined) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>…</Text>
      </View>
    );
  }

  if (active) {
    return <RunningView state={active} showAlreadyRunning={false} />;
  }
  if (activeBreak) return <BreakView breakState={activeBreak} />;
  return (
    <View style={styles.prepare}>
      <PrepareView categoryId={categoryId} minutes={initialMinutes} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  prepare: { flex: 1 },
  muted: { ...type.body, color: colors.textMuted },
});
