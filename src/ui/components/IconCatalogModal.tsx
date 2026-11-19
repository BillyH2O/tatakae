import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import {
  iconsMatchingFilter,
  pageCount,
  pageOfIndex,
  slicePage,
  type IconFilterId,
} from '../../domain/questAppearance';
import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space, type, veil } from '../theme/tokens';
import { AppHeader } from './AppHeader';
import { FilterChips } from './FilterChips';
import { FeatureScreenHeader } from './FeatureScreenHeader';
import { ActionDock } from './ActionDock';
import { ListGroup } from './ListRow';
import { ScreenBackground } from './ScreenBackground';
import { SettingsSection } from './SettingsSection';
import { TabBar } from './TabBar';
import type { IconName } from './HabitBadge';

interface Props {
  visible: boolean;
  color: string;
  icon: string;
  palette: readonly string[];
  icons: readonly string[];
  onColorChange: (color: string) => void;
  onIconChange: (icon: string) => void;
  onClose: () => void;
  /** `icon` or `color` alone; the forms pick each in its own place. Defaults to both. */
  part?: 'both' | 'icon' | 'color';
}

const SWATCH = 32;
const ICON_TILE = 44;
const ICON_ROWS = PRODUCT.appearance.iconRows;
const COLOR_ROWS = PRODUCT.appearance.colorRows;
const COLOR_TILE = SWATCH + 8;

const ICON_FILTER_OPTIONS = PRODUCT.appearance.iconFilters.map((value) => ({
  value,
  label: en.quests.iconFilters[value],
}));

function CatalogPager({
  page,
  pages,
  onPage,
  previousLabel,
  nextLabel,
  children,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  previousLabel: string;
  nextLabel: string;
  children: ReactNode;
}) {
  const { colors: theme } = useTheme();
  if (pages <= 1) return <View style={styles.grid}>{children}</View>;
  const safe = Math.min(page, pages - 1);
  return (
    <View style={styles.pager}>
      <View style={styles.grid}>{children}</View>
      <View style={styles.pagerBar}>
        <Pressable
          onPress={() => {
            playUiEffect('arrow');
            onPage(safe - 1);
          }}
          disabled={safe === 0}
          hitSlop={8}
          style={[
            styles.arrow,
            { borderColor: theme.border, backgroundColor: theme.cell },
            safe === 0 && styles.arrowOff,
          ]}
          accessibilityRole="button"
          aria-disabled={safe === 0}
          accessibilityLabel={previousLabel}
        >
          <MaterialCommunityIcons name="chevron-left" size={22} color={theme.text} />
        </Pressable>
        <Text style={[styles.pageLabel, { color: theme.textMuted }]}>{en.quests.catalogPage(safe + 1, pages)}</Text>
        <Pressable
          onPress={() => {
            playUiEffect('arrow');
            onPage(safe + 1);
          }}
          disabled={safe >= pages - 1}
          hitSlop={8}
          style={[
            styles.arrow,
            { borderColor: theme.border, backgroundColor: theme.cell },
            safe >= pages - 1 && styles.arrowOff,
          ]}
          accessibilityRole="button"
          aria-disabled={safe >= pages - 1}
          accessibilityLabel={nextLabel}
        >
          <MaterialCommunityIcons name="chevron-right" size={22} color={theme.text} />
        </Pressable>
      </View>
    </View>
  );
}

