import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getProfile } from '../../db/repositories';
import { useActiveSession } from '../../hooks/useActiveSession';
import { useFocusTotals } from '../../hooks/useFocusTotals';
import { useHeaderData } from '../../hooks/useHeaderData';
import { useRecentDiscipline } from '../../hooks/useDiscipline';
import { useHomeStreak } from '../../hooks/useHome';
import { useQuery } from '../../hooks/useQuery';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { PrepareView } from '../focus/PrepareView';
import { HomeImageSection } from '../home/HomeImageSection';
import { HomeScreenBody } from '../home/HomeScreenBody';
import { useHomeLayout } from '../home/useHomeLayout';
import { useHomeShellSettings } from '../home/useHomeShellSettings';
import { parseHomeLayout } from '../home/types';
import { withAlpha } from '../theme/color';
import { PALETTES, THEME_IDS, type ThemeId } from '../theme/palettes';
import { themeWallpaper } from '../theme/themeArt';
import { ThemePreview, useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space } from '../theme/tokens';
import { useSettingsScreenStyles } from '../settings/useSettingsScreenStyles';
import { FeatureScreenHeader } from './FeatureScreenHeader';
import { ScreenBackground } from './ScreenBackground';
import { SettingsSection } from './SettingsSection';

const CANVAS_W = 390;
const CANVAS_H = 844;

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const THEME_ICON: Record<ThemeId, IconName> = {
  kingdom: 'castle',
  azure: 'waves',
  frost: 'snowflake',
  emerald: 'leaf',
  crimson: 'fire',
  ocean: 'waves-arrow-up',
  nebula: 'star-four-points',
  obsidianJade: 'diamond-stone',
  ancientForest: 'pine-tree',
  mana: 'auto-fix',
  sakura: 'flower',
  onyx: 'diamond',
  blackhole: 'circle-double',
  desert: 'weather-sunny',
  gildedTide: 'shield-sun',
  runeSteel: 'sword-cross',
  hologram: 'cube-scan',
};

/**
 * Theme page: one tap applies the theme to everything at once (colors, header art, wallpapers).
 * The personal Home image sits below, since it is the only other part of the look.
 */
export function ThemePicker() {
  const page = useSettingsScreenStyles();
  const { themeId, setThemeId } = useTheme();

  return (
    <ScrollView contentContainerStyle={page.featurePage} showsVerticalScrollIndicator={false}>
      <FeatureScreenHeader title={en.settings.theme} showBack />
      <SettingsSection title={en.profile.chooseTheme}>
        <View style={styles.grid}>
          {THEME_IDS.map((id) => (
            <ThemeCard key={id} id={id} selected={id === themeId} onPress={() => setThemeId(id)} />
          ))}
        </View>
      </SettingsSection>
      <HomeImageSection />
    </ScrollView>
  );
}

