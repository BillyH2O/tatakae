import { LinearGradient } from 'expo-linear-gradient';
import { usePathname, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useHeaderData } from '../../hooks/useHeaderData';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { withAlpha } from '../theme/color';
import {
  buildHomeStripBackdrop,
  buildProfileStripBackdrop,
  headerMaxFontScale,
  homeHud,
  profileStripAvatarOuterSize,
  profileStripUi,
  rpgFont,
  space,
} from '../theme/tokens';
import { tourAnchorRef } from '../tour/tourAnchors';
import { Avatar } from './Avatar';
import { FrostBlur, frostSurface, frostTint } from './Frost';
import { HeaderResourceChip } from './HeaderResourceChip';
import { headerResourceIcons } from './headerResourceIcons';
import { LevelXpBar } from './LevelXpBar';
import { ProfileAvatarFrame } from './ProfileAvatarFrame';

/** Height the strip takes in the flow, for screens drawn under it. */
export function appHeaderHeight(insetTop: number): number {
  return insetTop + homeHud.stripPadding * 2 + profileStripAvatarOuterSize() + space.xs;
}

/**
 * Global profile strip (every screen except onboarding). `frost` swaps the fading wash for a
 * frosted-glass band and frosts the resource capsule (playground comparison).
 */
export function AppHeader({ frost = false }: { frost?: boolean } = {}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const today = useToday();
  const data = useHeaderData(today);
  const { palette, colors } = useTheme();
  // Home has no panel behind its greeting: the strip's wash runs down past the week score instead.
  const onHome = usePathname() === '/';
  const stripBackdrop = useMemo(
    () => (onHome ? buildHomeStripBackdrop(colors) : buildProfileStripBackdrop(colors)),
    [colors, onHome],
  );
  const backdropHeight =
    insets.top +
    homeHud.stripPadding * 2 +
    profileStripAvatarOuterSize() +
    (onHome ? profileStripUi.homeBackdropTail : profileStripUi.backdropTail);

  const level = data?.level;
  const xpInto = data?.xpIntoLevel;
  const xpNext = data?.xpForNext;
  const crystals = data?.crystals;

  return (
    <View
      ref={tourAnchorRef('hud')}
      collapsable={false}
      style={[
        styles.card,
        {
          paddingTop: insets.top + homeHud.stripPadding,
          paddingBottom: homeHud.stripPadding,
          marginTop: 0,
          backgroundColor: 'transparent',
        },
      ]}
    >
      {frost ? (
        <View pointerEvents="none" style={[styles.frostBand, frostSurface(palette)]}>
          <FrostBlur />
        </View>
      ) : (
        <LinearGradient
          pointerEvents="none"
          colors={[...stripBackdrop.colors]}
          locations={[...stripBackdrop.locations]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[styles.backdrop, { height: backdropHeight, marginHorizontal: -homeHud.margin }]}
        />
      )}
      <AppHeaderStrip
        name={data?.displayName ?? en.header.defaultName}
        avatarUri={data?.avatarUri ?? null}
        level={level}
        levelProgress={data?.levelProgress ?? 0}
        xpA11y={xpInto === undefined || xpNext === undefined ? undefined : en.header.xpBarA11y(xpInto, xpNext)}
        frost={frost}
        onProfile={() => router.push('/profile')}
        onQuestBoard={() => router.push('/quest-board')}
        crystals={crystals === undefined ? '…' : String(crystals)}
        crystalsA11y={crystals === undefined ? undefined : en.header.crystalsA11y(crystals)}
        onCrystals={() => router.push('/profile')}
      />
    </View>
  );
}

export interface AppHeaderStripProps {
  name: string;
  avatarUri: string | null;
  /** Hidden while loading. */
  level: number | undefined;
  /** 0..1 inside the current level. */
  levelProgress: number;
  xpA11y?: string;
  /** Resource chips; each one is hidden when its value is omitted. */
  focus?: string;
  focusA11y?: string;
  /** Null hides the screen-time chip (the onboarding demo has no screen time to show). */
  screen?: string | null;
  screenA11y?: string;
  crystals?: string;
  crystalsA11y?: string;
  frost?: boolean;
  /** Without handlers the strip is display only (onboarding demo). */
  onProfile?: () => void;
  onQuestBoard?: () => void;
  onFocus?: () => void;
  onScreen?: () => void;
  onCrystals?: () => void;
}

