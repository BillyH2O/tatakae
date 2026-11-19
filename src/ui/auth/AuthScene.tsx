import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch, type } from '../theme/tokens';

/**
 * Portrait art, shown in the band above the form: cropped from the top (the pact, whose subject is
 * mid-height, from its centre), so a page with several fields keeps the subject in view.
 */
const ART = {
  realm: require('../../../assets/images/launcher/ruin.webp') as ImageSource,
  hero: require('../../../assets/images/onboarding/03-who-is-fighting.webp') as ImageSource,
  pact: require('../../../assets/images/onboarding/14-oath-handshake.webp') as ImageSource,
  road: require('../../../assets/images/onboarding/05-before-you-set-out.webp') as ImageSource,
};

export type AuthArt = keyof typeof ART;

interface Props {
  art: AuthArt;
  title: string;
  note?: string;
  /** A confirmation carried over from the previous page ("Password saved"). */
  notice?: string | null;
  children: ReactNode;
}

/** How far the title rides up on the art's fade, as on the onboarding's banner questions. */
const BANNER_OVERLAP = 48;
/** The art band never shrinks below this share of the screen (tall form, keyboard open). */
const BANNER_MIN = 0.26;

/**
 * Full-screen account page, laid out like the onboarding's banner questions: the art is a band on
 * top that fades into the realm's night, and the form sits on the plain colour below it, never over
 * the picture. The band takes whatever room the form leaves. No app header or tab bar here.
 */
export function AuthScene({ art, title, note, notice, children }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const { colors, palette } = useTheme();
  const veil = [withAlpha(colors.abyss, 0.5), withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0), colors.abyss] as const;

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.abyss }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={[styles.banner, { minHeight: Math.round(screen.height * BANNER_MIN) + BANNER_OVERLAP }]} pointerEvents="none">
          <Image
            source={ART[art]}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={art === 'pact' ? 'center' : 'top'}
            transition={200}
          />
          <LinearGradient colors={veil} locations={[0, 0.22, 0.6, 1]} style={StyleSheet.absoluteFill} />
        </View>
        <View style={styles.form}>
          <View style={styles.head}>
            <Text style={[styles.title, { color: colors.text, textShadowColor: withAlpha(colors.abyss, 0.9) }]} accessibilityRole="header">
              {title}
            </Text>
            {note ? <Text style={[styles.note, { color: colors.textMuted }]}>{note}</Text> : null}
            {notice ? (
              <View style={styles.notice} accessibilityLiveRegion="polite">
                <MaterialCommunityIcons name="check-circle-outline" size={18} color={palette.secondary} />
                <Text style={[styles.noticeText, { color: colors.text }]}>{notice}</Text>
              </View>
            ) : null}
          </View>
          {children}
        </View>
      </ScrollView>

      <View style={[styles.hud, { paddingTop: insets.top + space.sm }]} pointerEvents="box-none">
        <Pressable
          onPress={() => {
            playUiEffect('back');
            if (router.canGoBack()) router.back();
            else router.replace('/settings/account');
          }}
          hitSlop={8}
          style={({ pressed }) => [styles.back, { backgroundColor: withAlpha(colors.abyss, 0.45) }, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={en.common.back}
        >
          <MaterialCommunityIcons name="chevron-left" size={26} color={colors.text} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Text action under a form ("Forgot password?", "Create an account"). */
export function AuthLink({
  label,
  prompt,
  onPress,
  disabled,
  align = 'left',
}: {
  label: string;
  prompt?: string;
  onPress: () => void;
  disabled?: boolean;
  align?: 'left' | 'right' | 'center';
}) {
  const { colors, palette } = useTheme();
  return (
    <View style={[styles.linkRow, align === 'right' && styles.right, align === 'center' && styles.center]}>
      {prompt ? <Text style={[styles.linkPrompt, { color: colors.textMuted }]}>{prompt}</Text> : null}
      <Pressable
        onPress={() => {
          playUiEffect('button');
          onPress();
        }}
        disabled={disabled}
        hitSlop={10}
        accessibilityRole="link"
        style={({ pressed }) => [styles.link, (pressed || disabled) && styles.pressed]}
      >
        <Text style={[styles.linkText, { color: disabled ? colors.textFaint : palette.secondary }]}>{label}</Text>
      </Pressable>
    </View>
  );
}

/** Server error under the form, read out by screen readers. */
export function AuthError({ message }: { message: string | null }) {
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <Text style={[styles.error, { color: colors.danger }]} accessibilityLiveRegion="assertive" accessibilityRole="alert">
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hud: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.md, paddingBottom: space.xs },
  back: { width: touch.min, height: touch.min, borderRadius: touch.min / 2, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  content: { flexGrow: 1 },
  /** Fills the room the form leaves; its foot fades into the night under the title. */
  banner: { flex: 1, overflow: 'hidden', marginBottom: -BANNER_OVERLAP },
  form: { paddingHorizontal: space.xl, gap: space.lg },
  head: { gap: space.sm, marginBottom: space.xs },
  title: {
    fontFamily: font.title,
    fontSize: 34,
    lineHeight: 40,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  note: { ...type.body, fontFamily: font.body },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs },
  noticeText: { ...type.body, flex: 1 },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  right: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center' },
  link: { minHeight: touch.min, justifyContent: 'center' },
  linkPrompt: { ...type.body },
  linkText: { ...type.body, fontFamily: font.bodyMedium, fontWeight: '600' },
  error: { ...type.body, fontFamily: font.bodyMedium },
});
