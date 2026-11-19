import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { PRODUCT } from '../../config/product';
import { getProfile, listWhyPhotos } from '../../db/repositories';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { saveWhy } from '../../services/profileService';
import { addWhyPhotos, makeWhyPhotoCover, removeWhyPhoto } from '../../services/whyPhotoService';
import { EditSaveDock } from '../components/EditSaveDock';
import { playUiEffect } from '../audio/playUiEffect';
import { FeatureScreenHeader, HeaderActionRow, HeaderChip } from '../components/FeatureScreenHeader';
import { CROP_PRESETS, useImageCropper } from '../components/ImageCropper';
import { QuestCardGlow, type QuestGlowEffect } from '../components/QuestCardGlow';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { questCard, radius, rpgFont, space, type } from '../theme/tokens';
import { WhyPhotoCarousel } from './WhyPhotoCarousel';
import { WhyPhotoGrid } from './WhyPhotoGrid';
import { WhyPhotoViewer } from './WhyPhotoViewer';
import { AppTextInput } from '../components/AppTextInput';

type WhyLayout = keyof typeof en.whyPage.layouts;
const LAYOUTS: readonly WhyLayout[] = ['banner', 'sloganFirst', 'side', 'hero'];
/** Photo height as a share of the window, with a floor; `side` uses a fixed square. */
const HERO_SIZE: Record<WhyLayout, { share: number; min: number }> = {
  hero: { share: 0.56, min: 300 },
  banner: { share: 0.26, min: 170 },
  sloganFirst: { share: 0.3, min: 190 },
  side: { share: 0, min: 190 },
};

/** A page block in the app's card style: the same glow frame as quests, with optional inner padding. */
function GlowCard({
  children,
  effect = 'off',
  padded = true,
  style,
}: {
  children: ReactNode;
  effect?: QuestGlowEffect;
  padded?: boolean;
  style?: object;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.glowWrap}>
      <QuestCardGlow color={colors.secondary} paint={colors} done={false} effect={effect}>
        <View style={[padded && styles.glowBody, style]}>{children}</View>
      </QuestCardGlow>
    </View>
  );
}

