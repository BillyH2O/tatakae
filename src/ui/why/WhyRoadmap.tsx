import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { WhyDomain, WhyObjective } from '../../domain/types';
import { appHeaderHeight } from '../components/AppHeader';
import { QuestDetailEditAction, QuestDetailHeader } from '../components/QuestDetailHeader';
import { useSettingsScreenStyles } from '../settings/useSettingsScreenStyles';
import { SkillTreeSky } from './SkillTreeSky';
import { WhyRoadmapTree } from './WhyRoadmapTree';

/**
 * Objective page: the skill tree under the night sky. Edit opens the objective's own edit page (name,
 * category, icon, color, image, delete), like a quest's. Steps are edited from their own page.
 */
export function WhyRoadmap({ domain, objective }: { domain: WhyDomain; objective: WhyObjective }) {
  const router = useRouter();
  const page = useSettingsScreenStyles();
  const headerHeight = appHeaderHeight(useSafeAreaInsets().top);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [contentHeight, setContentHeight] = useState(0);
  const color = objective.color ?? domain.color;

  return (
    <View
      style={styles.screen}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setFrame({ width, height });
      }}
    >
      <ScrollView
        style={styles.screen}
        // The profile strip floats over this page so the sky reaches the top; content starts below it.
        contentContainerStyle={[page.featurePage, { paddingTop: headerHeight }]}
        // Scrolls only when the tree is taller than the screen.
        scrollEnabled={contentHeight > frame.height + 1}
        onContentSizeChange={(_, height) => setContentHeight(height)}
      >
        {/* The night scrolls with the tree and keeps going below it. */}
        <SkillTreeSky
          width={frame.width}
          height={contentHeight > frame.height ? contentHeight : frame.height}
          bandHeight={frame.height}
          accent={color}
        />
        <QuestDetailHeader
          title={objective.title}
          editing={false}
          onCancel={() => undefined}
          actions={
            <QuestDetailEditAction
              onPress={() =>
                router.push({ pathname: '/competence/edit/[id]', params: { id: objective.id } } as Href)
              }
            />
          }
        />
        <WhyRoadmapTree objectiveId={objective.id} steps={objective.steps} color={color} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
