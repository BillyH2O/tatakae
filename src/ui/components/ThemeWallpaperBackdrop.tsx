import { Image, type ImageSource } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect } from 'react';
import type { ImageStyle, StyleProp, ViewStyle } from 'react-native';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { ThemeId } from '../theme/palettes';
import { wallpaperForTheme, wallpaperVideoForTheme, type ThemeWallpaperVideoSource } from '../theme/themeArt';

type VideoContentFit = 'contain' | 'cover' | 'fill';

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
});

export function LoopingWallpaperVideo({
  source,
  style,
  contentFit = 'cover',
  active,
  loop = true,
}: {
  source: ThemeWallpaperVideoSource;
  style: StyleProp<ViewStyle | ImageStyle>;
  contentFit?: VideoContentFit;
  /** False pauses playback without releasing the player (avoids a reload on the next visit). */
  active: boolean;
  /**
   * False plays the clip once and holds its last frame: a video decoded non-stop keeps the
   * phone's decoder and GPU busy, and heats it up.
   */
  loop?: boolean;
}) {
  const { width, height } = useWindowDimensions();
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = loop;
    instance.muted = true;
  });

  useEffect(() => {
    if (!active) {
      player.pause();
      return undefined;
    }
    const start = () => {
      player.play();
    };
    start();
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') start();
    });
    const sourceSub = player.addListener('sourceLoad', () => {
      start();
    });
    return () => {
      statusSub.remove();
      sourceSub.remove();
    };
  }, [active, player]);

  // Web `<video>` is a replaced element: top/left/right/bottom do not stretch it, so it stays at its
  // intrinsic size on a wide window. Explicit viewport size plus object-fit cover fills the screen.
  const webFill = Platform.OS === 'web' ? { width, height } : null;

  return (
    <View style={[style, webFill, Platform.OS === 'web' ? styles.clip : null]} pointerEvents="none">
      <VideoView
        style={webFill ?? StyleSheet.absoluteFill}
        player={player}
        contentFit={contentFit}
        nativeControls={false}
        allowsPictureInPicture={false}
      />
    </View>
  );
}

/** Theme art layer: optional looping home video (Azure); otherwise static image. */
export function ThemeWallpaperBackdrop({
  themeId,
  fallback,
  staticSource,
  style,
  contentPosition = 'top right',
  useVideo = false,
  videoContentFit = 'cover',
}: {
  themeId: ThemeId;
  fallback: ImageSource;
  /** Static image when video is off (e.g. home launcher art). */
  staticSource?: ImageSource;
  style: StyleProp<ViewStyle | ImageStyle>;
  contentPosition?: 'top right' | 'center';
  /** When true, Azure may play the home launcher video if motion is allowed. */
  useVideo?: boolean;
  videoContentFit?: VideoContentFit;
}) {
  const reducedMotion = useReducedMotion();
  const video = useVideo ? wallpaperVideoForTheme(themeId) : null;
  const image = staticSource ?? wallpaperForTheme(themeId) ?? fallback;

  if (video && !reducedMotion) {
    return <LoopingWallpaperVideo source={video} style={style} contentFit={videoContentFit} active />;
  }

  return (
    <Image
      source={image}
      style={style as StyleProp<ImageStyle>}
      contentFit="cover"
      contentPosition={contentPosition}
    />
  );
}
