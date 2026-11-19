import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { Category } from '../../../domain/types';
import { en } from '../../../i18n/en';
import { playUiEffect } from '../../audio/playUiEffect';
import { ListGroup } from '../../components/ListRow';
import { SettingsSection } from '../../components/SettingsSection';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';
import { RpgPanel } from './RpgPanel';
import {
  prepareChevronColor,
  prepareIconColor,
  preparePanelStyles,
  prepareTitleColor,
} from './preparePanelStyles';

interface Props {
  categories: readonly Category[];
  value: string | null;
  onChange: (categoryId: string | null) => void;
}

type Tile = { kind: 'none' } | { kind: 'category'; category: Category };

// One carousel page: 3 themes visible at a time (saves vertical space on prepare).
const COLUMNS = 3;
const ROWS = 1;
const PAGE_SIZE = COLUMNS * ROWS;
const GAP = 8;
const TILE_HEIGHT = 62;
const PAGE_HEIGHT = ROWS * TILE_HEIGHT + (ROWS - 1) * GAP;

function paginate(tiles: readonly Tile[]): Tile[][] {
  const pages: Tile[][] = [];
  for (let i = 0; i < tiles.length; i += PAGE_SIZE) pages.push(tiles.slice(i, i + PAGE_SIZE));
  return pages;
}

export function CategoryThemeSelector({ categories, value, onChange }: Props) {
  const { colors: theme } = useTheme();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [page, setPage] = useState(0);

  const tiles: Tile[] = [
    { kind: 'none' },
    ...categories.map((category): Tile => ({ kind: 'category', category })),
  ];
  const pages = paginate(tiles);
  const current = Math.min(page, pages.length - 1);
  const tileWidth = pageWidth > 0 ? (pageWidth - GAP * (COLUMNS - 1)) / COLUMNS : 0;

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, next));
    if (clamped === current) return;
    playUiEffect('arrow');
    setPage(clamped);
    scrollRef.current?.scrollTo({ x: clamped * pageWidth, animated: true });
  };

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pageWidth <= 0) return;
    setPage(Math.round(event.nativeEvent.contentOffset.x / pageWidth));
  };

  const renderTile = (tile: Tile) => {
    const style = [styles.tile, { width: tileWidth }];
    if (tile.kind === 'none') {
      const selected = value === null;
      return (
        <RpgPanel
          key="none"
          selected={selected}
          onPress={() => {
            playUiEffect('workTheme');
            onChange(null);
          }}
          style={style}
          accessibilityLabel={en.focus.setup.uncategorizedA11y(selected)}
        >
          <MaterialCommunityIcons name="shape-outline" size={23} color={prepareIconColor(selected, theme)} />
          <Text
            style={[preparePanelStyles.tileLabel, { color: prepareTitleColor(selected, theme), fontSize: 12, lineHeight: 15 }]}
            numberOfLines={1}
          >
            {en.focus.prepare.uncategorized}
          </Text>
        </RpgPanel>
      );
    }
    const { category } = tile;
    const selected = value === category.id;
    return (
      <RpgPanel
        key={category.id}
        selected={selected}
        onPress={() => {
          playUiEffect('workTheme');
          onChange(category.id);
        }}
        style={style}
        accessibilityLabel={en.focus.setup.categoryA11y(category.name, selected)}
      >
        <MaterialCommunityIcons name={category.icon as never} size={23} color={prepareIconColor(selected, theme)} />
        <Text
          style={[preparePanelStyles.tileLabel, { color: prepareTitleColor(selected, theme), fontSize: 12, lineHeight: 15 }]}
          numberOfLines={1}
        >
          {category.name}
        </Text>
      </RpgPanel>
    );
  };

  const arrows =
    pages.length > 1 ? (
      <>
        <Pressable
          onPress={() => goTo(current - 1)}
          disabled={current === 0}
          hitSlop={8}
          style={[styles.arrow, current === 0 && styles.arrowOff]}
          accessibilityRole="button"
          accessibilityLabel={en.focus.setup.categoriesPrevious}
        >
          <MaterialCommunityIcons name="chevron-left" size={22} color={prepareChevronColor(current > 0, theme)} />
        </Pressable>
        <Pressable
          onPress={() => goTo(current + 1)}
          disabled={current === pages.length - 1}
          hitSlop={8}
          style={[styles.arrow, current === pages.length - 1 && styles.arrowOff]}
          accessibilityRole="button"
          accessibilityLabel={en.focus.setup.categoriesNext}
        >
          <MaterialCommunityIcons
            name="chevron-right"
            size={22}
            color={prepareChevronColor(current < pages.length - 1, theme)}
          />
        </Pressable>
      </>
    ) : null;

  return (
    <SettingsSection title={en.focus.setup.workTheme} trailing={arrows}>
      <ListGroup>
        <View style={styles.carouselShell}>
          <View style={styles.carousel} onLayout={(event) => setPageWidth(event.nativeEvent.layout.width)}>
            {pageWidth > 0 ? (
              <ScrollView
                ref={scrollRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={onScrollEnd}
                keyboardShouldPersistTaps="handled"
              >
                {pages.map((pageTiles, index) => (
                  <View key={index} style={[styles.page, { width: pageWidth }]}>
                    {pageTiles.map(renderTile)}
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </ListGroup>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  carouselShell: { padding: space.sm },
  carousel: { height: PAGE_HEIGHT },
  page: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', gap: GAP },
  tile: {
    height: TILE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    gap: 3,
  },
  arrow: { width: 28, height: 24, alignItems: 'center', justifyContent: 'center' },
  arrowOff: { opacity: 0.3 },
});
