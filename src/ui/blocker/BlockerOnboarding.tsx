import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { Button } from '../components/Button';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const STEPS: readonly { icon: IconName; title: string; body: string }[] = [
  { icon: 'apps', title: en.blocker.onboarding.step1Title, body: en.blocker.onboarding.step1Body },
  { icon: 'timer-sand', title: en.blocker.onboarding.step2Title, body: en.blocker.onboarding.step2Body },
  { icon: 'chart-bar', title: en.blocker.onboarding.step3Title, body: en.blocker.onboarding.step3Body },
];

/** First visit: what the App Blocker does. "Maybe Later" enables nothing. */
export function BlockerOnboarding({
  busy,
  onSetup,
  onLater,
}: {
  busy: boolean;
  onSetup: () => void;
  onLater: () => void;
}) {
  const { colors: theme } = useTheme();
  return (
    <View style={styles.root}>
      <MaterialCommunityIcons name="shield-lock-outline" size={56} color={theme.secondary} style={styles.badge} />
      <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
        {en.blocker.onboarding.title}
      </Text>
      <Text style={[styles.body, { color: theme.textMuted }]}>{en.blocker.onboarding.intro}</Text>
      <View style={styles.steps}>
        {STEPS.map((step, index) => (
          <View key={step.title} style={styles.step} accessible accessibilityLabel={`${index + 1}. ${step.title}. ${step.body}`}>
            <MaterialCommunityIcons name={step.icon} size={28} color={theme.secondary} />
            <View style={styles.stepText}>
              <Text style={[styles.stepTitle, { color: theme.text }]}>{step.title}</Text>
              <Text style={[styles.body, { color: theme.textMuted }]}>{step.body}</Text>
            </View>
          </View>
        ))}
      </View>
      <Button label={en.blocker.onboarding.setup} large loading={busy} disabled={busy} onPress={onSetup} />
      <Button label={en.blocker.onboarding.later} variant="ghost" disabled={busy} onPress={onLater} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  badge: { alignSelf: 'center' },
  title: { ...type.title, textAlign: 'center' },
  body: { ...type.body },
  steps: { gap: space.md },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepText: { flex: 1, gap: space.xs },
  stepTitle: { ...type.h2 },
});
