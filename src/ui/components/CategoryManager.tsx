import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { border, space, type } from '../theme/tokens';
import { Button } from './Button';
import { ConfirmDeleteModal } from './DeleteButton';
import { EditSaveDock } from './EditSaveDock';
import { ColorField, FormPreview, FormSection, NameLookRow } from './FormSection';
import { FeatureScreenHeader, HeaderActionRow, HeaderChip } from './FeatureScreenHeader';
import { HabitBadge } from './HabitBadge';
import { EditableBadge } from './EditableBadge';
import { IconCatalogModal } from './IconCatalogModal';
import { ListGroup } from './ListRow';
import { SessionFocusModal } from './SessionFocusModal';
import { AppTextInput } from './AppTextInput';

export interface ManagedCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface CategoryLook {
  name: string;
  icon: string;
  color: string;
}

interface Props {
  title: string;
  /** Header chip label, e.g. "Add category". */
  addLabel: string;
  note?: string;
  categories: readonly ManagedCategory[] | undefined;
  palette: readonly string[];
  icons: readonly string[];
  maxNameLength: number;
  /** Body of the delete confirmation for one category. */
  deleteBody: (name: string) => string;
  onCreate: (look: CategoryLook) => Promise<void>;
  onUpdate: (id: string, look: CategoryLook) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMove: (id: string, direction: -1 | 1) => Promise<void>;
  /** Turns a failed write into a message for the form. */
  failure: (error: unknown) => string;
}

/**
 * Category page shared by Quests and Competence, so both behave the same. Reading by default; "+ Add"
 * opens the category window; Edit turns every row into a form (pencil on the icon, name field,
 * reorder, delete) with Cancel in the header and Save in the bottom bar, like any other edit mode.
 */
