import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { homeStage, rpgFont } from '../theme/tokens';

interface Props {
  slogan: string;
  /** `centered`: no icon, kicker and slogan centred on the screen. */
  centered?: boolean;
  /** Compact left-aligned line for the bottom dock. */
  compact?: boolean;
  /** Large slogan over the bottom fade (UI 2). */
  hero?: boolean;
}

/** User objective teaser on Home; opens the full "why" editor. */
export function HomeWhyCard({ slogan, centered, compact, hero }: Props) {
  const router = useRouter();
  const { colors, palette } = useTheme();
  const text = slogan.trim() ? slogan.trim() : en.home.why.placeholder;

  return (
    <Pressable
      onPress={() => router.push('/mon-pourquoi' as Href)}
      style={compact ? styles.pressCompact : centered ? styles.pressCentered : hero ? styles.pressHero : styles.press}
      accessibilityRole="button"
      accessibilityLabel={en.home.why.openA11y(text)}
    >
      {centered || compact ? null : (
        <MaterialCommunityIcons
          name="bullseye-arrow"
          size={hero ? homeStage.why.icon : 26}
          color={palette.secondary}
        />
      )}
      <View style={compact ? styles.copyCompact : centered ? styles.copyCentered : hero ? styles.copyHero : styles.copy}>
        <Text
          style={[
            hero ? styles.kickerHero : compact ? styles.kickerCompact : styles.kicker,
            centered && styles.center,
            {
              color: hero
                ? withAlpha(colors.text, homeStage.why.kickerAlpha)
                : compact
                  ? colors.textMuted
                  : palette.secondary,
            },
          ]}
        >
          {en.home.why.kicker}
        </Text>
        <Text
          style={[
            hero ? styles.sloganHero : compact ? styles.sloganCompact : styles.slogan,
            centered && styles.center,
            { color: colors.text },
          ]}
          numberOfLines={2}
        >
          {text}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  press: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  copy: { flex: 1, gap: 2 },
  pressHero: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    alignSelf: 'stretch',
    gap: homeStage.why.gap,
    paddingHorizontal: homeStage.button.marginHorizontal,
    marginBottom: homeStage.why.marginBottom,
  },
  pressCentered: { alignItems: 'center', paddingVertical: 4 },
  copyCentered: { alignItems: 'center', gap: 2 },
  center: { textAlign: 'center' },
  pressCompact: { flex: 1, minWidth: 0, justifyContent: 'center' },
  copyCompact: { gap: 1 },
  kicker: { fontSize: 14, lineHeight: 17, fontFamily: rpgFont.hud, fontWeight: '700' },
  kickerCompact: { fontSize: 11, lineHeight: 13, fontFamily: rpgFont.hud, fontWeight: '600' },
  slogan: { fontSize: 17, lineHeight: 21, fontFamily: rpgFont.display, fontWeight: '600' },
  sloganCompact: { fontSize: 15, lineHeight: 18, fontFamily: rpgFont.display, fontWeight: '700' },
  copyHero: { flex: 1, gap: homeStage.why.copyGap },
  kickerHero: {
    fontSize: homeStage.why.kickerSize,
    lineHeight: homeStage.why.kickerLine,
    fontFamily: rpgFont.hud,
    fontWeight: homeStage.why.kickerWeight,
  },
  sloganHero: {
    fontSize: homeStage.why.sloganSize,
    lineHeight: homeStage.why.sloganLine,
    fontFamily: homeStage.why.family,
    fontWeight: homeStage.why.sloganWeight,
  },
});
