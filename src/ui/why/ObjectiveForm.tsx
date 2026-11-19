import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import type { WhyDomain } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { addWhyDomain } from '../../services/whyService';
import { Button } from '../components/Button';
import { CategoryFormModal } from '../components/CategoryManager';
import { Chip } from '../components/Chip';
import { DeleteButton } from '../components/DeleteButton';
import { EditSaveDock } from '../components/EditSaveDock';
import { FeatureScreenHeader, HeaderChip } from '../components/FeatureScreenHeader';
import { ColorField, FormPreview, FormSection, NameLookRow } from '../components/FormSection';
import { IconCatalogModal } from '../components/IconCatalogModal';
import { ImageChoiceModal, ImageField } from '../components/ImageChoice';
import { useSettingsScreenStyles } from '../settings/useSettingsScreenStyles';
import { skillCardWallpaper, storedImageSource } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { COMPETENCE_BANNER_STYLE } from './bannerStyle';
import { OBJECTIVE_ICON } from './objectiveLook';
import { SkillWallpaperCard } from './SkillWallpaperCard';
import { whyFailure } from './whyForm';

export interface ObjectiveValues {
  title: string;
  /** Empty when there is no skill category yet (the save makes a default one). */
  domainId: string;
  icon: string;
  /** Null follows the skill category's color. */
  color: string | null;
  image: string | null;
}

/**
 * Objective form, the same page to create and to edit (like the quest form): preview, name with icon
 * and color, skill category, optional image; Create or Save in the bottom bar, Delete at the end when
 * editing.
 */
