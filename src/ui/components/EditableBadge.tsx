import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { playUiEffect } from '../audio/playUiEffect';
import { useTheme } from '../theme/ThemeProvider';
import { border } from '../theme/tokens';
import { QuestIcon } from './QuestJournalParts';

/** Lit icon tile (as on a quest card) that opens the icon picker. The pencil on the corner says it is tappable. */
export function EditableBadge({
  icon,
  color,
  accessibilityLabel,
  onPress,
  size = 32,
  quit = false,
}: {
  icon: string;
  color: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** Badge size; the forms use a larger one next to the name field. */
  size?: number;
  /** Habit to quit: the corner "forbidden" mark. */
  quit?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('button');
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.hit, { width: size + 4, height: size + 4 }, pressed && styles.pressed]}
    >
      <QuestIcon icon={icon} color={color} phase="done" flat colorMode="parts" size={size} quit={quit} />
      <View style={[styles.pencil, size >= 44 && styles.pencilLarge, { backgroundColor: colors.nightRaised, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="pencil" size={size >= 44 ? 13 : 10} color={colors.text} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { justifyContent: 'center', alignItems: 'center' },
  pressed: { transform: [{ scale: 0.94 }] },
  pencil: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: border.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pencilLarge: { width: 20, height: 20, borderRadius: 10 },
});
