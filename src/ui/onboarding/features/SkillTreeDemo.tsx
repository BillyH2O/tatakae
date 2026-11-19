import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SKILL_DEMO_TEMPLATE_ID, skillDemoStepCount, skillDemoSteps } from '../../../domain/onboardingDemo';
import { findSkillTreeTemplate } from '../../../domain/skillTreeTemplates';
import { objectiveProgress } from '../../../domain/whyProgress';
import { en } from '../../../i18n/en';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space, type } from '../../theme/tokens';
import { WhyRoadmapTreeView } from '../../why/WhyRoadmapTree';
import { useAutoChecks } from './demoMotion';

const t = en.onboarding.features.skill;

/** A calm pace: one step every 1.8 s, then a pause on the full tree. */
const LEAD_MS = 1200;
const STEP_MS = 1800;
const HOLD_MS = 2400;

/**
 * A ready-made skill tree ("Run your first 10k") over the page's competence sky, in the realm's
 * colour: the steps unlock one by one, the current-step halo moving down the tree. Tapping a
 * node's check toggles that step.
 */
export function SkillTreeDemo({ reducedMotion }: { reducedMotion: boolean }) {
  const { colors, palette } = useTheme();
  const template = findSkillTreeTemplate(SKILL_DEMO_TEMPLATE_ID);
  const [done, toggle] = useAutoChecks(skillDemoStepCount(), {
    leadMs: LEAD_MS,
    stepMs: STEP_MS,
    holdMs: HOLD_MS,
    reducedMotion,
  });
  const steps = useMemo(() => skillDemoSteps(done), [done]);
  const progress = objectiveProgress(steps);

  return (
    <View style={styles.skill}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {template?.title ?? ''}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]} accessibilityLiveRegion="polite">
          {t.progress(progress.done, progress.total)}
        </Text>
      </View>
      <WhyRoadmapTreeView steps={steps} color={palette.secondary} onToggleStep={(step) => toggle(step.sortOrder)} />
    </View>
  );
}

const styles = StyleSheet.create({
  skill: { gap: space.lg },
  head: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.md },
  title: { fontFamily: rpgFont.display, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  meta: { ...type.body, fontFamily: rpgFont.hudMedium, textAlign: 'center' },
});