function ThemeCard({ id, selected, onPress }: { id: ThemeId; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const image = themeWallpaper[id];
  return (
    <Pressable
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      aria-selected={selected}
      accessibilityLabel={en.profile.themes[id]}
    >
      <View style={[styles.artFrame, { borderColor: selected ? colors.borderStrong : colors.border }]}>
        {image ? (
          <Image source={image} style={styles.art} contentFit="cover" />
        ) : (
          <View style={[styles.art, styles.artIcon, { backgroundColor: PALETTES[id].night }]}>
            <MaterialCommunityIcons name={THEME_ICON[id]} size={36} color={PALETTES[id].secondary} />
          </View>
        )}
        <LinearGradient
          colors={[
            withAlpha(colors.abyss, 0),
            withAlpha(colors.abyss, 0.78),
            withAlpha(colors.abyss, 0.98),
          ]}
          locations={[0, 0.42, 1]}
          style={styles.caption}
        >
          <Text style={[styles.cardLabel, { color: colors.text }]} numberOfLines={1}>
            {en.profile.themes[id]}
          </Text>
        </LinearGradient>
        {selected ? (
          <View style={[styles.check, { backgroundColor: colors.borderStrong }]}>
            <MaterialCommunityIcons name="check" size={14} color={colors.bg} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function PreviewColumn({ label, themeId, children }: { label: string; themeId: ThemeId; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.frameCol}>
      <View
        style={[styles.phone, { borderColor: colors.border, backgroundColor: colors.bg }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <ThemePreview themeId={themeId}>
          <ScaledScreen>{children}</ScaledScreen>
        </ThemePreview>
      </View>
      <Text style={[styles.frameLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function ScaledScreen({ children }: { children: ReactNode }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const scale = box.w > 0 && box.h > 0 ? Math.min(box.w / CANVAS_W, box.h / CANVAS_H) : 0;

  return (
    <View
      style={styles.slot}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setBox((prev) => (prev.w === width && prev.h === height ? prev : { w: width, h: height }));
      }}
    >
      {scale > 0 ? (
        <View
          pointerEvents="none"
          collapsable={false}
          style={{ width: CANVAS_W * scale, height: CANVAS_H * scale, overflow: 'hidden' }}
        >
          <View
            style={{
              width: CANVAS_W,
              height: CANVAS_H,
              transformOrigin: 'left top',
              transform: [{ scale }],
            }}
          >
            {children}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Same Home body as the tab, with sample interactions disabled. */
function HomeLive() {
  const { colors } = useTheme();
  const today = useToday();
  const active = useActiveSession().data;
  const profile = useQuery(['profile'], getProfile).data;
  const header = useHeaderData(today);
  const focusByDay = useFocusTotals(today, today);
  const focusSec = focusByDay ? (focusByDay.get(today) ?? 0) : undefined;
  const weekFocusSec = header?.totals.week.focusSec;
  const streakDays = useHomeStreak(today);
  const discipline = useRecentDiscipline(today);
  const { layout } = useHomeLayout();
  const shell = useHomeShellSettings();
  const name = profile?.displayName?.trim() || en.header.defaultName;

  if (!layout || !shell.ready) {
    return <View style={[styles.fill, { backgroundColor: colors.bg }]} />;
  }

  return (
    <View style={styles.fill}>
      <ScreenBackground scene="home" />
      <HomeScreenBody
        layout={parseHomeLayout(layout)}
        name={name}
        whySlogan={profile?.whySlogan ?? ''}
        nextQuest={null}
        focusSec={focusSec}
        weekFocusSec={weekFocusSec}
        streakDays={streakDays}
        discipline={discipline}
        active={active}
        flowWash={shell.flowWash}
        soundOn={shell.soundOn}
        onToggleSound={() => undefined}
        onToggleDisplay={() => undefined}
      />
    </View>
  );
}

function PomodoroLive() {
  const { colors } = useTheme();
  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <ScreenBackground scene="prepare" />
      <PrepareView preview />
    </View>
  );
}

/** Kept so the live Home / Pomodoro preview can be mounted again. The theme page does not render it. */
export const themeScreenPreview = { PreviewColumn, HomeLive, PomodoroLive };

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: { width: '31.5%', marginBottom: space.sm },
  artFrame: { borderWidth: 2, borderRadius: 16, overflow: 'hidden' },
  art: { width: '100%', aspectRatio: 0.78 },
  artIcon: { alignItems: 'center', justifyContent: 'center' },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 8,
    paddingTop: 32,
    paddingBottom: 10,
  },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: { fontSize: 12, lineHeight: 15, fontFamily: rpgFont.hud, textAlign: 'center' },
  previews: { flex: 1, flexDirection: 'row', gap: space.sm, minHeight: 0, marginTop: space.sm },
  frameCol: { flex: 1, minWidth: 0, minHeight: 0, gap: 4 },
  phone: { flex: 1, minHeight: 0, borderWidth: 1, borderRadius: radius.sm, overflow: 'hidden' },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frameLabel: { fontSize: 11, lineHeight: 14, fontFamily: rpgFont.hud, textAlign: 'center' },
  fill: { flex: 1 },
});
