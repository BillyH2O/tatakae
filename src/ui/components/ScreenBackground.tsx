import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { usePathname } from 'expo-router';
import { useMemo, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  focusBreakTone,
  focusMapId,
  focusPauseDim,
  focusPrepareBackdrop,
  focusCustomUri,
  subscribeFocusBreakTone,
  subscribeFocusCustomUri,
  subscribeFocusMap,
  subscribeFocusPauseDim,
  subscribeFocusPrepareBackdrop,
} from '../focus/sessionChrome';
import { ChronoBackdrop } from '../focus/running/ChronoBackdrop';
import { TIME_RIFT_MAP_ID } from '../focus/prepare/maps';
import { homeLandscapeUri, subscribeHomeShell } from '../home/homeShellChrome';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { homeLauncherThemeId, launcherForTheme, launcherVideoForTheme } from '../theme/themeArt';
import { ThemeWallpaperBackdrop, LoopingWallpaperVideo } from './ThemeWallpaperBackdrop';
import {
  buildHomeTopFade,
  buildPageHeaderBackdrop,
  focusPauseVeil,
  homeStage,
  usesLandscapeBackground,
  usesPomodoroBackground,
  hidesPageHeaderArt,
  veil as veils,
} from '../theme/tokens';
import { PortalShellBackground } from './PortalShellBackground';

const HOME_LANDSCAPE = require('../../../assets/images/launcher/home-default.webp');
const DEFAULT_HEADER_IMAGE = require('../../../assets/images/background.webp') as ImageSource;

/** Per-route header art; routes not listed use the default. */
const HEADER_IMAGES: Readonly<Record<string, ImageSource>> = {
  '/leaderboard': require('../../../assets/images/onboarding/13-confidence-arena.webp') as ImageSource,
};

function headerImageForPath(pathname: string): ImageSource {
  const match = Object.keys(HEADER_IMAGES).find((prefix) => pathname.startsWith(prefix));
  return (match && HEADER_IMAGES[match]) || DEFAULT_HEADER_IMAGE;
}

/** Home: landscape. Focus: abstract time décor in the active palette. Else: header art fading into flat `colors.bg`. */
export function ScreenBackground({
  veil = veils.fallback,
  scene = 'route',
}: {
  veil?: number;
  /**
   * Theme preview forces a screen the current route does not match: the Home landscape, the Focus
   * prepare screen, or a plain page (Training, Stats: header art over the realm's night).
   */
  scene?: 'route' | 'home' | 'prepare' | 'page';
}) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors, themeId } = useTheme();
  const pageHeaderBackdrop = useMemo(() => buildPageHeaderBackdrop(colors), [colors]);
  const homeTopFade = useMemo(() => buildHomeTopFade(colors), [colors]);
  const paused = useSyncExternalStore(subscribeFocusPauseDim, focusPauseDim, focusPauseDim);
  const resting = useSyncExternalStore(subscribeFocusBreakTone, focusBreakTone, focusBreakTone);
  const mapId = useSyncExternalStore(subscribeFocusMap, focusMapId, focusMapId);
  const customFocusUri = useSyncExternalStore(subscribeFocusCustomUri, focusCustomUri, focusCustomUri);
  const prepare = useSyncExternalStore(subscribeFocusPrepareBackdrop, focusPrepareBackdrop, focusPrepareBackdrop);
  const customHomeUri = useSyncExternalStore(subscribeHomeShell, homeLandscapeUri, () => null);
  const reducedMotion = useReducedMotion();
  const showPomodoro = scene === 'route' && usesPomodoroBackground(pathname) && !prepare;
  const showHome = scene === 'home' || (scene === 'route' && usesLandscapeBackground(pathname));
  const homeThemeId = homeLauncherThemeId();
  // A photo the user uploaded wins over the theme art and its animation.
  const launcherVideo = customHomeUri ? null : launcherVideoForTheme(homeThemeId);
  const showLauncherVideo = launcherVideo != null && !reducedMotion;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {showPomodoro ? (
        <>
          {mapId === TIME_RIFT_MAP_ID || !customFocusUri ? (
            <ChronoBackdrop paused={paused} tone={resting ? 'break' : 'focus'} />
          ) : (
            <>
              <Image source={{ uri: customFocusUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.abyss, veils.focus) }]} />
              {resting ? (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.secondary, 0.22) }]} />
              ) : null}
            </>
          )}
          {paused ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.nightRaised, focusPauseVeil) }]} />
          ) : null}
        </>
      ) : null}

      {showHome ? (
        <>
          <Image
            source={customHomeUri ? { uri: customHomeUri } : (launcherForTheme(homeThemeId) ?? HOME_LANDSCAPE)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={homeStage.landscape.contentPosition}
          />
        </>
      ) : null}

      {/* Mounted on Home only: a hidden player still holds the decoder and its surface. */}
      {showHome && showLauncherVideo && launcherVideo ? (
        <View style={[StyleSheet.absoluteFill, styles.video]} collapsable={false}>
          <LoopingWallpaperVideo
            source={launcherVideo}
            active
            loop={false}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        </View>
      ) : null}

      {showHome ? (
        <>
          <LinearGradient
            colors={[
              withAlpha(colors.abyss, homeStage.landscape.topAlpha),
              withAlpha(colors.abyss, homeStage.landscape.midAlpha),
              withAlpha(colors.abyss, homeStage.landscape.clearAlpha),
              withAlpha(colors.abyss, homeStage.landscape.bottomAlpha),
            ]}
            locations={homeStage.landscape.locations}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={[...homeTopFade.colors]}
            locations={[...homeTopFade.locations]}
            style={[styles.topFade, { height: homeTopFade.height }]}
          />
        </>
      ) : null}

      {!showPomodoro && !showHome ? (
        <>
          <PortalShellBackground />
          {hidesPageHeaderArt(pathname) ? null : (
          <View style={[styles.band, { height: insets.top + pageHeaderBackdrop.height }]}>
            <ThemeWallpaperBackdrop
              themeId={themeId}
              fallback={headerImageForPath(pathname)}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              colors={pageHeaderBackdrop.fade}
              locations={pageHeaderBackdrop.fadeLocations}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              colors={pageHeaderBackdrop.sideWash}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </View>
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  video: { overflow: 'hidden' },
});