/** Icon and color picker: profile header, tab bar, settings sections, themed icon filters. */
export function IconCatalogModal({
  visible,
  color,
  icon,
  palette,
  icons,
  onColorChange,
  onIconChange,
  onClose,
  part = 'both',
}: Props) {
  const { colors: theme } = useTheme();
  const wasVisible = useRef(false);
  const [filter, setFilter] = useState<IconFilterId>('all');
  const [colorCols, setColorCols] = useState(6);
  const [iconCols, setIconCols] = useState(6);
  const colorStride = colorCols * COLOR_ROWS;
  const iconStride = iconCols * ICON_ROWS;
  const [colorPage, setColorPage] = useState(() => pageOfIndex(palette.indexOf(color), 6 * COLOR_ROWS));
  const [iconPage, setIconPage] = useState(() => pageOfIndex(icons.indexOf(icon), 6 * ICON_ROWS));

  useEffect(() => {
    if (visible && !wasVisible.current) playUiEffect('popup');
    wasVisible.current = visible;
  }, [visible]);

  const handleClose = () => {
    setFilter('all');
    setColorPage(pageOfIndex(palette.indexOf(color), colorStride));
    setIconPage(pageOfIndex(icons.indexOf(icon), iconStride));
    onClose();
  };

  const filteredIcons = useMemo(() => iconsMatchingFilter(icons, filter), [icons, filter]);
  const colorPages = pageCount(palette.length, colorStride);
  const iconPages = pageCount(filteredIcons.length, iconStride);
  const colorPageSafe = Math.min(colorPage, colorPages - 1);
  const iconPageSafe = Math.min(iconPage, iconPages - 1);
  const visibleColors = slicePage(palette, colorPageSafe, colorStride);
  const visibleIcons = slicePage(filteredIcons, iconPageSafe, iconStride);

  const chooseFilter = (next: IconFilterId) => {
    setFilter(next);
    const list = iconsMatchingFilter(icons, next);
    setIconPage(pageOfIndex(list.indexOf(icon), iconStride));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.shell}>
        <View style={styles.backdrop} pointerEvents="none">
          <ScreenBackground veil={veil.fallback} />
        </View>
        <View style={styles.column}>
          <AppHeader />
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            <FeatureScreenHeader
              title={
                part === 'icon'
                  ? en.quests.habitIcon
                  : part === 'color'
                    ? en.quests.habitColor
                    : en.quests.iconCatalogTitle
              }
              showBack
              onBack={handleClose}
            />
            {part === 'icon' ? null : (
              <SettingsSection title={en.quests.habitColor}>
                <ListGroup>
                  <View
                    style={styles.block}
                    onLayout={(event) => {
                      const inner = event.nativeEvent.layout.width - space.md * 2;
                      const cols = Math.max(1, Math.floor((inner + space.sm) / (COLOR_TILE + space.sm)));
                      if (cols === colorCols) return;
                      setColorCols(cols);
                      setColorPage(pageOfIndex(palette.indexOf(color), cols * COLOR_ROWS));
                    }}
                  >
                    <CatalogPager
                      page={colorPageSafe}
                      pages={colorPages}
                      onPage={setColorPage}
                      previousLabel={en.quests.previousColors}
                      nextLabel={en.quests.nextColors}
                    >
                      <View style={styles.swatches}>
                        {visibleColors.map((value) => {
                          const selected = value === color;
                          return (
                            <Pressable
                              key={value}
                              onPress={() => onColorChange(value)}
                              hitSlop={4}
                              style={[styles.swatchRing, selected && { borderColor: theme.text }]}
                              accessibilityRole="radio"
                              aria-checked={selected}
                              accessibilityLabel={en.quests.colorNames[value] ?? value}
                            >
                              <View style={[styles.swatch, { backgroundColor: value }]}>
                                {selected ? (
                                  <MaterialCommunityIcons name="check-bold" size={18} color={theme.bg} />
                                ) : null}
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    </CatalogPager>
                  </View>
                </ListGroup>
              </SettingsSection>
            )}
            {part === 'color' ? null : (
              <SettingsSection title={en.quests.habitIcon}>
                <FilterChips
                  options={ICON_FILTER_OPTIONS}
                  value={filter}
                  onChange={chooseFilter}
                  size="compact"
                  layout="scroll"
                  scrollerFadeSolid={theme.bg}
                  accessibilityLabel={en.quests.iconFilterA11y}
                />
                <ListGroup>
                  <View
                    style={styles.block}
                    onLayout={(event) => {
                      const inner = event.nativeEvent.layout.width - space.md * 2;
                      const cols = Math.max(1, Math.floor((inner + space.sm) / (ICON_TILE + space.sm)));
                      if (cols === iconCols) return;
                      setIconCols(cols);
                      setIconPage(pageOfIndex(icons.indexOf(icon), cols * ICON_ROWS));
                    }}
                  >
                    <CatalogPager
                      page={iconPageSafe}
                      pages={iconPages}
                      onPage={setIconPage}
                      previousLabel={en.quests.previousIcons}
                      nextLabel={en.quests.nextIcons}
                    >
                      <View style={styles.icons}>
                        {visibleIcons.map((value) => {
                          const selected = value === icon;
                          return (
                            <Pressable
                              key={value}
                              onPress={() => onIconChange(value)}
                              style={[
                                styles.iconTile,
                                { borderColor: theme.cellBorder, backgroundColor: theme.cell },
                                selected && { borderColor: color, backgroundColor: withAlpha(color, 0.2) },
                              ]}
                              accessibilityRole="radio"
                              aria-checked={selected}
                              accessibilityLabel={en.quests.iconA11y(value)}
                            >
                              <MaterialCommunityIcons
                                name={value as IconName}
                                size={22}
                                color={selected ? color : theme.textMuted}
                              />
                            </Pressable>
                          );
                        })}
                      </View>
                    </CatalogPager>
                  </View>
                </ListGroup>
              </SettingsSection>
            )}
            <ActionDock label={en.focus.setup.done} onPress={handleClose} />
          </ScrollView>
          <TabBar />
        </View>
      </View>
    </Modal>
  );
}

/** Compact control that opens `IconCatalogModal`. */
export function EditIconButton({ onPress, iconOnly }: { onPress: () => void; iconOnly?: boolean }) {
  const { colors: theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        iconOnly ? styles.editIconOnly : styles.edit,
        { borderColor: theme.border, backgroundColor: withAlpha(theme.nightRaised, 0.35) },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={en.quests.editIcon}
    >
      <MaterialCommunityIcons name="pencil" size={iconOnly ? 22 : 16} color={theme.text} />
      {iconOnly ? null : <Text style={[styles.editLabel, { color: theme.text }]}>{en.quests.detail.edit}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  backdrop: StyleSheet.absoluteFill,
  column: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.md, gap: space.lg, paddingTop: space.xs, paddingBottom: space.xl },
  block: { padding: space.md },
  pager: { gap: space.sm, alignItems: 'center' },
  grid: { alignSelf: 'stretch' },
  pagerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: border.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowOff: { opacity: 0.35 },
  pageLabel: { ...type.label, minWidth: 52, textAlign: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  swatchRing: {
    width: SWATCH + 8,
    height: SWATCH + 8,
    borderRadius: (SWATCH + 8) / 2,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  iconTile: {
    width: ICON_TILE,
    height: ICON_TILE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: border.thin,
  },
  edit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    borderWidth: border.thin,
  },
  editIconOnly: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: border.thin,
  },
  editLabel: { ...type.label },
  pressed: { opacity: 0.7 },
});
