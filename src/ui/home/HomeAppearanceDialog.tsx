import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { en } from '../../i18n/en';
import { newId } from '../../services/ids';
import { copyHomeLandscapeToDocuments } from '../../services/profileService';
import { Button } from '../components/Button';
import { screenCropPreset, useImageCropper } from '../components/ImageCropper';
import { SessionFocusModal } from '../components/SessionFocusModal';
import { SegmentedControl } from '../components/SegmentedControl';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, rpgFont, space } from '../theme/tokens';
import { HOME_LAYOUT_IDS, type HomeLayoutId } from './types';

interface Props {
  visible: boolean;
  onClose: () => void;
  layout: HomeLayoutId;
  onSelectLayout: (layout: HomeLayoutId) => void;
  flowWash: boolean;
  onSetFlowWash: (flow: boolean) => void;
  onLandscapeUri: (uri: string | null) => void;
}

export function HomeAppearanceDialog({
  visible,
  onClose,
  layout,
  onSelectLayout,
  flowWash,
  onSetFlowWash,
  onLandscapeUri,
}: Props) {
  const { colors, palette } = useTheme();

  const screen = useWindowDimensions();
  const { pickAndCrop, cropper } = useImageCropper();

  const pickBackground = useCallback(async () => {
    const cropped = await pickAndCrop(screenCropPreset(screen));
    if (!cropped) return;
    const uri = await copyHomeLandscapeToDocuments(cropped, newId).catch(() => null);
    if (uri) onLandscapeUri(uri);
  }, [onLandscapeUri, pickAndCrop, screen]);

  return (
    <SessionFocusModal
      visible={visible}
      onClose={onClose}
      wide
      badgeIcon="home-variant-outline"
      title={en.home.appearance.title}
      subtitle={en.home.appearance.subtitle}
      actions={[{ label: en.home.appearance.close, variant: 'ghost', onPress: onClose }]}
    >
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>{en.home.appearance.layoutSection}</Text>
        <View style={styles.layoutRow}>
          {HOME_LAYOUT_IDS.map((id) => {
            const selected = layout === id;
            return (
              <Pressable
                key={id}
                onPress={() => onSelectLayout(id)}
                accessibilityRole="button"
                aria-selected={selected}
                accessibilityLabel={en.home.layout.switchA11y(Number(id))}
                style={({ pressed }) => [
                  styles.layoutChip,
                  {
                    borderColor: selected ? palette.secondary : colors.border,
                    backgroundColor: selected ? withAlpha(palette.secondary, 0.22) : withAlpha(colors.abyss, 0.35),
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.layoutChipText, { color: colors.text }]}>{en.home.layout.label(Number(id))}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>{en.home.appearance.washSection}</Text>
        <SegmentedControl
          options={[
            { value: 'solid', label: en.home.wash.solid },
            { value: 'flow', label: en.home.wash.flow },
          ]}
          value={flowWash ? 'flow' : 'solid'}
          onChange={(value) => onSetFlowWash(value === 'flow')}
          accessibilityLabel={en.home.wash.switchA11y(flowWash)}
        />
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>{en.home.appearance.backgroundSection}</Text>
        <View style={styles.backgroundActions}>
          <Button
            label={en.home.appearance.chooseBackground}
            onPress={() => void pickBackground()}
            variant="ghost"
            icon="image-outline"
          />
          <Button
            label={en.home.appearance.resetBackground}
            onPress={() => onLandscapeUri(null)}
            variant="ghost"
            icon="image-off-outline"
          />
        </View>
      </View>
      {/* Inside the modal's content, so the cropper opens on top of it. */}
      {cropper}
    </SessionFocusModal>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  sectionLabel: { fontSize: 13, fontFamily: rpgFont.hud, fontWeight: '600' },
  layoutRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  layoutChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: border.thin,
    minWidth: 56,
    alignItems: 'center',
  },
  layoutChipText: { fontSize: 13, fontFamily: rpgFont.hud, fontWeight: '600' },
  backgroundActions: { gap: space.sm },
  pressed: { opacity: 0.85 },
});
