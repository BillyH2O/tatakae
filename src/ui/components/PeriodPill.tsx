import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { type HostInstance, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space, type } from '../theme/tokens';

interface Props<T extends string> {
  /** What the pill reads ("This week"). */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Names the menu for screen readers ("Leaderboard period"). */
  accessibilityLabel: string;
}

const MENU_WIDTH = 160;

/**
 * Period filter for a page header: a bordered pill with a chevron (it reads as a button). A tap
 * drops a small menu under it, over the page, so the header never reflows. Same look as Stats.
 */
export function PeriodPill<T extends string>({ label, options, value, onChange, accessibilityLabel }: Props<T>) {
  const { colors: theme } = useTheme();
  const anchor = useRef<HostInstance>(null);
  // Where the menu opens: under the pill, right edges aligned.
  const [menu, setMenu] = useState<{ top: number; right: number } | null>(null);

  const open = () => {
    playUiEffect('filterSmall');
    anchor.current?.measureInWindow((x, y, width, height) => {
      setMenu({ top: y + height + 6, right: x + width });
    });
  };
  const close = () => setMenu(null);
  // Tabs stay mounted: leaving the screen must not leave the menu floating over the next one.
  useFocusEffect(useCallback(() => () => setMenu(null), []));

  return (
    <>
      <Pressable
        ref={anchor}
        onPress={open}
        hitSlop={6}
        // Same blue as the selected filters elsewhere (SegmentedControl): border, soft glow, fill.
        style={({ pressed }) => [
          styles.pill,
          {
            borderColor: theme.borderStrong,
            backgroundColor: theme.selected,
            boxShadow: `0 0 6px ${withAlpha(theme.borderStrong, 0.22)}`,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={en.stats.periodPickA11y(label)}
        aria-expanded={menu !== null}
      >
        <Text style={[styles.label, { color: theme.text }]} numberOfLines={1}>
          {label}
        </Text>
        <MaterialCommunityIcons name={menu ? 'chevron-up' : 'chevron-down'} size={18} color={theme.text} />
      </Pressable>

      <Modal visible={menu !== null} transparent animationType="fade" onRequestClose={close}>
        {/* Tapping anywhere outside closes the menu. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={en.common.cancel} />
        {menu ? (
          <View
            style={[
              styles.menu,
              {
                top: menu.top,
                left: Math.max(space.sm, menu.right - MENU_WIDTH),
                borderColor: theme.borderStrong,
                backgroundColor: theme.nightRaised,
              },
            ]}
            accessibilityRole="menu"
            accessibilityLabel={accessibilityLabel}
          >
            {options.map((option) => {
              const active = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    playUiEffect('filterSmall');
                    close();
                    if (!active) onChange(option.value);
                  }}
                  style={({ pressed }) => [styles.item, (active || pressed) && { backgroundColor: theme.selected }]}
                  accessibilityRole="menuitem"
                  aria-selected={active}
                >
                  <Text style={[styles.itemLabel, { color: active ? theme.borderStrong : theme.textMuted }]}>{option.label}</Text>
                  {active ? <MaterialCommunityIcons name="check" size={18} color={theme.borderStrong} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    flexShrink: 1,
    height: 34,
    paddingLeft: space.md,
    paddingRight: space.sm,
    borderRadius: 17,
    borderWidth: 1,
  },
  label: { ...type.caption, fontWeight: '600', fontFamily: rpgFont.hudMedium },
  pressed: { transform: [{ scale: 0.94 }] },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    paddingVertical: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  itemLabel: { ...type.caption, fontSize: 14, fontFamily: rpgFont.hudMedium },
});
