import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { newId } from '../../services/ids';
import { copyObjectiveImageToDocuments } from '../../services/whyService';
import { IMAGE_LIBRARY, storedImageSource } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space, type } from '../theme/tokens';
import { Button } from './Button';
import { CROP_PRESETS, useImageCropper } from './ImageCropper';
import { SessionFocusModal } from './SessionFocusModal';

const THUMB_HEIGHT = 64;
const LIBRARY_COLUMNS = 3;

/** Optional image of a form: a thumbnail (or "No image"), then Choose and Remove. */
export function ImageField({
  value,
  onChoose,
  onClear,
}: {
  value: string | null;
  onChoose: () => void;
  onClear: () => void;
}) {
  const { colors } = useTheme();
  const source = storedImageSource(value);
  return (
    <View style={styles.field}>
      <Pressable
        onPress={onChoose}
        accessibilityRole="button"
        accessibilityLabel={en.imageChoice.choose}
        style={[styles.thumb, { borderColor: colors.border, backgroundColor: colors.cell }]}
      >
        {source ? (
          <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Text style={[styles.none, { color: colors.textFaint }]}>{en.imageChoice.none}</Text>
        )}
      </Pressable>
      <View style={styles.fieldActions}>
        <Button
          label={value ? en.imageChoice.change : en.imageChoice.choose}
          icon="image-outline"
          variant="ghost"
          onPress={onChoose}
        />
        {value ? <Button label={en.imageChoice.remove} icon="close" variant="ghost" onPress={onClear} /> : null}
      </View>
    </View>
  );
}

/**
 * Picks an image from the app library, or imports one from the device (copied into app storage).
 * `allowImport={false}`: library only, for images other devices must show too (admin campaigns).
 */
export function ImageChoiceModal({
  visible,
  value,
  onPick,
  onClose,
  allowImport = true,
}: {
  visible: boolean;
  value: string | null;
  onPick: (image: string) => void;
  onClose: () => void;
  allowImport?: boolean;
}) {
  const { colors } = useTheme();
  const { pickAndCrop, cropper } = useImageCropper();

  const importPhoto = async () => {
    const cropped = await pickAndCrop(CROP_PRESETS.card);
    if (!cropped) return;
    onPick(await copyObjectiveImageToDocuments(cropped, newId));
  };

  return (
    <SessionFocusModal
      visible={visible}
      onClose={onClose}
      wide
      badgeIcon="image-outline"
      title={en.imageChoice.title}
      playOpenEffect={false}
      actions={[{ label: en.common.cancel, variant: 'ghost', onPress: onClose }]}
    >
      <View style={styles.panel}>
        {allowImport ? (
          <Button label={en.imageChoice.import} icon="upload" variant="ghost" onPress={() => void importPhoto()} />
        ) : null}
        <Text style={[styles.heading, { color: colors.textMuted }]}>{en.imageChoice.library}</Text>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.grid}>
          {IMAGE_LIBRARY.map((item) => {
            const selected = item.key === value;
            return (
              <Pressable
                key={item.key}
                onPress={() => onPick(item.key)}
                accessibilityRole="button"
                accessibilityLabel={en.imageChoice.libraryA11y(item.key)}
                aria-selected={selected}
                style={[
                  styles.tile,
                  { borderColor: selected ? colors.secondary : colors.border },
                  selected && styles.tileSelected,
                ]}
              >
                <Image source={item.source} style={StyleSheet.absoluteFill} contentFit="cover" />
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      {/* Inside the modal's content, so the cropper opens on top of it. */}
      {cropper}
    </SessionFocusModal>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  thumb: {
    width: THUMB_HEIGHT * 1.6,
    height: THUMB_HEIGHT,
    borderRadius: radius.md,
    borderWidth: border.thin,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  none: { ...type.caption },
  fieldActions: { flex: 1, gap: space.xs },
  panel: { gap: space.sm, alignSelf: 'stretch' },
  heading: { ...type.caption },
  scroll: { maxHeight: 320 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  tile: {
    width: `${100 / LIBRARY_COLUMNS - 2}%`,
    height: THUMB_HEIGHT,
    borderRadius: radius.md,
    borderWidth: border.thin,
    overflow: 'hidden',
  },
  tileSelected: { borderWidth: 2 },
});
