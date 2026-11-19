import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { en } from '../../../i18n/en';
import { touchAmbientPlayback } from '../../../services/ambientPlayback';
import { ListRow, ListToggleRow } from '../../components/ListRow';
import { SessionFocusModal } from '../../components/SessionFocusModal';
import { useTheme } from '../../theme/ThemeProvider';
import { AMBIENCE_TRACKS, ambienceById, type AmbienceId } from './ambiences';
import { prepareIconColor, preparePanelStyles, prepareTitleColor } from './preparePanelStyles';
import { RpgPanel } from './RpgPanel';

interface Props {
  enabled: boolean;
  onEnabledChange: (on: boolean) => void;
  selectedId: AmbienceId;
  onSelectId: (id: AmbienceId) => void;
}

export function AmbientMusicSelector({ enabled, onEnabledChange, selectedId, onSelectId }: Props) {
  const { colors: theme } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const currentLabel = en.ambiences[selectedId];
  const pick = (id: AmbienceId) => {
    onSelectId(id);
    setPickerOpen(false);
    if (enabled) void touchAmbientPlayback();
  };

  return (
    <>
      <View style={!enabled ? styles.rowDisabled : undefined}>
        <ListRow
          icon="music-circle-outline"
          label={en.focus.setup.ambientTitle}
          value={currentLabel}
          separated
          showChevron={enabled}
          trailing={
            <View style={[styles.iconFrame, { borderColor: theme.border, backgroundColor: theme.cell }]}>
              <MaterialCommunityIcons
                name={(ambienceById(selectedId)?.icon ?? 'music-note') as never}
                size={18}
                color={theme.textMuted}
              />
            </View>
          }
          onPress={() => {
            if (!enabled) return;
            setPickerOpen(true);
            void touchAmbientPlayback();
          }}
          accessibilityLabel={en.focus.setup.ambientRowA11y(currentLabel)}
        />
      </View>
      <ListToggleRow
        icon="music-note-outline"
        label={enabled ? en.focus.running.musicOn : en.focus.running.musicOff}
        value={enabled}
        onValueChange={(next) => {
          onEnabledChange(next);
          if (next) void touchAmbientPlayback();
        }}
        separated
        accessibilityHint={en.focus.setup.ambientToggleA11y(enabled)}
      />

      <SessionFocusModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        wide
        badgeIcon="music-note"
        title={en.focus.setup.ambientPickerTitle}
        actions={[{ label: en.common.cancel, variant: 'ghost', onPress: () => setPickerOpen(false) }]}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {AMBIENCE_TRACKS.map((track) => {
            const selected = selectedId === track.id;
            const label = en.ambiences[track.id];
            return (
              <RpgPanel
                key={track.id}
                selected={selected}
                onPress={() => pick(track.id)}
                style={styles.pickRow}
                accessibilityLabel={en.focus.setup.ambientPickA11y(label, selected)}
              >
                <MaterialCommunityIcons name={track.icon as never} size={18} color={prepareIconColor(selected, theme)} />
                <Text
                  style={[preparePanelStyles.rowTitle, { color: prepareTitleColor(selected, theme), flex: 1 }]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
                {selected ? (
                  <MaterialCommunityIcons name="check" size={18} color={theme.text} />
                ) : null}
              </RpgPanel>
            );
          })}
        </ScrollView>
      </SessionFocusModal>
    </>
  );
}

const styles = StyleSheet.create({
  rowDisabled: { opacity: 0.45 },
  iconFrame: { width: 44, height: 32, borderRadius: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { maxHeight: 360 },
  list: { gap: 8, paddingBottom: 8 },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    minHeight: 48,
  },
});
