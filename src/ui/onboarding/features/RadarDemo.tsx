import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import type { CategoryStat } from '../../../domain/categoryStats';
import { radarDemoStats } from '../../../domain/onboardingDemo';
import { en } from '../../../i18n/en';
import { CharacterRadar } from '../../components/CharacterRadar';
import { withAlpha } from '../../theme/color';
import { font } from '../../theme/fonts';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space } from '../../theme/tokens';
import { useDemoClock } from './demoMotion';

/** Grows once from the dashed outline, then walks the domains. */
const GROW_MS = 1500;
const STEP_MS = 1400;
const RADAR_MAX = 210;
const TILE_ICON = 34;

const DOMAIN_IDS = PRODUCT.categories.fixed.map((category) => category.id as string);

/** One domain as a tile: its icon, its level in big, the domain in its colour and the stat it trains. */
function DomainTile({ stat, selected, onPress }: { stat: CategoryStat; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const level = Math.round(stat.level);
  const statName = en.character.stats[stat.stat];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-selected={selected}
      accessibilityLabel={en.character.axisA11y(statName, level, stat.name)}
      style={[
        styles.tile,
        {
          borderColor: withAlpha(stat.color, selected ? 0.9 : 0.28),
          backgroundColor: withAlpha(stat.color, selected ? 0.16 : 0.05),
        },
        selected && { boxShadow: `0 0 16px ${withAlpha(stat.color, 0.55)}` },
      ]}
    >
      <View style={[styles.tileIcon, { borderColor: withAlpha(stat.color, 0.7), backgroundColor: withAlpha(stat.color, 0.18) }]}>
        <MaterialCommunityIcons name={stat.icon as never} size={18} color={stat.color} />
      </View>
      <View style={styles.tileCopy}>
        <View style={styles.tileHead}>
          <Text style={[styles.tileLevel, { color: colors.text }]}>{level}</Text>
          <Text style={[styles.tileStat, { color: colors.textMuted }]} numberOfLines={1}>
            {statName}
          </Text>
        </View>
        <Text style={[styles.tileName, { color: stat.color }]} numberOfLines={1}>
          {stat.name}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * The character radar of Stats on the eight fixed domains, then one tile per domain. It grows from
 * last month's dashed outline, then lights one domain after another, on the radar and its tile.
 * Tapping an axis or a tile picks that domain and stops the walk.
 */
export function RadarDemo({ reducedMotion }: { reducedMotion: boolean }) {
  const { width } = useWindowDimensions();
  const grown = useDemoClock(GROW_MS, { loop: false, reducedMotion });
  const stats = useMemo(() => radarDemoStats(grown / GROW_MS), [grown]);
  const [selected, setSelected] = useState<string | null>(null);
  const [walking, setWalking] = useState(true);
  const ready = grown >= GROW_MS;

  useEffect(() => {
    if (!walking || !ready || reducedMotion) return undefined;
    const id = setInterval(() => {
      setSelected((current) => DOMAIN_IDS[(DOMAIN_IDS.indexOf(current ?? '') + 1) % DOMAIN_IDS.length] ?? null);
    }, STEP_MS);
    return () => clearInterval(id);
  }, [walking, ready, reducedMotion]);

  const pick = (id: string) => {
    setWalking(false);
    setSelected((current) => (current === id ? null : id));
  };

  return (
    <View style={styles.radar}>
      <CharacterRadar stats={stats} selected={selected} onSelect={pick} size={Math.min(RADAR_MAX, width - space.xl * 3)} />
      <View style={styles.grid}>
        {stats.map((stat) => (
          <DomainTile key={stat.categoryId} stat={stat} selected={selected === stat.categoryId} onPress={() => pick(stat.categoryId)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  radar: { alignItems: 'center', gap: space.sm },
  grid: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm },
  tile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  tileIcon: {
    width: TILE_ICON,
    height: TILE_ICON,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileCopy: { flex: 1, minWidth: 0 },
  tileHead: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  // Cinzel has lining figures; Cormorant's old-style "1" reads as an "I".
  tileLevel: { fontFamily: font.button, fontSize: 20, lineHeight: 24, fontVariant: ['tabular-nums'] },
  tileStat: { fontFamily: rpgFont.hud, fontSize: 10, flexShrink: 1 },
  tileName: { fontFamily: rpgFont.hudMedium, fontSize: 12, lineHeight: 15 },
});
