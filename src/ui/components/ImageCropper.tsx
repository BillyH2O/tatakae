import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Slider from '@react-native-community/slider';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { clampZoom, coverScale, cropRect, fitFrame, zoomOffset, type Size } from '../../domain/imageCrop';
import { en } from '../../i18n/en';
import { cropImageFile, readImageSize } from '../../services/imageCropService';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, touch, type } from '../theme/tokens';
import { Button } from './Button';
import { createCropGesture, type CropView } from './cropGesture';
import { SegmentedControl } from './SegmentedControl';

const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

export type CropAspect = { label: string; value: number };

/** How a use case crops: the frame shapes offered (first is the default), the mask, and the saved width. */
export type CropPreset = {
  aspects: readonly CropAspect[];
  shape: 'circle' | 'rect';
  outputWidth: number;
};

export const CROP_PRESETS = {
  /** Round profile photo. */
  avatar: { aspects: [{ label: '1:1', value: 1 }], shape: 'circle', outputWidth: 512 },
  /** "My why" gallery: the hero is wide or tall depending on the layout, so the user picks. */
  why: {
    aspects: [
      { label: '4:5', value: 4 / 5 },
      { label: '1:1', value: 1 },
      { label: '16:9', value: 16 / 9 },
    ],
    shape: 'rect',
    outputWidth: 1440,
  },
  /** Wallpaper of a skill card (wide banner). */
  card: { aspects: [{ label: '2:1', value: 2 }], shape: 'rect', outputWidth: 1600 },
} as const satisfies Record<string, CropPreset>;

/** Full-screen wallpaper (Home background): the frame takes the screen's own shape. */
export function screenCropPreset(screen: Size): CropPreset {
  return { aspects: [{ label: 'screen', value: screen.width / screen.height }], shape: 'rect', outputWidth: 1440 };
}

export type CropSource = { uri: string; width?: number; height?: number };

const CENTRED: CropView = { zoom: 1, offset: { x: 0, y: 0 } };

/**
 * Full-screen cropper: the photo sits behind a fixed frame (round or rectangular), the user drags
 * and pinches it (or uses the zoom slider), and only what is inside the frame is kept.
 * `onDone` gets the cropped file in the cache, or `null` when cancelled.
 */
