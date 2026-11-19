import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { playOnboardingSound } from '../audio/playOnboardingSound';
import { FeatureBackdrop } from '../onboarding/features/FeatureLayout';
import { EMBLEM_SIZE, SystemEmblem } from '../onboarding/v7/SystemEmblem';
import { BigLine, Reveal, type SystemLine } from '../onboarding/v7/SystemSpeech';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch, type } from '../theme/tokens';

/** The System's size on an account page: smaller than on the run's big lines, so the form fits. */
const EMBLEM = 128;
const TOP_BAR = 36;

interface Props {
  line: SystemLine;
  note?: string;
  /** A confirmation carried over from the previous page ("Email confirmed"), shown as a chip. */
  notice?: string | null;
  children: ReactNode;
}

/**
 * Full-screen account page in the System run's look (onboarding v7): the plain breathing night, the
 * System in its turning ring above its line in big (the accent lit), a muted line under it, then the
 * form rising in. No art, no app header or tab bar: a chevron back, as on the run's questions.
 */
export function SystemAuthScene({ line, note, notice, children }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { colors, palette } = useTheme();

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.abyss }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FeatureBackdrop reducedMotion={reducedMotion} />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.sm + TOP_BAR, paddingBottom: insets.bottom + space.xl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.head}>
          <View style={styles.emblem} pointerEvents="none">
            <View style={{ transform: [{ scale: EMBLEM / EMBLEM_SIZE }] }}>
              <SystemEmblem flareKey={1} busy={false} reducedMotion={reducedMotion} />
            </View>
          </View>
          <Reveal index={0} reducedMotion={reducedMotion}>
            <BigLine line={line} />
          </Reveal>
          {note ? (
            <Reveal index={1} reducedMotion={reducedMotion}>
              <Text style={[styles.sub, { color: colors.textMuted }]}>{note}</Text>
            </Reveal>
          ) : null}
          {notice ? (
            <Reveal index={1} reducedMotion={reducedMotion}>
              <View
                style={[styles.chip, { borderColor: withAlpha(palette.secondary, 0.6), backgroundColor: withAlpha(palette.secondary, 0.16) }]}
                accessibilityLiveRegion="polite"
              >
                <MaterialCommunityIcons name="check" size={16} color={palette.secondary} />
                <Text style={[styles.chipText, { color: colors.text }]}>{notice}</Text>
              </View>
            </Reveal>
          ) : null}
        </View>
        <Reveal index={2} reducedMotion={reducedMotion} style={styles.form}>
          {children}
        </Reveal>
      </ScrollView>

      <View style={[styles.topBar, { top: insets.top + space.sm }]} pointerEvents="box-none">
        <Pressable
          onPress={() => {
            playOnboardingSound('paper');
            if (router.canGoBack()) router.back();
            else router.replace('/settings/account');
          }}
          hitSlop={10}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={en.common.back}
        >
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: space.lg, gap: space.xl },
  head: { alignItems: 'center', gap: space.md },
  // The emblem is drawn at its run size and scaled: this box is what it takes on the page.
  emblem: { width: EMBLEM, height: EMBLEM, alignItems: 'center', justifyContent: 'center' },
  sub: {
    ...type.body,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: 18,
    borderWidth: 1,
  },
  chipText: { fontFamily: font.bodyMedium, fontSize: 15 },
  form: { gap: space.lg },
  topBar: { position: 'absolute', left: space.md, height: TOP_BAR, justifyContent: 'center' },
  back: { width: touch.min, height: touch.min, alignItems: 'flex-start', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
