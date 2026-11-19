import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useHeaderData } from '../../hooks/useHeaderData';
import { useToday } from '../../hooks/useToday';
import { en, formatDurationCompact } from '../../i18n/en';
import { AppHeader } from '../components/AppHeader';
import {
  DEFAULT_GAME_HEADER_COLORS,
  GAME_HEADER_VARIANTS,
  type GameHeaderColors,
  type GameHeaderData,
  GameHeaderView,
} from '../components/GameHeader';
import { useTheme } from '../theme/ThemeProvider';
import { playgroundUi, questUi, rpgFont, space } from '../theme/tokens';
import { ChoiceRow } from './ChoiceRow';
import { usePlaygroundFrost } from './PlaygroundFrost';
import { PlaygroundGrid, type PlaygroundLayout } from './PlaygroundGrid';

const names = en.labColors;

/** Shown while the profile loads, so the samples never jump. */
const PLACEHOLDER: GameHeaderData = {
  name: en.header.defaultName.toUpperCase(),
  avatarUri: null,
  level: 1,
  xpIntoLevel: 0,
  xpForNext: 100,
  progress: 0,
  focus: '…',
  screen: en.home.screenTime.unavailable,
  crystals: '…',
};

/** Header styles side by side, fed with the real profile. */
export function HeaderLab({ place }: { place: PlaygroundLayout }) {
  const { colors } = useTheme();
  const copy = en.headerGallery;
  const frost = usePlaygroundFrost();
  const header = useHeaderData(useToday());
  const [choice, setChoice] = useState<GameHeaderColors>(DEFAULT_GAME_HEADER_COLORS);

  const data: GameHeaderData = header
    ? {
        name: (header.displayName ?? en.header.defaultName).toUpperCase(),
        avatarUri: header.avatarUri,
        level: header.level,
        xpIntoLevel: header.xpIntoLevel,
        xpForNext: header.xpForNext,
        progress: header.levelProgress,
        focus: formatDurationCompact(header.totals.today.focusSec),
        screen: en.home.screenTime.unavailable,
        crystals: String(header.crystals),
      }
    : PLACEHOLDER;

  return place(
    <View style={styles.menu}>
      <Text style={[styles.body, { color: colors.textMuted }]}>{copy.intro}</Text>
      <ChoiceRow
        label={copy.plate}
        options={[
          { value: 'background', label: names.background },
          { value: 'primary', label: names.primary },
          { value: 'secondary', label: names.secondary },
        ]}
        value={choice.plate}
        onChange={(plate) => setChoice((prev) => ({ ...prev, plate }))}
      />
      <ChoiceRow
        label={copy.accent}
        options={[
          { value: 'secondary', label: names.secondary },
          { value: 'primary', label: names.primary },
          { value: 'white', label: names.white },
        ]}
        value={choice.accent}
        onChange={(accent) => setChoice((prev) => ({ ...prev, accent }))}
      />
    </View>,
    <PlaygroundGrid>
      <View style={styles.sample}>
        <Text style={[styles.title, { color: colors.text }]}>{copy.current}</Text>
        <View style={[styles.frame, { borderColor: colors.border }]}>
          <AppHeader frost={frost} />
        </View>
      </View>
      {GAME_HEADER_VARIANTS.map((variant) => (
        <View key={variant} style={styles.sample}>
          <Text style={[styles.title, { color: colors.text }]}>{copy.variants[variant]}</Text>
          <View
            style={[styles.frame, variant !== 'banner' && styles.framePadded, { borderColor: colors.border }]}
          >
            <GameHeaderView variant={variant} data={data} colorChoice={choice} frost={frost} />
          </View>
        </View>
      ))}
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
  },
  framePadded: {
    padding: space.sm,
  },
});
