import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions } from 'react-native';

import { APP_STATE_KEYS } from '../../../config/appStateKeys';
import { appStateRepo } from '../../../db/repositories/keyValue';
import { useDb } from '../../../hooks/useDb';
import { en } from '../../../i18n/en';
import { systemClock } from '../../../services/clock';
import { newId } from '../../../services/ids';
import { copyHomeLandscapeToDocuments } from '../../../services/profileService';
import { screenCropPreset, useImageCropper } from '../../components/ImageCropper';
import { ListGroup, ListRow } from '../../components/ListRow';
import { focusCustomUri, setFocusCustomUri, subscribeFocusCustomUri } from '../sessionChrome';
import { SessionFocusModal } from '../../components/SessionFocusModal';
import { SettingsSection } from '../../components/SettingsSection';
import { useTheme } from '../../theme/ThemeProvider';
import { usePomodoroTheme } from '../../theme/pomodoroTheme';
import { type AmbienceId } from './ambiences';
import { AmbientMusicSelector } from './AmbientMusicSelector';
import { CUSTOM_MAP_ID, FOCUS_MAPS, type FocusMapId } from './maps';
import { MapArt } from './MapArt';
import { prepareIconColor, preparePanelStyles, prepareTitleColor } from './preparePanelStyles';
import { RpgPanel } from './RpgPanel';

interface Props {
  value: FocusMapId;
  onChange: (id: FocusMapId) => void;
  musicEnabled: boolean;
  onMusicEnabledChange: (on: boolean) => void;
  ambienceId: AmbienceId;
  onAmbienceChange: (id: AmbienceId) => void;
}

export function EnvironmentSelector({
  value,
  onChange,
  musicEnabled,
  onMusicEnabledChange,
  ambienceId,
  onAmbienceChange,
}: Props) {
  const { colors: theme } = useTheme();
  const pomodoro = usePomodoroTheme();
  const db = useDb();
  const screen = useWindowDimensions();
  const { pickAndCrop, cropper } = useImageCropper();
  const customUri = useSyncExternalStore(subscribeFocusCustomUri, focusCustomUri, focusCustomUri);
  const [pickerOpen, setPickerOpen] = useState(false);
  const currentLabel = en.focus.setup.maps[value];

  // The photo is stored once in app_state; load it the first time a selector appears.
  useEffect(() => {
    if (focusCustomUri()) return;
    void appStateRepo.get<string | null>(db, APP_STATE_KEYS.focusCustomBackgroundUri).then((uri) => {
      if (typeof uri === 'string' && uri.length > 0) setFocusCustomUri(uri);
    });
  }, [db]);

  /** Pick and crop a photo; resolves false when the user backed out. */
  const uploadPhoto = async (): Promise<boolean> => {
    const cropped = await pickAndCrop(screenCropPreset(screen));
    if (!cropped) return false;
    const uri = await copyHomeLandscapeToDocuments(cropped, newId).catch(() => null);
    if (!uri) return false;
    setFocusCustomUri(uri);
    await db.transaction(async (tx) => {
      await appStateRepo.set(tx, APP_STATE_KEYS.focusCustomBackgroundUri, uri, systemClock.now());
    });
    return true;
  };

  const pick = async (id: FocusMapId) => {
    setPickerOpen(false);
    if (id === CUSTOM_MAP_ID && !customUri && !(await uploadPhoto())) return;
    onChange(id);
  };

  const changePhoto = async () => {
    setPickerOpen(false);
    if (await uploadPhoto()) onChange(CUSTOM_MAP_ID);
  };

  return (
    <SettingsSection title={en.focus.setup.environment}>
      <ListGroup>
        <ListRow
          icon="image-outline"
          label={en.focus.setup.mapPickerTitle}
          value={currentLabel}
          trailing={<MapArt id={value} style={[styles.thumb, { borderColor: theme.border }]} />}
          onPress={() => setPickerOpen(true)}
          accessibilityLabel={en.focus.setup.mapRowA11y(currentLabel)}
        />
        <AmbientMusicSelector
          enabled={musicEnabled}
          onEnabledChange={onMusicEnabledChange}
          selectedId={ambienceId}
          onSelectId={onAmbienceChange}
        />
      </ListGroup>

      <SessionFocusModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        wide
        badgeIcon="image-filter-hdr"
        title={en.focus.setup.mapPickerTitle}
        actions={[
          ...(customUri
            ? [{ label: en.focus.setup.mapCustomChange, variant: 'ghost' as const, onPress: () => void changePhoto() }]
            : []),
          { label: en.common.cancel, variant: 'ghost', onPress: () => setPickerOpen(false) },
        ]}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.grid}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {FOCUS_MAPS.map((map) => {
            const selected = value === map.id;
            const label = en.focus.setup.maps[map.id];
            return (
              <RpgPanel
                key={map.id}
                selected={selected}
                onPress={() => void pick(map.id)}
                style={styles.tile}
                accessibilityLabel={en.focus.setup.mapA11y(label, selected)}
              >
                <MapArt id={map.id} style={[styles.tileImg, { borderColor: pomodoro.colors.border }]} />
                <Text
                  style={[preparePanelStyles.tileLabel, { color: prepareTitleColor(selected, theme) }]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
                {selected ? (
                  <MaterialCommunityIcons name="check" size={16} color={prepareIconColor(true, theme)} style={styles.check} />
                ) : null}
              </RpgPanel>
            );
          })}
        </ScrollView>
      </SessionFocusModal>
      {cropper}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 360 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 8 },
  tile: {
    width: '47%',
    flexGrow: 1,
    minWidth: 140,
    height: 96,
    padding: 6,
    gap: 4,
    alignItems: 'stretch',
  },
  tileImg: {
    flex: 1,
    borderRadius: 4,
    borderWidth: 1,
  },
  check: { position: 'absolute', top: 10, right: 10 },
  thumb: { width: 44, height: 32, borderRadius: 4, borderWidth: 1 },
});
