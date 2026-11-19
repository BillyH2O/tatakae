import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { en } from '../../i18n/en';
import { mixHex, withAlpha } from '../theme/color';
import type { Palette } from '../theme/palettes';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space } from '../theme/tokens';
import { Avatar } from './Avatar';
import { FrostBlur, frostTint } from './Frost';
import { headerResourceIcons } from './headerResourceIcons';
import { ProfileAvatarFrame } from './ProfileAvatarFrame';

/**
 * Header styles under trial (playground only for now).
 * - `plates`: game HUD, every value in its own rimmed plate, numbered XP bar.
 * - `capsule`: one glass capsule holding avatar, level and resources.
 * - `banner`: full-width banner with a double accent edge and a level badge.
 * - `minimal`: no plates; the level sits on the avatar.
 */
export type GameHeaderVariant = 'plates' | 'capsule' | 'banner' | 'minimal';

export const GAME_HEADER_VARIANTS: readonly GameHeaderVariant[] = ['plates', 'capsule', 'banner', 'minimal'];

export type GameHeaderColors = {
  plate: 'background' | 'primary' | 'secondary';
  accent: 'secondary' | 'primary' | 'white';
};

export const DEFAULT_GAME_HEADER_COLORS: GameHeaderColors = { plate: 'background', accent: 'secondary' };

export type GameHeaderData = {
  name: string;
  avatarUri: string | null;
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  /** 0..1 inside the current level. */
  progress: number;
  focus: string;
  screen: string;
  crystals: string;
};

const WHITE = '#ffffff';

type Tones = {
  plate: [string, string];
  /** Plates are frosted glass over a blur of what sits behind. */
  frost: boolean;
  edge: string;
  accent: string;
  bar: [string, string];
  abyss: string;
  text: string;
  muted: string;
  crystal: string;
};

function resolveTones(palette: Palette, abyss: string, choice: GameHeaderColors, frost = false): Tones {
  const base = { background: palette.nightRaised, primary: palette.primary, secondary: palette.secondary }[choice.plate];
  const tint = (color: string) => (frost ? frostTint(color) : withAlpha(color, 0.92));
  const plate: [string, string] =
    choice.plate === 'background'
      ? [tint(palette.nightRaised), tint(abyss)]
      : [tint(mixHex(base, abyss, 0.5)), tint(mixHex(base, abyss, 0.8))];
  const accent = { secondary: palette.secondary, primary: palette.primaryBright, white: WHITE }[choice.accent];
  return {
    plate,
    frost,
    edge: withAlpha(mixHex(palette.primaryBright, WHITE, 0.25), 0.55),
    accent,
    bar: [palette.primaryBright, palette.primary],
    abyss,
    text: palette.text,
    muted: palette.textMuted,
    crystal: palette.crystal,
  };
}

export function GameHeaderView({
  variant,
  data,
  colorChoice = DEFAULT_GAME_HEADER_COLORS,
  frost = false,
}: {
  variant: GameHeaderVariant;
  data: GameHeaderData;
  colorChoice?: GameHeaderColors;
  /** Frosted-glass plates over a blur of what sits behind. */
  frost?: boolean;
}) {
  const { palette, colors } = useTheme();
  const tones = resolveTones(palette, colors.abyss, colorChoice, frost);
  switch (variant) {
    case 'plates':
      return <PlatesHeader data={data} tones={tones} />;
    case 'capsule':
      return <CapsuleHeader data={data} tones={tones} />;
    case 'banner':
      return <BannerHeader data={data} tones={tones} />;
    case 'minimal':
      return <MinimalHeader data={data} tones={tones} />;
  }
}

type PartProps = { data: GameHeaderData; tones: Tones };

function Plate({ tones, style, children }: { tones: Tones; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <View style={[styles.plate, { borderColor: tones.edge }, style]}>
      {tones.frost ? <FrostBlur /> : null}
      <LinearGradient colors={tones.plate} style={[StyleSheet.absoluteFill, styles.plateFill]} />
      {children}
    </View>
  );
}