/** The strip itself, driven by props only: avatar, name, XP bar and level, then the resources. */
export function AppHeaderStrip({
  name,
  avatarUri,
  level,
  levelProgress,
  xpA11y,
  focus,
  focusA11y,
  screen,
  screenA11y,
  crystals,
  crystalsA11y,
  frost = false,
  onProfile,
  onQuestBoard,
  onFocus,
  onScreen,
  onCrystals,
}: AppHeaderStripProps) {
  const { palette, colors } = useTheme();

  const profileText = (
    <>
      <View style={styles.nameCluster}>
        <Text
          style={[styles.name, { color: colors.text }]}
          numberOfLines={1}
          maxFontSizeMultiplier={headerMaxFontScale}
        >
          {name.toUpperCase()}
        </Text>
      </View>
      <LevelXpBar progress={levelProgress} accessibilityLabel={xpA11y} />
      {level !== undefined ? (
        <Text
          style={[styles.level, { color: palette.secondary }]}
          maxFontSizeMultiplier={headerMaxFontScale}
          accessibilityLabel={en.header.levelA11y(level)}
        >
          {en.header.level(level)}
        </Text>
      ) : null}
    </>
  );

  return (
    <View style={styles.identity}>
      <ProfileAvatarFrame
        size={profileStripUi.avatar}
        onPress={onProfile}
        accessibilityRole={onProfile ? 'button' : undefined}
        accessibilityLabel={onProfile ? en.header.openProfile : undefined}
      >
        <Avatar uri={avatarUri} size={profileStripUi.avatar} />
      </ProfileAvatarFrame>

      <View style={styles.identityCopy}>
        {onQuestBoard ? (
          <Pressable
            style={({ pressed }) => [styles.profileText, pressed && styles.pressed]}
            onPress={onQuestBoard}
            accessibilityRole="button"
            accessibilityLabel={en.header.openQuestBoard}
          >
            {profileText}
          </Pressable>
        ) : (
          <View style={styles.profileText}>{profileText}</View>
        )}
        {focus !== undefined || screen != null || crystals !== undefined ? (
          <View
            style={[
              styles.resources,
              {
                backgroundColor: frost ? frostTint(colors.abyss) : withAlpha(colors.abyss, 0.4),
                boxShadow: `0 4px 14px ${withAlpha(colors.abyss, 0.4)}`,
              },
              frost && styles.frostClip,
            ]}
          >
            {frost ? <FrostBlur /> : null}
            {focus !== undefined ? (
              <HeaderResourceChip
                tint={colors.text}
                primary={focus}
                iconImage={headerResourceIcons.focus}
                accessibilityLabel={focusA11y}
                onPress={onFocus}
              />
            ) : null}
            {screen != null ? (
              <HeaderResourceChip
                tint={colors.text}
                primary={screen}
                iconImage={headerResourceIcons.screen}
                accessibilityLabel={screenA11y}
                onPress={onScreen}
              />
            ) : null}
            {crystals !== undefined ? (
              <HeaderResourceChip
                tint={palette.crystal}
                primary={crystals}
                iconImage={headerResourceIcons.crystals}
                accessibilityLabel={crystalsA11y}
                onPress={onCrystals}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    marginBottom: space.xs,
    paddingHorizontal: homeHud.margin,
    overflow: 'visible',
  },
  /** Frosted band behind the whole strip, with a thin rim along its bottom edge. */
  frostBand: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  frostClip: { overflow: 'hidden' },
  backdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    alignSelf: 'stretch',
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minWidth: 0,
    zIndex: 1,
  },
  identityCopy: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minWidth: 0,
  },
  profileText: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  pressed: { opacity: 0.75 },
  nameCluster: {
    flexDirection: 'row',
    alignItems: 'baseline',
    minWidth: 0,
    gap: 6,
  },
  name: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    letterSpacing: 0.25,
    fontFamily: rpgFont.display,
  },
  level: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.35,
    fontFamily: rpgFont.hudMedium,
    fontWeight: '500',
  },
  resources: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: profileStripUi.resourceChipGap,
    flexGrow: 0,
    flexShrink: 1,
    maxWidth: '54%',
    borderRadius: profileStripUi.resourcePlateRadius,
    paddingLeft: profileStripUi.resourcePlatePaddingLeft,
    paddingRight: profileStripUi.resourcePlatePaddingRight,
    paddingVertical: 2,
  },
});
