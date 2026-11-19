import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, type ImageSource } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

/**
 * One answer across the whole width (the pattern of the top screen-time and self-improvement apps):
 * the painted icon in a round badge, the label, a detail on the right. The chosen row looks like a
 * picked filter (selected fill, strong border, halo), the tick in the accent; several answers show a box on the right.
 */
export function OptionRow({
  selected,
  icon,
  label,
  detail,
  multi,
  onPress,
}: {
  selected: boolean;
  icon: ImageSource;
  label: string;
  detail?: string;
  multi?: boolean;
  onPress: () => void;
}) {
  const { colors, palette } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('filterSmall');
        onPress();
      }}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      aria-checked={multi ? selected : undefined}
      aria-selected={multi ? undefined : selected}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      style={({ pressed }) => [
        styles.row,
        selected ? selectedCard(colors) : { backgroundColor: withAlpha(colors.night, 0.78), borderColor: withAlpha(colors.text, 0.14) },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.badge, { backgroundColor: withAlpha(colors.text, selected ? 0.12 : 0.08) }]}>
        <Image source={icon} style={styles.icon} contentFit="contain" />
      </View>
      <Text style={[styles.label, { color: colors.text }, selected && styles.labelSelected]} numberOfLines={2}>
        {label}
      </Text>
      {detail ? <Text style={[styles.detail, { color: withAlpha(colors.text, selected ? 0.8 : 0.62) }]}>{detail}</Text> : null}
      {multi ? (
        <MaterialCommunityIcons
          name={selected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
          size={22}
          color={selected ? palette.secondary : withAlpha(colors.text, 0.35)}
        />
      ) : selected ? (
        <MaterialCommunityIcons name="check-circle" size={22} color={palette.secondary} />
      ) : null}
    </Pressable>
  );
}

/** A picked answer looks like a picked filter (`Chip`): the realm's selected fill, its strong border and halo. */
function selectedCard(colors: { selected: string; borderStrong: string }) {
  return {
    backgroundColor: colors.selected,
    borderColor: colors.borderStrong,
    boxShadow: `0 0 12px ${withAlpha(colors.borderStrong, 0.45)}`,
  };
}

/** A column of rows, with the room between them the reference apps keep. */
export function OptionList({ children, multi }: { children: React.ReactNode; multi?: boolean }) {
  return (
    <View style={styles.list} accessibilityRole={multi ? undefined : 'radiogroup'}>
      {children}
    </View>
  );
}

/**
 * A compact answer for long multi-answer lists (the eight domains): half the width, so two rows of
 * answers fit where one did and the question never scrolls. The chosen tile looks like a picked filter, like a row.
 */
export function OptionTile({
  selected,
  icon,
  label,
  disabled,
  onPress,
}: {
  selected: boolean;
  icon: ImageSource;
  label: string;
  /** The list is full: faded and untappable until a pick is dropped. */
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        playUiEffect('filterSmall');
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="checkbox"
      aria-checked={selected} aria-disabled={Boolean(disabled)}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.tile,
        disabled && styles.faded,
        selected ? selectedCard(colors) : { backgroundColor: withAlpha(colors.night, 0.78), borderColor: withAlpha(colors.text, 0.14) },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.tileBadge, { backgroundColor: withAlpha(colors.text, selected ? 0.12 : 0.08) }]}>
        <Image source={icon} style={styles.tileIcon} contentFit="contain" />
      </View>
      <Text style={[styles.tileLabel, { color: colors.text }, selected && styles.labelSelected]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Two tiles per row. */
export function OptionGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm },
  tile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 54,
    paddingLeft: space.sm,
    paddingRight: space.sm,
    borderRadius: 18,
    borderWidth: 1,
  },
  tileBadge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  tileIcon: { width: 22, height: 22 },
  tileLabel: { flex: 1, fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 60,
    paddingLeft: space.sm,
    paddingRight: space.lg,
    paddingVertical: space.sm,
    borderRadius: 20,
    borderWidth: 1,
  },
  pressed: { opacity: 0.85 },
  faded: { opacity: 0.38 },
  badge: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 28, height: 28 },
  label: { flex: 1, fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 22 },
  detail: { ...type.label, fontSize: 13 },
  labelSelected: { fontWeight: '600' },
});
