import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { Dispatch, SetStateAction } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import type { WhyStep, WhyStepResourceKind } from '../../domain/types';
import { en } from '../../i18n/en';
import { newId } from '../../services/ids';
import { playUiEffect } from '../audio/playUiEffect';
import { Chip } from '../components/Chip';
import { HeaderChip } from '../components/FeatureScreenHeader';
import { EditableBadge } from '../components/EditableBadge';
import { IconCatalogModal } from '../components/IconCatalogModal';
import { ListGroup } from '../components/ListRow';
import { SettingsSection } from '../components/SettingsSection';
import { useState } from 'react';

import { useTheme } from '../theme/ThemeProvider';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { radius, space, type } from '../theme/tokens';
import { AppTextInput } from '../components/AppTextInput';

export interface ResourceDraft {
  id: string;
  label: string;
  url: string;
  kind: WhyStepResourceKind;
}

export interface SubtaskDraft {
  id: string;
  title: string;
  done: boolean;
}

export interface StepDraft {
  title: string;
  icon: string;
  detail: string;
  resources: ResourceDraft[];
  subtasks: SubtaskDraft[];
}

export const RESOURCE_KINDS: readonly WhyStepResourceKind[] = ['link', 'video', 'document', 'audio'];

export function emptyStepDraft(): StepDraft {
  return { title: '', icon: '', detail: '', resources: [], subtasks: [] };
}

export function toStepDraft(step: WhyStep): StepDraft {
  return {
    title: step.title,
    icon: step.icon,
    detail: step.detail,
    resources: step.resources.map((resource) => ({
      id: resource.id,
      label: resource.label,
      url: resource.url,
      kind: resource.kind,
    })),
    subtasks: step.subtasks.map((subtask) => ({ id: subtask.id, title: subtask.title, done: subtask.done })),
  };
}

export function isStepDraftValid(draft: StepDraft): boolean {
  const title = draft.title.trim();
  if (title.length === 0 || title.length > PRODUCT.why.maxStepTitleLength) return false;
  if (draft.detail.trim().length > PRODUCT.why.maxStepDetailLength) return false;
  if (draft.resources.length > PRODUCT.why.maxResourcesPerStep) return false;
  if (draft.subtasks.length > PRODUCT.why.maxSubtasksPerStep) return false;
  if (draft.resources.some((resource) => !resource.label.trim() || !resource.url.trim())) return false;
  if (draft.subtasks.some((subtask) => !subtask.title.trim())) return false;
  return true;
}

export function resourceKindLabel(kind: WhyStepResourceKind): string {
  if (kind === 'video') return 'Video';
  if (kind === 'document') return 'Document';
  if (kind === 'audio') return 'Audio';
  return 'Link';
}

type SetDraft = Dispatch<SetStateAction<StepDraft | null>>;

/** Icon picker and title input for a step draft. */
export function WhyStepTitleField({ draft, setDraft, color }: { draft: StepDraft; setDraft: SetDraft; color: string }) {
  const field = useFormFieldStyles();
  const [open, setOpen] = useState(false);
  return (
    // Same row as a quest's name: badge with its edit button, then the name field.
    <View style={styles.titleBlock}>
      <EditableBadge
        icon={draft.icon || 'flag-outline'}
        color={color}
        size={46}
        accessibilityLabel={en.quests.editIcon}
        onPress={() => setOpen(true)}
      />
      <AppTextInput
        value={draft.title}
        onChangeText={(title) => setDraft((current) => (current ? { ...current, title } : current))}
        maxLength={PRODUCT.why.maxStepTitleLength}
        placeholder={en.monPourquoi.stepPlaceholder}
        placeholderTextColor={field.placeholderColor}
        style={[field.input, styles.titleInput]}
        accessibilityLabel={en.monPourquoi.stepName}
      />
      <IconCatalogModal
        visible={open}
        color={color}
        icon={draft.icon}
        palette={PRODUCT.habits.colorPalette}
        icons={PRODUCT.habits.iconChoices}
        onColorChange={() => undefined}
        onIconChange={(icon) => setDraft((current) => (current ? { ...current, icon } : current))}
        onClose={() => setOpen(false)}
        part="icon"
      />
    </View>
  );
}

