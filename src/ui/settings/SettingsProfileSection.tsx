import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { getProfile, updateProfile } from '../../db/repositories';
import { useQuery } from '../../hooks/useQuery';
import { useDb } from '../../hooks/useDb';
import { en } from '../../i18n/en';
import { copyAvatarToDocuments } from '../../services/profileService';
import { systemClock } from '../../services/clock';
import { dataEvents } from '../../services/dataEvents';
import { newId } from '../../services/ids';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { CROP_PRESETS, useImageCropper } from '../components/ImageCropper';
import { ListGroup } from '../components/ListRow';
import { ProfileAvatarFrame } from '../components/ProfileAvatarFrame';
import { useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space, type } from '../theme/tokens';
import { AppTextInput } from '../components/AppTextInput';

export function SettingsProfileSection() {
  const db = useDb();
  const { colors } = useTheme();
  const { data: profile, loading } = useQuery(['profile'], () => getProfile(db));
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  /** New photo shown here only; the rest of the app keeps the saved one until Save. */
  const [avatarDraft, setAvatarDraft] = useState<string | null>(null);

  const startEditName = useCallback(() => {
    if (!profile) return;
    setNameDraft(profile.displayName);
    setEditingName(true);
  }, [profile]);

  /** Saves the name being edited and the new photo together. */
  const save = async () => {
    const trimmed = nameDraft.trim();
    if (editingName && (trimmed.length < 1 || trimmed.length > PRODUCT.profile.maxNameLength)) return;
    await updateProfile(
      db,
      {
        ...(editingName ? { displayName: trimmed } : {}),
        ...(avatarDraft ? { avatarUri: avatarDraft } : {}),
      },
      systemClock.now(),
    );
    dataEvents.emit('profile');
    setEditingName(false);
    setAvatarDraft(null);
  };

  const { pickAndCrop, cropper } = useImageCropper();

  const pickPhoto = async () => {
    const cropped = await pickAndCrop(CROP_PRESETS.avatar);
    if (!cropped) return;
    const uri = await copyAvatarToDocuments(cropped, newId).catch(() => null);
    if (uri) setAvatarDraft(uri);
  };

  const saveButton = <Button label={en.profile.saveName} onPress={() => void save()} />;

  if (loading || !profile) {
    return (
      <ListGroup>
        <View style={styles.row}>
          <Text style={[styles.muted, { color: colors.textMuted }]}>…</Text>
        </View>
      </ListGroup>
    );
  }

  return (
    <ListGroup>
      <View style={styles.row}>
        <ProfileAvatarFrame
          size={56}
          onPress={() => void pickPhoto()}
          accessibilityRole="button"
          accessibilityLabel={en.profile.changePhoto}
        >
          <Avatar uri={avatarDraft ?? profile.avatarUri} size={56} />
        </ProfileAvatarFrame>
        <View style={styles.copy}>
          <View style={styles.nameLine}>
            {editingName ? (
              <AppTextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.night }]}
                value={nameDraft}
                onChangeText={setNameDraft}
                maxLength={PRODUCT.profile.maxNameLength}
                accessibilityLabel={en.profile.editName}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={() => void save()}
              />
            ) : (
              <Pressable
                onPress={startEditName}
                style={styles.nameHit}
                accessibilityRole="button"
                accessibilityLabel={en.profile.editName}
              >
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {profile.displayName}
                </Text>
                <MaterialCommunityIcons name="pencil-outline" size={18} color={colors.text} />
              </Pressable>
            )}
            {editingName || avatarDraft ? saveButton : null}
          </View>
          <Pressable
            onPress={() => void pickPhoto()}
            accessibilityRole="button"
            accessibilityLabel={en.profile.changePhoto}
          >
            <Text style={[styles.photoLink, { color: colors.secondary }]}>{en.profile.changePhoto}</Text>
          </Pressable>
        </View>
      </View>
      {cropper}
    </ListGroup>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  copy: { flex: 1, minWidth: 0, gap: space.xs },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  nameHit: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  name: { ...type.h2, fontSize: 18, lineHeight: 22, flexShrink: 1, fontFamily: rpgFont.hudMedium },
  input: {
    ...type.body,
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    minHeight: 44,
  },
  photoLink: { ...type.caption, fontFamily: rpgFont.hud },
  muted: { ...type.body },
});