/** "My why": read it to get going (photos + slogan + manifesto), or edit it. */
export function WhyScreen() {
  const db = useDb();
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const profile = useQuery(['profile'], getProfile);
  const photosQuery = useQuery(['why'], listWhyPhotos);
  const photos = useMemo(() => photosQuery.data ?? [], [photosQuery.data]);

  const [layout, setLayout] = useState<WhyLayout>('banner');
  const [editing, setEditing] = useState(false);
  const [slogan, setSlogan] = useState('');
  const [detail, setDetail] = useState('');
  const [viewer, setViewer] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { crop, cropper } = useImageCropper();

  const savedSlogan = profile.data?.whySlogan ?? '';
  const savedDetail = profile.data?.whyDetail ?? '';
  const max = PRODUCT.profile.maxWhyPhotos;
  const heroSize = HERO_SIZE[layout];
  const heroHeight = Math.max(heroSize.min, Math.round(windowHeight * heroSize.share));
  const sloganOutside = layout === 'sloganFirst' || layout === 'side';
  const nextLayout = () => setLayout((current) => LAYOUTS[(LAYOUTS.indexOf(current) + 1) % LAYOUTS.length] ?? 'banner');

  const startEditing = () => {
    setSlogan(savedSlogan);
    setDetail(savedDetail);
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await saveWhy(db, systemClock, slogan, detail);
      setEditing(false);
    } catch {
      setError(en.monPourquoi.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  const pickPhotos = async () => {
    const room = max - photos.length;
    if (room <= 0) {
      setError(en.whyPage.limitReached(max));
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(en.whyPage.permissionDenied);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: room,
      quality: 1,
    });
    if (result.canceled || result.assets.length === 0) return;
    const uris: string[] = [];
    for (const [index, asset] of result.assets.entries()) {
      const subtitle = result.assets.length > 1 ? en.imageCropper.progress(index + 1, result.assets.length) : undefined;
      const cropped = await crop(asset, CROP_PRESETS.why, subtitle);
      if (cropped) uris.push(cropped);
    }
    if (uris.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const added = await addWhyPhotos(db, systemClock, newId, uris);
      if (added < uris.length) setError(en.whyPage.limitReached(max));
    } catch {
      setError(en.whyPage.addFailed);
    } finally {
      setBusy(false);
    }
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  if (profile.loading) {
    return (
      <View style={styles.center}>
        <Text style={[type.body, { color: colors.textMuted }]}>…</Text>
      </View>
    );
  }

  // Same edit pattern as every page: Cancel in the header, Save in the bottom bar.
  const trailing = editing ? (
    <HeaderChip
      icon="close"
      label={en.common.cancel}
      accessibilityLabel={en.common.cancel}
      effect="cancel"
      disabled={busy}
      onPress={() => {
        setError(null);
        setEditing(false);
      }}
    />
  ) : (
    <HeaderActionRow>
      <HeaderChip
        icon="view-dashboard-outline"
        label={en.whyPage.layouts[layout]}
        accessibilityLabel={en.whyPage.layoutA11y(en.whyPage.layouts[layout])}
        onPress={nextLayout}
      />
      <HeaderChip icon="pencil" label={en.monPourquoi.edit} accessibilityLabel={en.whyPage.edit} onPress={startEditing} />
    </HeaderActionRow>
  );

  const sloganCard = (
    <GlowCard effect="pulsar" style={styles.sloganCard}>
      <Text style={[styles.kicker, { color: colors.secondary }]}>{en.whyPage.kicker}</Text>
      <Text style={[styles.slogan, { color: colors.text }]}>{savedSlogan.trim() || en.home.why.placeholder}</Text>
    </GlowCard>
  );
  const media = (
    photos.length > 0 ? (
              <GlowCard effect="pulsar" padded={false}>
                <WhyPhotoCarousel
                  photos={photos}
                  slogan={savedSlogan}
                  height={heroHeight}
                  onOpen={setViewer}
                  overlay={sloganOutside ? 'none' : layout === 'banner' ? 'compact' : 'full'}
                />
              </GlowCard>
            ) : (
              <GlowCard effect="pulsar" padded={false}>
              <Pressable
                onPress={() => {
                  playUiEffect('button');
                  startEditing();
                  void pickPhotos();
                }}
                style={({ pressed }) => [
                  styles.emptyHero,
                  { height: heroHeight },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={en.whyPage.addFirstPhoto}
              >
                <LinearGradient
                  colors={[withAlpha(colors.secondary, 0.16), withAlpha(colors.abyss, 0.9)]}
                  style={StyleSheet.absoluteFill}
                />
                <View style={[styles.emptyIcon, { borderColor: withAlpha(colors.secondary, 0.6) }]}>
                  <MaterialCommunityIcons name="image-plus" size={34} color={colors.secondary} />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>{en.whyPage.addFirstPhoto}</Text>
                <Text style={[styles.emptyHint, { color: colors.textMuted }]}>{en.whyPage.addFirstPhotoHint}</Text>
                {sloganOutside ? null : <View style={styles.emptySlogan}>
                  <Text style={[styles.kicker, { color: colors.secondary }]}>{en.whyPage.kicker}</Text>
                  <Text style={[styles.slogan, { color: colors.text }]}>
                    {savedSlogan.trim() || en.home.why.placeholder}
                  </Text>
                </View>}
              </Pressable>
              </GlowCard>
            )
  );

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <FeatureScreenHeader title={en.whyPage.title} showBack trailing={trailing} />
        {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

        {editing ? (
          <>
            <GlowCard style={styles.form}>
              <View style={styles.fieldHead}>
                <Text style={[styles.label, { color: colors.secondary }]}>{en.whyPage.sloganLabel}</Text>
                <Text style={[styles.counter, { color: colors.textFaint }]}>
                  {slogan.length}/{PRODUCT.profile.maxWhySloganLength}
                </Text>
              </View>
              <AppTextInput
                value={slogan}
                onChangeText={setSlogan}
                placeholder={en.whyPage.sloganPlaceholder}
                placeholderTextColor={colors.textFaint}
                style={[styles.sloganInput, { color: colors.text, borderColor: colors.border, backgroundColor: withAlpha(colors.night, 0.55) }]}
                maxLength={PRODUCT.profile.maxWhySloganLength}
                multiline
              />
              <View style={styles.fieldHead}>
                <Text style={[styles.label, { color: colors.secondary }]}>{en.whyPage.detailLabel}</Text>
                <Text style={[styles.counter, { color: colors.textFaint }]}>
                  {detail.length}/{PRODUCT.profile.maxWhyDetailLength}
                </Text>
              </View>
              <AppTextInput
                value={detail}
                onChangeText={setDetail}
                placeholder={en.whyPage.detailPlaceholder}
                placeholderTextColor={colors.textFaint}
                style={[styles.detailInput, { color: colors.text, borderColor: colors.border, backgroundColor: withAlpha(colors.night, 0.55) }]}
                maxLength={PRODUCT.profile.maxWhyDetailLength}
                multiline
                textAlignVertical="top"
              />
            </GlowCard>

            <GlowCard style={styles.form}>
              <View style={styles.fieldHead}>
                <Text style={[styles.label, { color: colors.secondary }]}>{en.whyPage.photosLabel}</Text>
                <Text style={[styles.counter, { color: colors.textFaint }]}>
                  {en.whyPage.photosCount(photos.length, max)}
                </Text>
              </View>
              <WhyPhotoGrid
                photos={photos}
                max={max}
                busy={busy}
                onAdd={() => void pickPhotos()}
                onRemove={(id) => void run(() => removeWhyPhoto(db, id))}
                onCover={(id) => void run(() => makeWhyPhotoCover(db, id))}
              />
            </GlowCard>
          </>
        ) : (
          <>
            {layout === 'sloganFirst' ? sloganCard : null}
            {layout === 'side' ? (
              <View style={styles.sideRow}>
                <View style={styles.sideMedia}>{media}</View>
                <View style={styles.sideCopy}>{sloganCard}</View>
              </View>
            ) : (
              media
            )}

            <Pressable
              onPress={
                savedDetail.trim()
                  ? undefined
                  : () => {
                      playUiEffect('button');
                      startEditing();
                    }
              }
              disabled={Boolean(savedDetail.trim())}
              accessibilityRole={savedDetail.trim() ? 'text' : 'button'}
            >
              <GlowCard effect="pulsar" style={styles.manifesto}>
                <MaterialCommunityIcons name="format-quote-open" size={34} color={colors.secondary} />
                <Text
                  style={[
                    styles.manifestoText,
                    { color: savedDetail.trim() ? colors.text : colors.textFaint },
                  ]}
                >
                  {savedDetail.trim() || en.whyPage.detailEmpty}
                </Text>
              </GlowCard>
            </Pressable>
          </>
        )}
      </ScrollView>
      <WhyPhotoViewer photos={photos} start={viewer} onClose={() => setViewer(null)} />
      {cropper}
      {editing ? (
        <EditSaveDock label={en.monPourquoi.save} onSave={() => void save()} disabled={busy} loading={busy} />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  page: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.lg },
  error: { ...type.caption },
  pressed: { opacity: 0.85 },
  glowWrap: { paddingHorizontal: questCard.shared.glowPad, paddingVertical: questCard.shared.glowPad, overflow: 'visible' },
  glowBody: { padding: space.md },
  form: { gap: space.sm },
  sloganCard: { gap: space.xs, justifyContent: 'center' },
  sideRow: { flexDirection: 'row', alignItems: 'stretch', gap: space.xs },
  sideMedia: { flex: 5 },
  sideCopy: { flex: 6, justifyContent: 'center' },
  fieldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  label: { ...type.h2, fontFamily: rpgFont.hud, fontWeight: '700' },
  counter: { ...type.caption },
  sloganInput: {
    fontFamily: rpgFont.display,
    fontSize: 20,
    lineHeight: 26,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
  },
  detailInput: {
    ...type.body,
    fontSize: 16,
    lineHeight: 24,
    minHeight: 180,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
  },
  emptyHero: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.lg,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontFamily: rpgFont.display, fontSize: 20, lineHeight: 26, fontWeight: '700', textAlign: 'center' },
  emptyHint: { ...type.body, textAlign: 'center' },
  emptySlogan: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, gap: space.xs },
  kicker: { fontFamily: rpgFont.hud, fontWeight: '700', fontSize: 12, lineHeight: 16, letterSpacing: 2 },
  slogan: { fontFamily: rpgFont.display, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  manifesto: { gap: space.xs, paddingVertical: space.lg },
  manifestoText: { fontFamily: rpgFont.display, fontSize: 19, lineHeight: 30 },
});
