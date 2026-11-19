import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APP_STATE_KEYS } from '../../config/appStateKeys';

import { en } from '../../i18n/en';
import { touchAmbientPlayback } from '../../services/ambientPlayback';
import { appHeaderHeight } from '../../ui/components/AppHeader';
import { TabScene } from '../../ui/components/TabScene';
import { FeatureScreenHeader, HeaderActionRow, HeaderChip } from '../../ui/components/FeatureScreenHeader';
import { TrainingFeatureList } from '../../ui/components/TrainingFeatureList';
import { space, trainingUi } from '../../ui/theme/tokens';
import { trainingFeatures, type TrainingFeatureId } from '../../ui/training/catalog';
import { TrainingViewToggle } from '../../ui/training/TrainingViewToggle';
import { TrainingWorld } from '../../ui/training/TrainingWorld';
import { useTrainingStatus } from '../../ui/training/useTrainingStatus';
import { useTrainingSpots } from '../../ui/training/useTrainingSpots';
import { useTrainingView } from '../../ui/training/useTrainingView';
import { TRAINING_BANNER_STYLE, useBannerStyle } from '../../ui/why/bannerStyle';

const COPY = {
  pomodoro: en.training.pomodoro,
  why: en.training.why,
  quests: en.training.quests,
  appBlocker: en.training.appBlocker,
  journal: en.training.journal,
  competence: en.training.competence,
} as const;

export default function TrainingScreen() {
  const router = useRouter();
  const [look] = useBannerStyle(APP_STATE_KEYS.trainingBannerStyle, TRAINING_BANNER_STYLE);
  const [view, setView] = useTrainingView();
  const insets = useSafeAreaInsets();
  const world = useTrainingSpots();
  const status = useTrainingStatus();
  const [arranging, setArranging] = useState(false);
  const immersive = view === 'immersive';

  const go = (href: Href) => {
    router.push(href);
  };

  const open = (id: TrainingFeatureId) => {
    void touchAmbientPlayback();
    switch (id) {
      case 'pomodoro':
        go('/focus');
        return;
      case 'why':
        go('/mon-pourquoi' as Href);
        return;
      case 'quests':
        go('/quests');
        return;
      case 'appBlocker':
        go('/settings/blocker' as Href);
        return;
      case 'journal':
        go('/journal' as Href);
        return;
      case 'competence':
        go('/competence' as Href);
        return;
    }
  };

  const toggle = <TrainingViewToggle value={view} onChange={setView} />;
  const title = (
    <FeatureScreenHeader
      title={immersive ? '' : en.training.title}
      trailing={
        <HeaderActionRow>
          {immersive && arranging && world.customized ? (
            <HeaderChip icon="restore" accessibilityLabel={en.training.resetSpots} effect="cancel" onPress={world.reset} />
          ) : null}
          {immersive ? (
            <HeaderChip
              icon={arranging ? 'check' : 'cursor-move'}
              accessibilityLabel={arranging ? en.training.doneMoving : en.training.moveCards}
              effect={arranging ? 'confirm' : 'button'}
              onPress={() => setArranging((on) => !on)}
            />
          ) : null}
          {arranging ? null : toggle}
        </HeaderActionRow>
      }
    />
  );

  return (
    <TabScene>
      {immersive ? (
        <View style={styles.screen}>
          <TrainingWorld
            state={status.world}
            editing={arranging}
            glowEffect={look.glowEffect}
            onMove={(key, x, y) => {
              const spot = world.spots.find((s) => s.id === key);
              if (spot) world.move(spot.id, x, y);
            }}
            items={world.spots.map((spot) => ({
              key: spot.id,
              title: COPY[spot.id].title,
              subtitle: COPY[spot.id].subtitle,
              icon: spot.icon,
              count: status.badges[spot.id],
              x: spot.x,
              y: spot.y,
              onPress: () => open(spot.id),
              accessibilityLabel: COPY[spot.id].a11y,
            }))}
          />
          <View style={[styles.overlayTitle, { top: appHeaderHeight(insets.top) }]} pointerEvents="box-none">
            {title}
          </View>
        </View>
      ) : (
        <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {title}
          <TrainingFeatureList
            style={styles.cards}
            look={look}
            items={trainingFeatures.map((feature) => ({
              title: COPY[feature.id].title,
              subtitle: COPY[feature.id].subtitle,
              image: feature.image,
              icon: feature.icon,
              featured: feature.featured,
              onPress: () => open(feature.id),
              accessibilityLabel: COPY[feature.id].a11y,
            }))}
          />
        </ScrollView>
      )}
    </TabScene>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  overlayTitle: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: trainingUi.space.screenX,
    paddingTop: space.xs,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: trainingUi.space.screenX,
    paddingTop: space.xs,
    paddingBottom: trainingUi.space.sectionBottom,
  },
  cards: { flex: 1, marginTop: space.md },
});