/** Description, resources and sub-tasks editors for a step draft. */
export function WhyStepDraftFields({ draft, setDraft }: { draft: StepDraft; setDraft: SetDraft }) {
  const field = useFormFieldStyles();
  const { colors } = useTheme();

  const patchResource = (id: string, patch: Partial<ResourceDraft>) =>
    setDraft((current) =>
      current
        ? { ...current, resources: current.resources.map((row) => (row.id === id ? { ...row, ...patch } : row)) }
        : current,
    );
  const patchSubtask = (id: string, patch: Partial<SubtaskDraft>) =>
    setDraft((current) =>
      current
        ? { ...current, subtasks: current.subtasks.map((row) => (row.id === id ? { ...row, ...patch } : row)) }
        : current,
    );

  return (
    <>
      <SettingsSection title={en.monPourquoi.stepDescription}>
        <ListGroup>
          <View style={styles.block}>
            <AppTextInput
              value={draft.detail}
              onChangeText={(detail) => setDraft((current) => (current ? { ...current, detail } : current))}
              placeholder={en.monPourquoi.stepDescriptionPlaceholder}
              placeholderTextColor={field.placeholderColor}
              style={[field.input, styles.detailInput]}
              maxLength={PRODUCT.why.maxStepDetailLength}
              multiline
              textAlignVertical="top"
              accessibilityLabel={en.monPourquoi.stepDescription}
            />
          </View>
        </ListGroup>
      </SettingsSection>

      <SettingsSection title={en.monPourquoi.stepSubtasks}>
        <View style={styles.stack}>
          {draft.subtasks.map((subtask) => (
            <View key={subtask.id} style={styles.subtaskEdit}>
              <AppTextInput
                value={subtask.title}
                onChangeText={(title) => patchSubtask(subtask.id, { title })}
                placeholder={en.monPourquoi.stepPlaceholder}
                placeholderTextColor={field.placeholderColor}
                style={[field.input, styles.subtaskInput]}
                maxLength={PRODUCT.why.maxSubtaskTitleLength}
              />
              <HeaderChip
                icon="close"
                effect="cancel"
                accessibilityLabel={en.monPourquoi.delete}
                onPress={() =>
                  setDraft((current) =>
                    current
                      ? { ...current, subtasks: current.subtasks.filter((row) => row.id !== subtask.id) }
                      : current,
                  )
                }
              />
            </View>
          ))}
          {draft.subtasks.length < PRODUCT.why.maxSubtasksPerStep ? (
            <Pressable
              onPress={() => {
                playUiEffect('button');
                setDraft((current) =>
                  current
                    ? { ...current, subtasks: [...current.subtasks, { id: newId(), title: '', done: false }] }
                    : current,
                );
              }}
              style={styles.addRow}
              accessibilityRole="button"
              accessibilityLabel={en.monPourquoi.addSubtask}
            >
              <MaterialCommunityIcons name="plus" size={18} color={colors.textMuted} />
              <Text style={[styles.addLabel, { color: colors.textMuted }]}>{en.monPourquoi.addSubtask}</Text>
            </Pressable>
          ) : null}
        </View>
      </SettingsSection>

      <SettingsSection title={en.monPourquoi.stepResources}>
        <View style={styles.stack}>
          {draft.resources.map((resource) => (
            <View key={resource.id} style={[styles.editorCard, { borderColor: colors.border }]}>
              <View style={styles.kindRow}>
                {RESOURCE_KINDS.map((kind) => (
                  <Chip
                    key={kind}
                    label={resourceKindLabel(kind)}
                    size="compact"
                    selected={resource.kind === kind}
                    onPress={() => patchResource(resource.id, { kind })}
                  />
                ))}
              </View>
              <AppTextInput
                value={resource.label}
                onChangeText={(label) => patchResource(resource.id, { label })}
                placeholder={en.monPourquoi.resourceLabel}
                placeholderTextColor={field.placeholderColor}
                style={field.input}
                maxLength={PRODUCT.why.maxResourceLabelLength}
              />
              <AppTextInput
                value={resource.url}
                onChangeText={(url) => patchResource(resource.id, { url })}
                placeholder={en.monPourquoi.resourceUrl}
                placeholderTextColor={field.placeholderColor}
                style={field.input}
                maxLength={PRODUCT.why.maxResourceUrlLength}
                autoCapitalize="none"
              />
              <HeaderChip
                icon="close"
                effect="cancel"
                accessibilityLabel={en.monPourquoi.delete}
                onPress={() =>
                  setDraft((current) =>
                    current
                      ? { ...current, resources: current.resources.filter((row) => row.id !== resource.id) }
                      : current,
                  )
                }
              />
            </View>
          ))}
          {draft.resources.length < PRODUCT.why.maxResourcesPerStep ? (
            <Pressable
              onPress={() => {
                playUiEffect('button');
                setDraft((current) =>
                  current
                    ? {
                        ...current,
                        resources: [...current.resources, { id: newId(), label: '', url: '', kind: 'link' as const }],
                      }
                    : current,
                );
              }}
              style={styles.addRow}
              accessibilityRole="button"
              accessibilityLabel={en.monPourquoi.addResource}
            >
              <MaterialCommunityIcons name="plus" size={18} color={colors.textMuted} />
              <Text style={[styles.addLabel, { color: colors.textMuted }]}>{en.monPourquoi.addResource}</Text>
            </Pressable>
          ) : null}
        </View>
      </SettingsSection>
    </>
  );
}

const styles = StyleSheet.create({
  titleBlock: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', minWidth: 0, gap: space.sm },
  titleInput: { flex: 1, fontSize: 16 },
  block: { padding: space.md },
  detailInput: { minHeight: 120, textAlignVertical: 'top', paddingTop: space.sm + 2, paddingBottom: space.sm },
  stack: { gap: space.sm },
  editorCard: {
    alignSelf: 'stretch',
    minWidth: 0,
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  kindRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 },
  addLabel: { ...type.caption },
  subtaskEdit: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', minWidth: 0, gap: space.sm },
  subtaskInput: { flex: 1, minWidth: 0 },
});
