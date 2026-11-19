import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { space } from '../theme/tokens';
import { Button } from './Button';
import { AppTextInput } from './AppTextInput';

interface Props {
  items: readonly string[];
  onChange: (items: string[]) => void;
}

/** Named tasks for a checklist quest. At least one row, up to the product cap. */
export function ChecklistItemFields({ items, onChange }: Props) {
  const field = useFormFieldStyles();
  const { colors } = useTheme();
  const max = PRODUCT.quests.maxChecklistItems;

  return (
    <View style={styles.list}>
      {items.map((item, index) => (
        <View key={index} style={styles.row}>
          <AppTextInput
            value={item}
            onChangeText={(value) => {
              const next = items.slice();
              next[index] = value;
              onChange(next);
            }}
            placeholder={en.quests.tracking.checklistItem(index + 1)}
            placeholderTextColor={field.placeholderColor}
            maxLength={PRODUCT.quests.maxTrackingUnitLength}
            style={[field.input, styles.input]}
            accessibilityLabel={en.quests.tracking.checklistItem(index + 1)}
          />
          {items.length > 1 ? (
            <Pressable
              onPress={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={en.quests.tracking.removeChecklistItem}
              style={styles.remove}
            >
              <MaterialCommunityIcons name="close" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      ))}
      {items.length < max ? (
        <Button
          label={en.quests.tracking.addChecklistItem}
          variant="ghost"
          onPress={() => onChange([...items, ''])}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: { flex: 1 },
  remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