export function ImageCropper({
  source,
  preset,
  subtitle,
  onDone,
}: {
  source: CropSource;
  preset: CropPreset;
  subtitle?: string;
  onDone: (uri: string | null) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [image, setImage] = useState<Size | null>(
    source.width && source.height ? { width: source.width, height: source.height } : null,
  );
  const [stage, setStage] = useState<Size | null>(null);
  const [aspect, setAspect] = useState(preset.aspects[0]?.value ?? 1);
  const [view, setView] = useState<CropView>(CENTRED);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (image) return;
    let alive = true;
    readImageSize(source.uri)
      .then((size) => alive && setImage(size))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [image, source.uri]);

  const frame = stage
    ? fitFrame(aspect, { width: stage.width - space.lg * 2, height: stage.height - space.lg * 2 })
    : null;

  const [gesture] = useState(() =>
    createCropGesture({ maxZoom: MAX_ZOOM, onChange: setView, onActive: setDragging }),
  );
  useLayoutEffect(() => {
    gesture.sync({ image, frame, view });
  });

  const setZoom = (next: number) => {
    if (!image || !frame) return;
    const zoom = clampZoom(next, MAX_ZOOM);
    setView((current) => ({ zoom, offset: zoomOffset(current.offset, current.zoom, zoom, image, frame) }));
  };

  const chooseAspect = (label: string) => {
    const next = preset.aspects.find((item) => item.label === label);
    if (!next) return;
    setAspect(next.value);
    setView(CENTRED);
  };

  const confirm = async () => {
    if (!image || !frame) return;
    setBusy(true);
    setFailed(false);
    try {
      onDone(await cropImageFile(source.uri, cropRect(image, frame, view.zoom, view.offset), preset.outputWidth));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  const onStageLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setStage({ width, height });
  };

  const selectedAspect = preset.aspects.find((item) => item.value === aspect)?.label ?? '';

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg, paddingTop: insets.top + space.md }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {en.imageCropper.title}
        </Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>{subtitle ?? en.imageCropper.hint}</Text>
      </View>

      <View
        style={styles.stage}
        onLayout={onStageLayout}
        accessible
        accessibilityLabel={en.imageCropper.stageA11y}
        {...gesture.panHandlers}
      >
        {image && stage && frame ? (
          <>
            <CropImage uri={source.uri} image={image} stage={stage} frame={frame} view={view} />
            <CropMask
              stage={stage}
              frame={frame}
              circle={preset.shape === 'circle'}
              showGrid={dragging}
              veil={withAlpha(colors.bg, 0.78)}
              line={colors.secondary}
            />
          </>
        ) : failed ? null : (
          <ActivityIndicator color={colors.secondary} style={StyleSheet.absoluteFill} />
        )}
      </View>

      <View style={[styles.controls, { paddingBottom: insets.bottom + space.md }]}>
        {preset.aspects.length > 1 ? (
          <SegmentedControl
            options={preset.aspects.map((item) => ({ value: item.label, label: item.label }))}
            value={selectedAspect}
            onChange={chooseAspect}
            accessibilityLabel={en.imageCropper.aspect}
            compact
          />
        ) : null}
        <View style={styles.zoomRow}>
          <ZoomButton
            icon="magnify-minus-outline"
            label={en.imageCropper.zoomOut}
            onPress={() => setZoom(view.zoom - ZOOM_STEP)}
          />
          <Slider
            style={styles.slider}
            minimumValue={1}
            maximumValue={MAX_ZOOM}
            value={view.zoom}
            onValueChange={setZoom}
            minimumTrackTintColor={colors.secondary}
            maximumTrackTintColor={withAlpha(colors.border, 0.55)}
            thumbTintColor={colors.text}
            accessibilityLabel={en.imageCropper.zoom}
          />
          <ZoomButton
            icon="magnify-plus-outline"
            label={en.imageCropper.zoomIn}
            onPress={() => setZoom(view.zoom + ZOOM_STEP)}
          />
        </View>
        {failed ? <Text style={[styles.error, { color: colors.danger }]}>{en.imageCropper.failed}</Text> : null}
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button label={en.common.cancel} variant="ghost" onPress={() => onDone(null)} disabled={busy} />
          </View>
          <View style={styles.action}>
            <Button
              label={en.imageCropper.confirm}
              icon="crop"
              onPress={() => void confirm()}
              loading={busy}
              disabled={!image || !frame}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

function CropImage({ uri, image, stage, frame, view }: { uri: string; image: Size; stage: Size; frame: Size; view: CropView }) {
  const scale = coverScale(image, frame);
  const width = image.width * scale;
  const height = image.height * scale;
  return (
    <Image
      source={{ uri }}
      contentFit="fill"
      style={{
        position: 'absolute',
        left: (stage.width - width) / 2,
        top: (stage.height - height) / 2,
        width,
        height,
        transform: [{ translateX: view.offset.x }, { translateY: view.offset.y }, { scale: view.zoom }],
      }}
    />
  );
}

/** Darkens everything outside the frame, outlines it, and shows thirds while dragging. */
function CropMask({
  stage,
  frame,
  circle,
  showGrid,
  veil,
  line,
}: {
  stage: Size;
  frame: Size;
  circle: boolean;
  showGrid: boolean;
  veil: string;
  line: string;
}) {
  const left = (stage.width - frame.width) / 2;
  const top = (stage.height - frame.height) / 2;
  const r = frame.width / 2;
  const cx = left + r;
  const cy = top + frame.height / 2;
  const outer = `M0 0H${stage.width}V${stage.height}H0Z`;
  const hole = circle
    ? `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
    : `M${left} ${top}H${left + frame.width}V${top + frame.height}H${left}Z`;
  const thirds = [1, 2].map((i) => ({ x: left + (frame.width * i) / 3, y: top + (frame.height * i) / 3 }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={stage.width} height={stage.height}>
        <Path d={`${outer}${hole}`} fill={veil} fillRule="evenodd" />
        {showGrid
          ? thirds.map(({ x, y }) => (
              <ThirdsLines key={x} x={x} y={y} left={left} top={top} frame={frame} line={line} />
            ))
          : null}
        {circle ? (
          <Circle cx={cx} cy={cy} r={r} stroke={line} strokeWidth={2} fill="none" />
        ) : (
          <Rect
            x={left}
            y={top}
            width={frame.width}
            height={frame.height}
            rx={radius.sm}
            stroke={line}
            strokeWidth={2}
            fill="none"
          />
        )}
      </Svg>
    </View>
  );
}

/** One vertical and one horizontal thirds line. */
function ThirdsLines({
  x,
  y,
  left,
  top,
  frame,
  line,
}: {
  x: number;
  y: number;
  left: number;
  top: number;
  frame: Size;
  line: string;
}) {
  const stroke = withAlpha(line, 0.45);
  return (
    <>
      <Line x1={x} y1={top} x2={x} y2={top + frame.height} stroke={stroke} strokeWidth={1} />
      <Line x1={left} y1={y} x2={left + frame.width} y2={y} stroke={stroke} strokeWidth={1} />
    </>
  );
}

function ZoomButton({
  icon,
  label,
  onPress,
}: {
  icon: 'magnify-minus-outline' | 'magnify-plus-outline';
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={space.xs}
      style={({ pressed }) => [styles.zoomButton, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={24} color={colors.textMuted} />
    </Pressable>
  );
}

type CropRequest = {
  source: CropSource;
  preset: CropPreset;
  subtitle?: string;
  resolve: (uri: string | null) => void;
};

/**
 * Cropping as a promise. Render `cropper` once in the screen (inside a modal's content when the
 * flow starts from a modal), then `await crop(asset, preset)` or `await pickAndCrop(preset)`;
 * both resolve to the cropped file, or `null` if the user backed out.
 */
export function useImageCropper(): {
  crop: (source: CropSource, preset: CropPreset, subtitle?: string) => Promise<string | null>;
  pickAndCrop: (preset: CropPreset) => Promise<string | null>;
  cropper: ReactNode;
} {
  const [request, setRequest] = useState<CropRequest | null>(null);

  const crop = useCallback(
    (source: CropSource, preset: CropPreset, subtitle?: string) =>
      new Promise<string | null>((resolve) => setRequest({ source, preset, subtitle, resolve })),
    [],
  );

  const pickAndCrop = useCallback(
    async (preset: CropPreset) => {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) return null;
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      const asset = result.canceled ? null : result.assets[0];
      return asset ? crop(asset, preset) : null;
    },
    [crop],
  );

  const finish = (current: CropRequest, uri: string | null) => {
    // Resolve first, so a queued next photo replaces this one without closing the modal in between.
    current.resolve(uri);
    setRequest((open) => (open === current ? null : open));
  };

  const cropper = (
    <Modal
      visible={request !== null}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (request) finish(request, null);
      }}
    >
      {request ? (
        <ImageCropper
          key={request.source.uri}
          source={request.source}
          preset={request.preset}
          subtitle={request.subtitle}
          onDone={(uri) => finish(request, uri)}
        />
      ) : null}
    </Modal>
  );

  return { crop, pickAndCrop, cropper };
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: space.lg, gap: space.xs, alignItems: 'center' },
  title: { ...type.title, textAlign: 'center' },
  hint: { ...type.caption, textAlign: 'center' },
  stage: { flex: 1, overflow: 'hidden', marginVertical: space.md },
  controls: { paddingHorizontal: space.lg, gap: space.md },
  zoomRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  zoomButton: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  slider: { flex: 1, height: touch.min },
  error: { ...type.caption, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1 },
});