/** Icon overlapping the left end of its value plate. */
function ResourcePlate({ tones, icon, value, tint }: { tones: Tones; icon: ImageSource; value: string; tint?: string }) {
  return (
    <View style={styles.resource}>
      <Plate tones={tones} style={styles.resourcePlate}>
        <Text style={[styles.resourceValue, { color: tint ?? tones.text }]} numberOfLines={1}>
          {value}
        </Text>
      </Plate>
      <Image source={icon} style={styles.resourceIcon} contentFit="contain" accessible={false} />
    </View>
  );
}

/** XP bar with the numbers written inside. */
function XpBar({ data, tones, height = 14 }: PartProps & { height?: number }) {
  return (
    <View
      style={[
        styles.xpTrack,
        { height, borderRadius: height / 2, borderColor: tones.edge, backgroundColor: withAlpha(tones.abyss, 0.85) },
      ]}
    >
      <LinearGradient
        colors={tones.bar}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.xpFill, { width: `${Math.round(data.progress * 100)}%`, borderRadius: height / 2 }]}
      />
      <Text style={[styles.xpText, { color: WHITE, fontSize: height - 4, lineHeight: height - 1 }]}>
        {data.xpIntoLevel}/{data.xpForNext}
      </Text>
    </View>
  );
}

function PlatesHeader({ data, tones }: PartProps) {
  return (
    <View style={styles.row}>
      <ProfileAvatarFrame size={60} accent={tones.accent}>
        <Avatar uri={data.avatarUri} size={60} />
      </ProfileAvatarFrame>
      <View style={styles.platesColumn}>
        <View style={styles.platesRow}>
          <Plate tones={tones} style={styles.namePlate}>
            <Text style={[styles.plateName, { color: tones.text }]} numberOfLines={1}>
              {data.name}
            </Text>
          </Plate>
          <ResourcePlate tones={tones} icon={headerResourceIcons.focus} value={data.focus} />
        </View>
        <View style={styles.platesRow}>
          <Text style={[styles.lvLabel, { color: tones.accent }]}>LV {data.level}</Text>
          <View style={styles.flex}>
            <XpBar data={data} tones={tones} />
          </View>
          <ResourcePlate tones={tones} icon={headerResourceIcons.crystals} value={data.crystals} tint={tones.crystal} />
        </View>
      </View>
    </View>
  );
}

function CapsuleHeader({ data, tones }: PartProps) {
  return (
    <Plate tones={tones} style={styles.capsule}>
      <ProfileAvatarFrame size={40} accent={tones.accent}>
        <Avatar uri={data.avatarUri} size={40} />
      </ProfileAvatarFrame>
      <View style={styles.flex}>
        <View style={styles.nameLine}>
          <Text style={[styles.capsuleName, { color: tones.text }]} numberOfLines={1}>
            {data.name}
          </Text>
          <Text style={[styles.smallLevel, { color: tones.accent }]}>{en.header.level(data.level)}</Text>
        </View>
        <XpBar data={data} tones={tones} height={11} />
      </View>
      <View style={[styles.divider, { backgroundColor: tones.edge }]} />
      <InlineResource icon={headerResourceIcons.focus} value={data.focus} color={tones.text} />
      <InlineResource icon={headerResourceIcons.crystals} value={data.crystals} color={tones.crystal} />
    </Plate>
  );
}

