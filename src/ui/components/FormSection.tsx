import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { space, type } from '../theme/tokens';
import { EditableBadge } from './EditableBadge';
import { QuestIcon } from './QuestJournalParts';
import { ListGroup } from './ListRow';
import { SettingsSection } from './SettingsSection';
import { AppTextInput } from './AppTextInput';

/**
 * One block of a create form (new quest, new objective, new category): a title in the section color
 * over a framed group, so every add form reads the same way, on a page or in a modal.
 */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SettingsSection title={title}>
      <ListGroup>
        <View style={styles.block}>{children}</View>
      </ListGroup>
    </SettingsSection>
  );
}

/** Icon badge beside a form's name field: as tall as the field. */
const FORM_BADGE = 46;
const SWATCH = 26;

/** Name field with its icon and color on the same line: the badge (pencil on the corner) opens them. */
export function NameLookRow({
  name,
  onName,
  icon,
  color,
  onEditLook,
  placeholder,
  maxLength,
  autoFocus,
  onSubmit,
  onEndEditing,
  quit = false,
}: {
  name: string;
  onName: (name: string) => void;
  icon: string;
  color: string;
  /** Omitted when the look is fixed (to-do): the icon is shown, not editable. */
  onEditLook?: () => void;
  placeholder: string;
  maxLength: number;
  autoFocus?: boolean;
  onSubmit?: () => void;
  /** Saves in place (edit screens) when the field loses focus. */
  onEndEditing?: () => void;
  /** Habit to quit: the corner "forbidden" mark on the badge. */
  quit?: boolean;
}) {
  const field = useFormFieldStyles();
  return (
    <View style={styles.nameRow}>
      {onEditLook ? (
        <EditableBadge
          icon={icon}
          color={color}
          accessibilityLabel={en.quests.editIcon}
          onPress={onEditLook}
          size={FORM_BADGE}
          quit={quit}
        />
      ) : (
        <View style={styles.fixedBadge}>
          <QuestIcon icon={icon} color={color} phase="done" flat colorMode="parts" size={FORM_BADGE} />
        </View>
      )}
      <AppTextInput
        value={name}
        onChangeText={onName}
        onSubmitEditing={onSubmit}
        onEndEditing={onEndEditing}
        placeholder={placeholder}
        placeholderTextColor={field.placeholderColor}
        maxLength={maxLength}
        autoFocus={autoFocus}
        accessibilityLabel={en.form.name}
        style={[field.input, styles.nameInput]}
      />
    </View>
  );
}

/** Color choice on its own row of swatches, apart from the icon. */
export function ColorField({
  value,
  palette,
  onChange,
}: {
  value: string;
  palette: readonly string[];
  onChange: (color: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel={en.quests.habitColor}>
      {palette.map((color) => {
        const selected = color.toLowerCase() === value.toLowerCase();
        return (
          <Pressable
            key={color}
            onPress={() => onChange(color)}
            hitSlop={3}
            style={[styles.swatchRing, selected && { borderColor: colors.text }]}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={en.quests.colorNames[color] ?? color}
          >
            <View style={[styles.swatch, { backgroundColor: color }]}>
              {selected ? <MaterialCommunityIcons name="check-bold" size={14} color={colors.bg} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Live look of what the form creates, above its fields. */
export function FormPreview({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
      <Text style={[styles.previewLabel, { color: colors.textFaint }]}>{en.form.preview}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fixedBadge: { width: FORM_BADGE + 4, height: FORM_BADGE + 4, alignItems: 'center', justifyContent: 'center' },
  block: { padding: space.md, gap: space.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  nameInput: { flex: 1 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  swatchRing: {
    width: SWATCH + 6,
    height: SWATCH + 6,
    borderRadius: (SWATCH + 6) / 2,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: SWATCH / 2, alignItems: 'center', justifyContent: 'center' },
  preview: { gap: space.xs, pointerEvents: 'none' },
  previewLabel: { ...type.caption, textAlign: 'center' },
});
