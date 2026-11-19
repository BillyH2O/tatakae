import { type Href, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { en } from '../../i18n/en';
import { Chip } from './Chip';
import { HorizontalChipScroller } from './HorizontalChipScroller';

export interface CategoryFilterOption {
  key: string;
  label: string;
  /** Marks the "every category" chip. */
  all?: boolean;
}

interface Props {
  options: readonly CategoryFilterOption[];
  selectedKey: string;
  onSelect: (key: string) => void;
  /** Category page opened by the cog chip at the end of the rail. */
  manageHref: Href;
  /** Dimmed and not pressable (a filter the current view cannot apply). */
  disabled?: boolean;
}

/**
 * Category filter shared by Quests and Competence: one horizontally scrolling rail of chips, one per
 * category, with a cog chip at its end opening the category page.
 */
export function CategoryFilterSelector({ options, selectedKey, onSelect, manageHref, disabled }: Props) {
  const router = useRouter();
  return (
    <View
      style={[styles.root, disabled && styles.disabled]}
      pointerEvents={disabled ? 'none' : 'auto'}
      accessibilityRole="radiogroup"
      accessibilityLabel={en.quests.filter.categoriesA11y}
      aria-disabled={disabled}
    >
      <HorizontalChipScroller>
        {options.map((option) => {
          const selected = option.key === selectedKey;
          return (
            <Chip
              key={option.key}
              label={option.label}
              icon={option.all ? 'shape-outline' : undefined}
              size="compact"
              role="radio"
              selected={selected}
              onPress={() => onSelect(option.key)}
              accessibilityLabel={en.quests.filter.categoryOptionA11y(option.label, selected)}
            />
          );
        })}
        <Chip
          label={en.quests.filter.manageCategoriesA11y}
          icon="cog-outline"
          iconOnly
          selected={false}
          onPress={() => router.push(manageHref)}
        />
      </HorizontalChipScroller>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minWidth: 0 },
  disabled: { opacity: 0.4 },
});