function InlineResource({ icon, value, color }: { icon: ImageSource; value: string; color: string }) {
  return (
    <View style={styles.inline}>
      <Image source={icon} style={styles.inlineIcon} contentFit="contain" accessible={false} />
      <Text style={[styles.inlineValue, { color }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function BannerHeader({ data, tones }: PartProps) {
  return (
    <View style={styles.banner}>
      {tones.frost ? <FrostBlur /> : null}
      <LinearGradient colors={tones.plate} style={StyleSheet.absoluteFill} />
      <View style={[styles.bannerEdge, { backgroundColor: tones.accent }]} />
      <View style={[styles.bannerEdge, styles.bannerEdgeInner, { backgroundColor: withAlpha(tones.accent, 0.4) }]} />
      <View style={styles.row}>
        <View>
          <ProfileAvatarFrame size={54} accent={tones.accent}>
            <Avatar uri={data.avatarUri} size={54} />
          </ProfileAvatarFrame>
          <View style={[styles.levelBadge, { backgroundColor: tones.accent, borderColor: tones.abyss }]}>
            <Text style={[styles.levelBadgeText, { color: tones.abyss }]}>{data.level}</Text>
          </View>
        </View>
        <View style={[styles.flex, styles.bannerCopy]}>
          <Text style={[styles.bannerName, { color: tones.text }]} numberOfLines={1}>
            {data.name}
          </Text>
          <XpBar data={data} tones={tones} height={12} />
        </View>
        <View style={styles.bannerResources}>
          <InlineResource icon={headerResourceIcons.focus} value={data.focus} color={tones.text} />
          <InlineResource icon={headerResourceIcons.screen} value={data.screen} color={tones.text} />
          <InlineResource icon={headerResourceIcons.crystals} value={data.crystals} color={tones.crystal} />
        </View>
      </View>
    </View>
  );
}

function MinimalHeader({ data, tones }: PartProps) {
  return (
    <View style={styles.row}>
      <View>
        <ProfileAvatarFrame size={44} accent={tones.accent}>
          <Avatar uri={data.avatarUri} size={44} />
        </ProfileAvatarFrame>
        <View style={[styles.levelBadge, styles.levelBadgeSmall, { backgroundColor: tones.accent, borderColor: tones.abyss }]}>
          <Text style={[styles.levelBadgeText, { color: tones.abyss }]}>{data.level}</Text>
        </View>
      </View>
      <View style={styles.flex}>
        <Text style={[styles.capsuleName, { color: tones.text }]} numberOfLines={1}>
          {data.name}
        </Text>
        <View style={[styles.thinTrack, { backgroundColor: withAlpha(tones.muted, 0.25) }]}>
          <View style={[styles.thinFill, { width: `${Math.round(data.progress * 100)}%`, backgroundColor: tones.accent }]} />
        </View>
      </View>
      <InlineResource icon={headerResourceIcons.focus} value={data.focus} color={tones.text} />
      <InlineResource icon={headerResourceIcons.crystals} value={data.crystals} color={tones.crystal} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  plate: {
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  plateFill: { borderRadius: 7 },
  platesColumn: { flex: 1, minWidth: 0, gap: 6 },
  platesRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  namePlate: { flex: 1, height: 26, paddingHorizontal: 10 },
  plateName: { fontFamily: rpgFont.display, fontSize: 16, fontWeight: '600' },
  lvLabel: { fontFamily: rpgFont.button, fontSize: 12, letterSpacing: 0.5 },
  resource: { width: 86, height: 26, justifyContent: 'center' },
  resourcePlate: { position: 'absolute', left: 12, right: 0, top: 3, bottom: 3, paddingLeft: 16, paddingRight: 8 },
  resourceIcon: { width: 26, height: 26 },
  resourceValue: { fontFamily: rpgFont.hudMedium, fontSize: 12, textAlign: 'right' },
  xpTrack: { borderWidth: 1, overflow: 'hidden', justifyContent: 'center' },
  xpFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  xpText: {
    textAlign: 'center',
    fontFamily: rpgFont.hudMedium,
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: 30,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 14,
  },
  nameLine: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 3 },
  capsuleName: { flexShrink: 1, fontFamily: rpgFont.display, fontSize: 16, fontWeight: '600' },
  smallLevel: { fontFamily: rpgFont.hudMedium, fontSize: 11 },
  divider: { width: 1, alignSelf: 'stretch', marginVertical: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  inlineIcon: { width: 22, height: 22 },
  inlineValue: { fontFamily: rpgFont.hudMedium, fontSize: 12 },
  banner: { paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.md + 4, overflow: 'hidden' },
  bannerEdge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2 },
  bannerEdgeInner: { bottom: 5, height: 1 },
  bannerCopy: { gap: 6 },
  bannerName: { fontFamily: rpgFont.display, fontSize: 18, fontWeight: '600' },
  bannerResources: { gap: 2, alignItems: 'flex-end' },
  levelBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  levelBadgeSmall: { minWidth: 18, height: 18, borderRadius: 9 },
  levelBadgeText: { fontFamily: rpgFont.button, fontSize: 10 },
  thinTrack: { height: 3, borderRadius: 2, marginTop: 5, overflow: 'hidden' },
  thinFill: { height: 3, borderRadius: 2 },
});
