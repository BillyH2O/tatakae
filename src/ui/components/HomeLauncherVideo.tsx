import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Platform, useWindowDimensions, View } from 'react-native';

import type { ThemeWallpaperVideoSource } from '../theme/themeArt';

type VideoContentFit = 'contain' | 'cover' | 'fill';

/** ~30 fps reverse scrub (no native reverse playback in expo-video). */
const REVERSE_STEP_SEC = 1 / 30;
const REVERSE_TICK_MS = 1000 / 30;

function clearReverseTimer(timerRef: { current: ReturnType<typeof setInterval> | null }) {
  if (timerRef.current) {
    clearInterval(timerRef.current);
    timerRef.current = null;
  }
}

function runReverseSegment(
  player: VideoPlayer,
  timerRef: { current: ReturnType<typeof setInterval> | null },
  onDone: () => void,
) {
  player.pause();
  const duration = player.duration;
  if (!Number.isFinite(duration) || duration <= 0) {
    onDone();
    return;
  }
  player.currentTime = Math.max(0, duration - REVERSE_STEP_SEC);
  clearReverseTimer(timerRef);
  timerRef.current = setInterval(() => {
    const next = player.currentTime - REVERSE_STEP_SEC;
    if (next <= 0) {
      player.currentTime = 0;
      clearReverseTimer(timerRef);
      onDone();
    } else {
      player.currentTime = next;
    }
  }, REVERSE_TICK_MS);
}

/** Home launcher: forward → reverse → forward → … */
export function HomeLauncherVideo({
  source,
  style,
  contentFit = 'cover',
}: {
  source: ThemeWallpaperVideoSource;
  style: StyleProp<ViewStyle>;
  contentFit?: VideoContentFit;
}) {
  const { width, height } = useWindowDimensions();
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = false;
    instance.muted = true;
  });

  const forwardActiveRef = useRef(false);
  const playbackStartedRef = useRef(false);
  const reverseTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const startForward = () => {
      forwardActiveRef.current = true;
      player.currentTime = 0;
      player.play();
    };

    const tryStart = () => {
      if (playbackStartedRef.current) return;
      const duration = player.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      playbackStartedRef.current = true;
      startForward();
    };

    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') {
        tryStart();
      }
    });

    const sourceSub = player.addListener('sourceLoad', () => {
      tryStart();
    });

    const endSub = player.addListener('playToEnd', () => {
      if (!forwardActiveRef.current) return;
      forwardActiveRef.current = false;
      runReverseSegment(player, reverseTimerRef, startForward);
    });

    tryStart();

    return () => {
      statusSub.remove();
      sourceSub.remove();
      endSub.remove();
      clearReverseTimer(reverseTimerRef);
      player.pause();
    };
  }, [player]);

  return (
    <View style={[style, { width, height, overflow: 'hidden' }]} pointerEvents="none">
      <VideoView
        style={{ width, height }}
        player={player}
        contentFit={contentFit}
        nativeControls={false}
        allowsPictureInPicture={false}
        {...(Platform.OS === 'android' ? { surfaceType: 'textureView' as const } : {})}
      />
    </View>
  );
}