export function ObjectiveForm({
  title: pageTitle,
  domains,
  initial,
  wallpaperId,
  submitLabel,
  onSubmit,
  onDelete,
}: {
  title: string;
  domains: readonly WhyDomain[];
  initial: ObjectiveValues;
  /** Id the automatic wallpaper is picked from while no image is chosen. */
  wallpaperId: string;
  submitLabel: string;
  onSubmit: (values: ObjectiveValues) => Promise<void>;
  onDelete?: { title: string; run: () => Promise<void> };
}) {
  const db = useDb();
  const router = useRouter();
  const screen = useSettingsScreenStyles();
  const field = useFormFieldStyles();
  const { colors } = useTheme();
  const [values, setValues] = useState<ObjectiveValues>(initial);
  const [addingDomain, setAddingDomain] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<ObjectiveValues>) => setValues((current) => ({ ...current, ...patch }));
  const chosen = domains.find((domain) => domain.id === values.domainId)?.id ?? domains[0]?.id ?? '';
  const domain = domains.find((item) => item.id === chosen);
  const moving = chosen !== initial.domainId;
  // Creating or moving here counts against that category's limit.
  const atLimit = (moving || !onDelete) && (domain?.objectives.length ?? 0) >= PRODUCT.why.maxObjectivesPerDomain;
  // Until a color is picked, the objective follows its skill category's color.
  const lookColor = values.color ?? domain?.color ?? colors.secondary;
  const canSave = values.title.trim().length > 0 && !atLimit && !busy;

  const run = async (action: () => Promise<void>, leave = () => router.back()) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      leave();
    } catch (caught) {
      setError(whyFailure(caught));
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (!canSave) return;
    void run(() => onSubmit({ ...values, domainId: chosen }));
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.flex} contentContainerStyle={screen.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <FeatureScreenHeader
          showBack
          title={pageTitle}
          trailing={
            <HeaderChip
              icon="close"
              label={en.common.cancel}
              accessibilityLabel={en.common.cancel}
              effect="cancel"
              onPress={() => router.back()}
            />
          }
        />
        <FormPreview>
          <SkillWallpaperCard
            title={values.title.trim() || en.monPourquoi.objectivePlaceholder}
            domain={domain?.name ?? en.monPourquoi.defaultDomainName}
            color={lookColor}
            icon={values.icon}
            image={storedImageSource(values.image) ?? skillCardWallpaper(wallpaperId)}
            done={0}
            total={0}
            ratio={0}
            band={COMPETENCE_BANNER_STYLE.band}
            tone={COMPETENCE_BANNER_STYLE.tone}
            glowEffect="off"
            iconStyle={COMPETENCE_BANNER_STYLE.iconStyle}
            meter={null}
            edgeProgress
            accessibilityLabel={values.title}
          />
        </FormPreview>
        <FormSection title={en.form.name}>
          <NameLookRow
            name={values.title}
            onName={(title) => set({ title })}
            icon={values.icon}
            color={lookColor}
            onEditLook={() => setLookOpen(true)}
            onSubmit={submit}
            placeholder={en.monPourquoi.objectivePlaceholder}
            maxLength={PRODUCT.why.maxObjectiveTitleLength}
          />
          {error ? <Text style={field.error}>{error}</Text> : null}
        </FormSection>
        <FormSection title={en.quests.habitColor}>
          <ColorField
            value={lookColor}
            palette={PRODUCT.categories.colorPalette}
            onChange={(color) => set({ color })}
          />
        </FormSection>
        <FormSection title={en.form.category}>
          {domains.length > 0 ? (
            <View style={styles.pick} accessibilityRole="radiogroup" accessibilityLabel={en.monPourquoi.filtersA11y}>
              {domains.map((item) => (
                <Chip
                  key={item.id}
                  label={item.name}
                  size="compact"
                  role="radio"
                  selected={item.id === chosen}
                  onPress={() => set({ domainId: item.id })}
                />
              ))}
            </View>
          ) : null}
          {atLimit ? (
            <Text style={[styles.meta, { color: colors.textFaint }]}>{en.monPourquoi.limitReached}</Text>
          ) : null}
          <Button
            label={en.settings.addSkillCategory}
            icon="plus"
            variant="ghost"
            onPress={() => setAddingDomain(true)}
          />
        </FormSection>
        <FormSection title={en.form.image}>
          <ImageField value={values.image} onChoose={() => setImageOpen(true)} onClear={() => set({ image: null })} />
        </FormSection>
        {onDelete ? (
          <DeleteButton
            label={en.monPourquoi.deleteObjective}
            body={en.monPourquoi.deleteObjectiveBody(onDelete.title)}
            // The objective's own page is gone too: back to the Competence list.
            onConfirm={() => void run(onDelete.run, () => router.dismissTo('/competence' as Href))}
          />
        ) : null}
      </ScrollView>
      <EditSaveDock label={submitLabel} disabled={!canSave} loading={busy} onSave={submit} />
      <IconCatalogModal
        visible={lookOpen}
        color={lookColor}
        icon={values.icon}
        palette={PRODUCT.categories.colorPalette}
        icons={PRODUCT.categories.iconChoices}
        onColorChange={(color) => set({ color })}
        onIconChange={(icon) => set({ icon })}
        onClose={() => setLookOpen(false)}
        part="icon"
      />
      <ImageChoiceModal
        visible={imageOpen}
        value={values.image}
        onPick={(image) => {
          set({ image });
          setImageOpen(false);
        }}
        onClose={() => setImageOpen(false)}
      />
      {addingDomain ? (
        <CategoryFormModal
          initial={{
            name: '',
            icon: PRODUCT.categories.iconChoices[0] ?? PRODUCT.habits.defaultIcon,
            color: PRODUCT.categories.colorPalette[0] ?? PRODUCT.habits.defaultColor,
          }}
          editing={false}
          palette={PRODUCT.categories.colorPalette}
          icons={PRODUCT.categories.iconChoices}
          maxNameLength={PRODUCT.why.maxDomainNameLength}
          deleteBody={en.monPourquoi.deleteDomainBody}
          failure={whyFailure}
          onClose={() => setAddingDomain(false)}
          onSave={async (look) => {
            const id = await addWhyDomain(db, systemClock, newId, look.name, look.color, look.icon);
            set({ domainId: id });
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** Values for a new objective, on the category picked in the Competence filter. */
export function newObjectiveValues(domainId: string | null): ObjectiveValues {
  return { title: '', domainId: domainId ?? '', icon: OBJECTIVE_ICON, color: null, image: null };
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  meta: { ...type.caption },
});
