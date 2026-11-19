import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { panelAlpha, space, type } from '../theme/tokens';
import { Panel } from '../components/Panel';
import { ONBOARDING_VERSIONS, useOnboardingVersion, type OnboardingVersion } from './onboardingVersion';

const t = en.onboardingV2.version;

const ICON: Record<OnboardingVersion, keyof typeof MaterialCommunityIcons.glyphMap> = {
  classic: 'book-open-variant',
  v2: 'forum-outline',
  v3: 'shield-star-outline',
  v4: 'sword-cross',
  v5: 'star-four-points-outline',
  v6: 'chat-processing-outline',
  v7: 'animation-outline',
  v8: 'image-filter-hdr',
  v9: 'image-auto-adjust',
  v10: 'image-multiple-outline',
};

/**
 * Admin only: the two onboarding runs, as radio rows. Picking the other run restarts `/onboarding`
 * on its title screen (the route swaps the whole run).
 */
export function OnboardingVersionOptions({ onPicked }: { onPicked?: () => void }) {
  const { colors, palette } = useTheme();
  const [version, setVersion] = useOnboardingVersion();
  return (
    <View style={styles.block}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {t.title}
      </Text>
      {ONBOARDING_VERSIONS.map((option) => {
        const current = option === version;
        return (
          <Pressable
            key={option}
            onPress={() => {
              playUiEffect('filterSmall');
              onPicked?.();
              setVersion(option);
            }}
            accessibilityRole="radio"
            aria-checked={current}
            style={({ pressed }) => [
              styles.option,
              current
                ? { backgroundColor: colors.selected, borderColor: colors.borderStrong }
                : { backgroundColor: withAlpha(colors.night, 0.6), borderColor: withAlpha(colors.text, 0.12) },
              pressed && { opacity: 0.85 },
            ]}
          >
            <MaterialCommunityIcons name={ICON[option]} size={22} color={current ? palette.secondary : colors.textMuted} />
            <View style={styles.text}>
              <Text style={[styles.label, { color: colors.text }]}>{t[option]}</Text>
              <Text style={[styles.detail, { color: colors.textMuted }]}>{t.detail[option]}</Text>
            </View>
            {current ? <MaterialCommunityIcons name="check-circle" size={20} color={palette.secondary} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Admin only: a round button that opens the run picker over the page. */
export function OnboardingVersionSwitch() {
  const { colors, palette } = useTheme();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        onPress={() => {
          playUiEffect('popup');
          setOpen(true);
        }}
        hitSlop={8}
        style={[styles.switch, { borderColor: withAlpha(palette.secondary, 0.6), backgroundColor: withAlpha(colors.night, 0.75) }]}
        accessibilityRole="button"
        accessibilityLabel={t.a11y}
      >
        <MaterialCommunityIcons name="swap-horizontal" size={18} color={palette.secondary} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={[styles.scrim, { backgroundColor: withAlpha(colors.abyss, 0.7) }]} onPress={close} accessibilityRole="button">
          {/* Taps on the panel stay on it. */}
          <Pressable onPress={() => undefined}>
            <Panel alpha={panelAlpha.solid}>
              <OnboardingVersionOptions onPicked={close} />
            </Panel>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  switch: { alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 17, borderWidth: 1 },
  scrim: { flex: 1, justifyContent: 'center', padding: space.xl },
  block: { gap: space.xs },
  title: { ...type.title, fontSize: 22, textAlign: 'center', marginBottom: space.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.md,
    borderRadius: 16,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 2 },
  label: { fontFamily: font.bodyMedium, fontSize: 17 },
  detail: { ...type.caption },
});