export function CategoryManager({
  title,
  addLabel,
  note,
  categories,
  palette,
  icons,
  maxNameLength,
  deleteBody,
  onCreate,
  onUpdate,
  onDelete,
  onMove,
  failure,
}: Props) {
  const { colors } = useTheme();
  const field = useFormFieldStyles();
  const [creating, setCreating] = useState(false);
  /** Edited name, icon and color per category while in edit mode; null when reading. */
  const [drafts, setDrafts] = useState<Record<string, CategoryLook> | null>(null);
  /** Category whose icon or color is being picked, each in its own picker. */
  const [lookOf, setLookOf] = useState<{ id: string; part: 'icon' | 'color' } | null>(null);
  const [deleting, setDeleting] = useState<ManagedCategory | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = categories ?? [];
  const editing = drafts !== null;
  const draftOf = (category: ManagedCategory): CategoryLook => drafts?.[category.id] ?? category;
  const patch = (id: string, change: Partial<CategoryLook>) =>
    setDrafts((current) => {
      if (!current) return current;
      const base = current[id] ?? list.find((category) => category.id === id);
      return base ? { ...current, [id]: { ...base, ...change } } : current;
    });
  const canSave = !busy && list.every((category) => draftOf(category).name.trim().length > 0);

  const save = async () => {
    if (!drafts || !canSave) return;
    setBusy(true);
    setError(null);
    try {
      for (const category of list) {
        const draft = drafts[category.id];
        if (!draft) continue;
        const next = { ...draft, name: draft.name.trim() };
        if (next.name !== category.name || next.icon !== category.icon || next.color !== category.color) {
          await onUpdate(category.id, next);
        }
      }
      setDrafts(null);
    } catch (caught) {
      setError(failure(caught));
    } finally {
      setBusy(false);
    }
  };

  const remove = (target: ManagedCategory) => {
    setDeleting(null);
    onDelete(target.id).then(
      () =>
        setDrafts((current) => {
          if (!current) return current;
          const next = { ...current };
          delete next[target.id];
          return next;
        }),
      (caught: unknown) => setError(failure(caught)),
    );
  };

  const lookCategory = list.find((category) => category.id === lookOf?.id);
  const look = lookCategory ? draftOf(lookCategory) : null;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <FeatureScreenHeader
          title={title}
          showBack
          trailing={
            editing ? (
              <HeaderChip
                icon="close"
                label={en.common.cancel}
                accessibilityLabel={en.common.cancel}
                effect="cancel"
                onPress={() => {
                  setDrafts(null);
                  setError(null);
                }}
              />
            ) : (
              <HeaderActionRow>
                {list.length > 0 ? (
                  <HeaderChip
                    icon="pencil"
                    accessibilityLabel={en.quests.detail.edit}
                    onPress={() => {
                      setError(null);
                      setDrafts({});
                    }}
                  />
                ) : null}
                <HeaderChip
                  icon="plus"
                  label={addLabel}
                  accessibilityLabel={addLabel}
                  onPress={() => setCreating(true)}
                />
              </HeaderActionRow>
            )
          }
        />
        {note ? <Text style={[styles.note, { color: colors.textFaint }]}>{note}</Text> : null}
        {error ? <Text style={field.error}>{error}</Text> : null}
        {categories === undefined ? (
          <Text style={[styles.note, { color: colors.textMuted }]}>…</Text>
        ) : list.length > 0 ? (
          <ListGroup>
            {list.map((category, index) => {
              const draft = draftOf(category);
              return (
                <View
                  key={category.id}
                  style={[styles.row, index > 0 && [styles.separated, { borderTopColor: colors.cellBorder }]]}
                >
                  {editing ? (
                    <>
                      <EditableBadge
                        icon={draft.icon}
                        color={draft.color}
                        accessibilityLabel={en.quests.editIcon}
                        onPress={() => setLookOf({ id: category.id, part: 'icon' })}
                      />
                      <Pressable
                        onPress={() => setLookOf({ id: category.id, part: 'color' })}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={en.quests.habitColor}
                        style={[styles.colorDot, { backgroundColor: draft.color, borderColor: colors.border }]}
                      />
                      <AppTextInput
                        value={draft.name}
                        onChangeText={(name) => patch(category.id, { name })}
                        maxLength={maxNameLength}
                        placeholder={en.settings.nameLabel}
                        placeholderTextColor={field.placeholderColor}
                        accessibilityLabel={en.settings.nameLabel}
                        style={[field.input, styles.nameInput]}
                      />
                      <HeaderChip
                        icon="chevron-up"
                        accessibilityLabel={en.categoryManager.moveUpA11y(category.name)}
                        disabled={index === 0}
                        onPress={() => void onMove(category.id, -1)}
                      />
                      <HeaderChip
                        icon="chevron-down"
                        accessibilityLabel={en.categoryManager.moveDownA11y(category.name)}
                        disabled={index === list.length - 1}
                        onPress={() => void onMove(category.id, 1)}
                      />
                      <HeaderChip
                        icon="trash-can-outline"
                        effect="cancel"
                        accessibilityLabel={en.categoryManager.deleteLabel}
                        onPress={() => setDeleting(category)}
                      />
                    </>
                  ) : (
                    <>
                      <HabitBadge icon={category.icon} color={category.color} size={32} exact />
                      <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                        {category.name}
                      </Text>
                    </>
                  )}
                </View>
              );
            })}
          </ListGroup>
        ) : null}
      </ScrollView>
      {editing ? <EditSaveDock onSave={() => void save()} disabled={!canSave} loading={busy} /> : null}
      {lookCategory && look ? (
        <IconCatalogModal
          visible
          color={look.color}
          icon={look.icon}
          palette={palette}
          icons={icons}
          onColorChange={(color) => patch(lookCategory.id, { color })}
          onIconChange={(icon) => patch(lookCategory.id, { icon })}
          onClose={() => setLookOf(null)}
          part={lookOf?.part ?? 'icon'}
        />
      ) : null}
      <ConfirmDeleteModal
        visible={deleting !== null}
        title={en.categoryManager.deleteLabel}
        body={deleting ? deleteBody(deleting.name) : ''}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) remove(deleting);
        }}
      />
      {creating ? (
        <CategoryFormModal
          initial={{ name: '', icon: icons[0] ?? 'shape-outline', color: palette[0] ?? colors.secondary }}
          editing={false}
          palette={palette}
          icons={icons}
          maxNameLength={maxNameLength}
          deleteBody={deleteBody}
          failure={failure}
          onClose={() => setCreating(false)}
          onSave={onCreate}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

/**
 * Name, icon and color in a modal. Create and edit share it; edit adds Delete at the end of the form.
 * Also used to create a category from a quest form, so there is one way to make a category.
 */
export function CategoryFormModal({
  initial,
  editing,
  palette,
  icons,
  maxNameLength,
  deleteBody,
  failure,
  onClose,
  onSave,
  onDelete,
}: {
  initial: CategoryLook;
  editing: boolean;
  palette: readonly string[];
  icons: readonly string[];
  maxNameLength: number;
  deleteBody: (name: string) => string;
  failure: (error: unknown) => string;
  onClose: () => void;
  onSave: (look: CategoryLook) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const field = useFormFieldStyles();
  const { colors } = useTheme();
  const [look, setLook] = useState<CategoryLook>(initial);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSave = look.name.trim().length > 0 && !busy;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (caught) {
      setError(failure(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SessionFocusModal
        visible={!catalogOpen && !confirming}
        onClose={onClose}
        wide
        badgeIcon={editing ? 'pencil' : 'plus'}
        title={editing ? en.categoryManager.editTitle : en.categoryManager.newTitle}
        actions={[
          {
            label: editing ? en.common.save : en.common.create,
            variant: 'primary',
            disabled: !canSave,
            loading: busy,
            onPress: () => void run(() => onSave({ ...look, name: look.name.trim() })),
          },
          { label: en.common.cancel, variant: 'ghost', onPress: onClose },
        ]}
      >
        <View style={styles.form}>
          <FormPreview>
            <View
              style={[
                styles.previewChip,
                { borderColor: withAlpha(look.color, 0.6), backgroundColor: withAlpha(look.color, 0.12) },
              ]}
            >
              <HabitBadge icon={look.icon} color={look.color} size={32} exact />
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {look.name.trim() || en.settings.nameLabel}
              </Text>
            </View>
          </FormPreview>
          <FormSection title={en.form.name}>
            <NameLookRow
              name={look.name}
              onName={(name) => setLook((current) => ({ ...current, name }))}
              icon={look.icon}
              color={look.color}
              onEditLook={() => setCatalogOpen(true)}
              placeholder={en.settings.nameLabel}
              maxLength={maxNameLength}
              autoFocus={!editing}
            />
          </FormSection>
          <FormSection title={en.quests.habitColor}>
            <ColorField
              value={look.color}
              palette={palette}
              onChange={(color) => setLook((current) => ({ ...current, color }))}
            />
          </FormSection>
          {error ? <Text style={field.error}>{error}</Text> : null}
          {onDelete ? (
            <Button
              label={en.categoryManager.deleteLabel}
              icon="trash-can-outline"
              variant="danger"
              onPress={() => setConfirming(true)}
            />
          ) : null}
        </View>
      </SessionFocusModal>
      <IconCatalogModal
        visible={catalogOpen}
        color={look.color}
        icon={look.icon}
        palette={palette}
        icons={icons}
        onColorChange={(color) => setLook((current) => ({ ...current, color }))}
        onIconChange={(icon) => setLook((current) => ({ ...current, icon }))}
        onClose={() => setCatalogOpen(false)}
        part="icon"
      />
      {onDelete ? (
        <ConfirmDeleteModal
          visible={confirming}
          title={en.categoryManager.deleteLabel}
          body={deleteBody(initial.name)}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            void run(onDelete);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.lg },
  note: { ...type.caption },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 56,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  separated: { borderTopWidth: border.thin },
  name: { ...type.body, flex: 1 },
  colorDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  nameInput: { flex: 1, minHeight: 36, paddingHorizontal: space.sm, paddingVertical: space.xs },
  form: { gap: space.md, alignSelf: 'stretch' },
  lookRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  lookLabel: { ...type.body, marginTop: 0 },
  previewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'center',
    maxWidth: '100%',
    borderWidth: border.thin,
    borderRadius: 999,
    paddingVertical: space.xs,
    paddingLeft: space.xs,
    paddingRight: space.md,
  },
});
