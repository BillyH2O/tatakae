import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import {
  BUBBLE_TAB_BAR_VARIANTS,
  BubbleTabBarView,
  type BubbleTabBarColors,
  DEFAULT_BUBBLE_TAB_BAR_COLORS,
} from '../components/BubbleTabBar';
import { TabBarView } from '../components/TabBar';
import type { TabPath } from '../components/tabBarPaths';
import { useTheme } from '../theme/ThemeProvider';
import { playgroundUi, questUi, rpgFont, space } from '../theme/tokens';
import { ChoiceRow } from './ChoiceRow';
import { usePlaygroundFrost } from './PlaygroundFrost';
import { PlaygroundGrid, type PlaygroundLayout } from './PlaygroundGrid';

const names = en.labColors;

/** Every footer style side by side. Tapping a tab moves the selection in all of them at once. */
export function FooterLab({ place }: { place: PlaygroundLayout }) {
  const { colors } = useTheme();
  const copy = en.footerGallery;
  const frost = usePlaygroundFrost();
  const [current, setCurrent] = useState<TabPath>('/');
  const [choice, setChoice] = useState<BubbleTabBarColors>(DEFAULT_BUBBLE_TAB_BAR_COLORS);
  const set = <K extends keyof BubbleTabBarColors>(key: K) => (value: BubbleTabBarColors[K]) =>
    setChoice((prev) => ({ ...prev, [key]: value }));

  const sample = (key: string, title: string, bar: ReactNode) => (
    <View key={key} style={styles.sample}>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <View style={[styles.frame, { borderColor: colors.border }]}>{bar}</View>
    </View>
  );

  return place(
    <View style={styles.menu}>
      <Text style={[styles.body, { color: colors.textMuted }]}>{copy.intro}</Text>
      <ChoiceRow
        label={copy.fill}
        options={[
          { value: 'primary', label: names.primary },
          { value: 'secondary', label: names.secondary },
          { value: 'background', label: names.background },
        ]}
        value={choice.fill}
        onChange={set('fill')}
      />
      <ChoiceRow
        label={copy.rim}
        options={[
          { value: 'primary', label: names.primary },
          { value: 'secondary', label: names.secondary },
          { value: 'silver', label: names.silver },
        ]}
        value={choice.rim}
        onChange={set('rim')}
      />
      <ChoiceRow
        label={copy.accent}
        options={[
          { value: 'secondary', label: names.secondary },
          { value: 'primary', label: names.primary },
          { value: 'white', label: names.white },
        ]}
        value={choice.accent}
        onChange={set('accent')}
      />
      <ChoiceRow
        label={copy.icon}
        options={[
          { value: 'white', label: names.white },
          { value: 'primary', label: names.primary },
          { value: 'secondary', label: names.secondary },
        ]}
        value={choice.icon}
        onChange={set('icon')}
      />
    </View>,
    <PlaygroundGrid>
      {sample('flat', copy.variants.flat, <TabBarView current={current} bottomInset={0} onSelect={setCurrent} frost={frost} />)}
      {BUBBLE_TAB_BAR_VARIANTS.map((variant) =>
        sample(
          variant,
          copy.variants[variant],
          <BubbleTabBarView
            variant={variant}
            current={current}
            bottomInset={0}
            onSelect={setCurrent}
            colorChoice={choice}
            frost={frost}
          />,
        ),
      )}
    </PlaygroundGrid>,
  );
}

const styles = StyleSheet.create({
  menu: { gap: space.md, maxWidth: playgroundUi.menuMaxWidth },
  body: {
    fontFamily: rpgFont.hud,
    fontSize: questUi.font.rowMeta + 1,
    lineHeight: 18,
  },
  sample: { gap: space.sm },
  title: {
    fontFamily: rpgFont.display,
    fontSize: questUi.font.section,
  },
  frame: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    overflow: 'hidden',
    paddingTop: space.lg,
  },
});
