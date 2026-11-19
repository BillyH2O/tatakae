import { Image } from 'expo-image';
import { useCallback, useSyncExternalStore } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { en } from '../../i18n/en';
import { newId } from '../../services/ids';
import { copyHomeLandscapeToDocuments } from '../../services/profileService';
import { Button } from '../components/Button';
import { screenCropPreset, useImageCropper } from '../components/ImageCropper';
import { ListGroup } from '../components/ListRow';
import { SettingsSection } from '../components/SettingsSection';
import { useTheme } from '../theme/ThemeProvider';
import { homeLauncherThemeId, launcherForTheme } from '../theme/themeArt';
import { border, radius, space, type } from '../theme/tokens';
import { homeLandscapeUri, subscribeHomeShell } from './homeShellChrome';
import { useHomeShellSettings } from './useHomeShellSettings';

const HOME_DEFAULT = require('../../../assets/images/launcher/home-default.webp');
const THUMB_WIDTH = 72;

/** Theme screen: upload a personal Home background, or go back to the theme art. */
export function HomeImageSection() {
  const { colors } = useTheme();
  const screen = useWindowDimensions();
  const { setLandscapeUri } = useHomeShellSettings();
  const customUri = useSyncExternalStore(subscribeHomeShell, homeLandscapeUri, () => null);
  const { pickAndCrop, cropper } = useImageCropper();

  const themeArt = launcherForTheme(homeLauncherThemeId()) ?? HOME_DEFAULT;
  const source = customUri ? { uri: customUri } : themeArt;

  const upload = useCallback(async () => {
    const cropped = await pickAndCrop(screenCropPreset(screen));
    if (!cropped) return;
    const uri = await copyHomeLandscapeToDocuments(cropped, newId).catch(() => null);
    if (uri) setLandscapeUri(uri);
  }, [pickAndCrop, screen, setLandscapeUri]);

  return (
    <SettingsSection title={en.profile.homeImage.title}>
      <ListGroup>
        <View style={styles.row}>
          <View
            style={[
              styles.thumb,
              { aspectRatio: screen.width / screen.height, borderColor: colors.border, backgroundColor: colors.cell },
            ]}
            accessible
            accessibilityRole="image"
            accessibilityLabel={en.profile.homeImage.previewA11y}
          >
            <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" />
          </View>
          <View style={styles.side}>
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              {customUri ? en.profile.homeImage.themeHint : en.profile.homeImage.hint}
            </Text>
            <Button
              label={customUri ? en.profile.homeImage.change : en.profile.homeImage.upload}
              icon="upload"
              variant="ghost"
              onPress={() => void upload()}
            />
            {customUri ? (
              <Button
                label={en.profile.homeImage.reset}
                icon="image-off-outline"
                variant="ghost"
                onPress={() => setLandscapeUri(null)}
              />
            ) : null}
          </View>
        </View>
      </ListGroup>
      {cropper}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  thumb: {
    width: THUMB_WIDTH,
    borderRadius: radius.md,
    borderWidth: border.thin,
    overflow: 'hidden',
  },
  side: { flex: 1, gap: space.xs },
  hint: { ...type.caption },
});
