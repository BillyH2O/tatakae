import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { featureHeaderUi, profileStripUi, radius, rpgFont, space, type } from '../theme/tokens';
import type { IconName } from './Button';

export interface FeatureScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Pushed screens only; root tabs show the title alone. */
  showBack?: boolean;
  onBack?: () => void;
  trailing?: ReactNode;
}

/** Small header action. Stays a chip, never a full-width button. */
export function HeaderChip({
  icon,
  label,
  onPress,
  disabled,
  accessibilityLabel,
  effect = 'button',
  badge = false,
  accent = false,
}: {
  icon: IconName;
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
  effect?: 'button' | 'confirm' | 'cancel';
  /** Small accent dot in the corner (e.g. a filter is active). */
  badge?: boolean;
  /** Green fill, the colour of Resume in the Pomodoro pause menu (e.g. Add Quest). */
  accent?: boolean;
}) {
  const { colors, palette } = useTheme();
  // Confirm reads as the accent, cancel steps back; the plain chip keeps the text color.
  const ink = accent
    ? colors.text
    : effect === 'confirm'
      ? palette.secondary
      : effect === 'cancel'
        ? colors.textMuted
        : colors.text;
  return (
    <Pressable
      onPress={() => {
        playUiEffect(effect);
        onPress();
      }}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [
        chipStyles.chip,
        label ? chipStyles.labeled : chipStyles.iconOnly,
        {
          borderColor: accent || effect === 'confirm' ? withAlpha(palette.secondary, 0.7) : colors.border,
          backgroundColor: accent ? withAlpha(palette.secondary, 0.25) : withAlpha(colors.nightRaised, 0.62),
        },
        disabled && chipStyles.disabled,
        pressed && !disabled && [chipStyles.pressed, { borderColor: colors.borderStrong }],
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-disabled={Boolean(disabled)}
    >
      <MaterialCommunityIcons name={icon} size={20} color={ink} />
      {label ? <Text style={[chipStyles.label, { color: ink }]}>{label}</Text> : null}
      {badge ? (
        <View style={[chipStyles.badge, { backgroundColor: palette.secondary, borderColor: colors.night }]} />
      ) : null}
    </Pressable>
  );
}

/** Page title over the header art. */
export function FeatureScreenHeader({ title, subtitle, showBack, onBack, trailing }: FeatureScreenHeaderProps) {
  const router = useRouter();
  const { colors } = useTheme();

  const goBack = () => {
    playUiEffect('back');
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
  };

  return (
    <View style={styles.shell}>
      <View style={styles.row}>
        {showBack ? (
          <Pressable
            onPress={goBack}
            hitSlop={12}
            style={({ pressed }) => [
              styles.back,
              {
                borderColor: colors.border,
                backgroundColor: withAlpha(colors.nightRaised, 0.62),
              },
              pressed && styles.backPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={en.common.back}
          >
            <MaterialCommunityIcons name="arrow-left" size={featureHeaderUi.size.backIcon} color={colors.text} />
          </Pressable>
        ) : null}
        <View style={styles.main}>
          {title ? (
            <Text
              style={[styles.title, { color: colors.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              accessibilityRole="header"
            >
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { marginBottom: featureHeaderUi.space.bottom },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: {
    width: featureHeaderUi.size.backHeight,
    height: featureHeaderUi.size.backHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: profileStripUi.radius,
    borderWidth: 1,
  },
  backPressed: { opacity: 0.7 },
  main: { flex: 1, minWidth: 0, gap: featureHeaderUi.space.accentGap },
  trailing: { flexShrink: 0 },
  title: {
    fontSize: featureHeaderUi.font.title,
    lineHeight: featureHeaderUi.font.titleLine,
    fontWeight: '600',
    fontFamily: rpgFont.display,
  },
  subtitle: {
    marginTop: space.xs,
    fontSize: featureHeaderUi.font.subtitle,
    lineHeight: featureHeaderUi.font.subtitleLine,
    fontWeight: '500',
    fontFamily: rpgFont.hud,
  },
});

const chipStyles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  labeled: { height: 36, paddingHorizontal: space.sm + 2 },
  iconOnly: { width: 36, height: 36 },
  label: { ...type.caption, fontWeight: '600' },
  pressed: { transform: [{ scale: 0.94 }] },
  disabled: { opacity: 0.4 },
  badge: { position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});

/** One row of header chips (Info, Data, Edit, Add…). */
export function HeaderActionRow({ children }: { children: ReactNode }) {
  return <View style={chipStyles.row}>{children}</View>;
}
