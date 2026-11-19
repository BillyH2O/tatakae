import { LinearGradient } from 'expo-linear-gradient';
import { usePathname, useRouter } from 'expo-router';
import { useId } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Polygon, Stop } from 'react-native-svg';

import { playUiEffect } from '../audio/playUiEffect';
import { touchAmbientPlayback } from '../../services/ambientPlayback';
import { mixHex, withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import type { Palette } from '../theme/palettes';
import { useTheme } from '../theme/ThemeProvider';
import { bubbleTabBarUi as ui } from '../theme/tokens';
import { FrostBlur, frostTint } from './Frost';
import { TABS } from './TabBar';
import { tabForPath, type TabPath } from './tabBarPaths';
import { TabIcon, type TabIconName } from './TabIcon';

/**
 * - `bubble`: glossy round buttons in a metal rim.
 * - `gem`: diamond-cut buttons, like inventory slots.
 * - `ring`: dark glass with a thin rim; only the active one is filled.
 * - `medallion`: double rim with a dark groove, like a coin.
 * - `pill`: small rings; the active tab opens into a pill with its name.
 * - `square`: rounded tiles, like app icons.
 * - `hex`: hexagonal crests.
 * - `segment`: one framed cell per tab; the active cell lights up.
 * - `float`: bubbles with no bar behind them.
 */
export type BubbleTabBarVariant = 'bubble' | 'gem' | 'ring' | 'medallion' | 'pill' | 'square' | 'hex' | 'segment' | 'float';

export const BUBBLE_TAB_BAR_VARIANTS: readonly BubbleTabBarVariant[] = [
  'bubble',
  'gem',
  'ring',
  'medallion',
  'pill',
  'square',
  'hex',
  'segment',
  'float',
];

/** Which palette colour each part of a button takes. */
export type BubbleTabBarColors = {
  /** Inside of every button. `background` is the raised night tone of the palette. */
  fill: 'primary' | 'secondary' | 'background';
  /** Rim of the inactive buttons. */
  rim: 'primary' | 'secondary' | 'silver';
  /** Rim and glow of the active button. */
  accent: 'secondary' | 'primary' | 'white';
  icon: 'white' | 'primary' | 'secondary';
};

export const DEFAULT_BUBBLE_TAB_BAR_COLORS: BubbleTabBarColors = {
  fill: 'primary',
  rim: 'primary',
  accent: 'secondary',
  icon: 'white',
};

const WHITE = '#ffffff';
const SILVER = '#b8c6d8';

type Tones = {
  fill: string;
  fillBright: string;
  rim: string;
  accent: string;
  icon: (focused: boolean) => string;
  abyss: string;
};

function resolveTones(palette: Palette, abyss: string, choice: BubbleTabBarColors): Tones {
  const fill = { primary: palette.primary, secondary: palette.secondary, background: palette.nightRaised }[choice.fill];
  const fillBright = {
    primary: palette.primaryBright,
    secondary: mixHex(palette.secondary, WHITE, 0.3),
    background: mixHex(palette.nightRaised, palette.primaryBright, 0.35),
  }[choice.fill];
  const rim = { primary: palette.primaryBright, secondary: palette.secondary, silver: SILVER }[choice.rim];
  const accent = { secondary: palette.secondary, primary: palette.primaryBright, white: WHITE }[choice.accent];
  const iconHue = { white: WHITE, primary: palette.primaryBright, secondary: palette.secondary }[choice.icon];
  return {
    fill,
    fillBright,
    rim,
    accent,
    abyss,
    icon: (focused) => (focused || choice.icon !== 'white' ? iconHue : withAlpha(palette.text, 0.9)),
  };
}

/** Polished rim in one hue: bright at the top and bottom, shaded in between. */
function rimColors(hue: string, abyss: string): [string, string, string, string] {
  return [mixHex(hue, WHITE, 0.65), hue, mixHex(hue, abyss, 0.55), mixHex(hue, WHITE, 0.3)];
}

function coreColors(tones: Tones, focused: boolean): [string, string, string] {
  const { fill, fillBright, abyss } = tones;
  return focused
    ? [fillBright, fill, mixHex(fill, abyss, 0.55)]
    : [mixHex(fill, WHITE, 0.12), mixHex(fill, abyss, 0.45), mixHex(fill, abyss, 0.75)];
}

/** Navigates the app; the bar itself is `BubbleTabBarView`. */
export function BubbleTabBar({ variant = 'bubble' }: { variant?: BubbleTabBarVariant }) {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <BubbleTabBarView
      variant={variant}
      current={tabForPath(pathname)}
      bottomInset={insets.bottom}
      onSelect={(path) => {
        playUiEffect('tab');
        void touchAmbientPlayback();
        if (pathname !== path) router.navigate(path);
      }}
    />
  );
}

type ViewProps = {
  variant: BubbleTabBarVariant;
  current: TabPath;
  bottomInset: number;
  onSelect: (path: TabPath) => void;
  colorChoice?: BubbleTabBarColors;
  /** Frosted-glass bar: its colours at partial opacity over a blur of what sits behind. */
  frost?: boolean;
};

/** Game-menu footer. Same tabs as `TabBar`; the active button is larger and glows. */
export function BubbleTabBarView({
  variant,
  current,
  bottomInset,
  onSelect,
  colorChoice = DEFAULT_BUBBLE_TAB_BAR_COLORS,
  frost = false,
}: ViewProps) {
  const { palette, colors } = useTheme();
  const tones = resolveTones(palette, colors.abyss, colorChoice);
  const floating = variant === 'float';

  return (
    <LinearGradient
      colors={
        floating
          ? ['transparent', 'transparent']
          : frost
            ? [frostTint(palette.night), frostTint(colors.abyss)]
            : [palette.night, colors.abyss]
      }
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(bottomInset, ui.paddingBottomMin),
          borderTopColor: floating ? 'transparent' : withAlpha(palette.primaryBright, 0.35),
        },
        !floating && { boxShadow: `0 -6px 18px ${withAlpha(colors.abyss, 0.55)}` },
        variant === 'segment' && styles.barSegment,
      ]}
      role="tablist"
    >
      {frost && !floating ? <FrostBlur /> : null}
      {TABS.map((tab) => {
        const focused = tab.path === current;
        return (
          <Pressable
            key={tab.path}
            onPress={() => onSelect(tab.path)}
            style={({ pressed }) => [
              styles.tab,
              variant === 'pill' && focused && styles.tabWide,
              floating && focused && styles.raised,
              pressed && styles.pressed,
            ]}
            role="tab"
            aria-selected={focused}
            aria-label={tab.label}
          >
            {variant === 'pill' ? (
              <PillButton icon={tab.icon} label={tab.label} focused={focused} tones={tones} />
            ) : variant === 'hex' ? (
              <HexButton icon={tab.icon} focused={focused} tones={tones} />
            ) : variant === 'segment' ? (
              <SegmentButton icon={tab.icon} focused={focused} tones={tones} />
            ) : (
              <RoundButton variant={variant} icon={tab.icon} focused={focused} tones={tones} />
            )}
          </Pressable>
        );
      })}
    </LinearGradient>
  );
}

type ButtonProps = {
  icon: TabIconName;
  focused: boolean;
  tones: Tones;
};

function glowShadow(tones: Tones, focused: boolean) {
  return focused
    ? { boxShadow: `0 0 14px 2px ${withAlpha(tones.accent, 0.6)}` }
    : { boxShadow: `0 2px 6px ${withAlpha(tones.abyss, 0.8)}` };
}

function iconSize(focused: boolean, scale = 1) {
  return Math.round((focused ? ui.iconFocused : ui.icon) * scale);
}

function RoundButton({ variant, icon, focused, tones }: ButtonProps & { variant: BubbleTabBarVariant }) {
  const size = focused ? ui.bubbleFocused : ui.bubble;
  const gem = variant === 'gem';
  const square = variant === 'square';
  /** A diamond's diagonal is the bubble size, so its side is size / √2. */
  const side = gem ? Math.round(size / Math.SQRT2) : square ? size - 4 : size;
  const radius = gem ? 8 : square ? 14 : side / 2;
  const edge = focused ? tones.accent : tones.rim;
  const ring = variant === 'ring';
  const rim = ring ? ui.rim - 1 : ui.rim;
  const groove = variant === 'medallion' ? 3 : 0;
  const inner = side - rim * 2 - groove * 2;
  const innerRadius = gem || square ? Math.max(radius - rim - groove, 3) : inner / 2;
  const core: [string, string, string] =
    ring && !focused
      ? [withAlpha(tones.fill, 0.18), withAlpha(tones.abyss, 0.9), withAlpha(tones.abyss, 0.95)]
      : coreColors(tones, focused);

  return (
    <View
      style={[
        styles.center,
        { width: side, height: side, borderRadius: radius },
        gem && styles.diamond,
        glowShadow(tones, focused),
      ]}
    >
      <LinearGradient
        colors={ring ? [edge, edge] : rimColors(edge, tones.abyss)}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
      {groove ? (
        <View
          style={[
            styles.center,
            {
              width: side - rim * 2,
              height: side - rim * 2,
              borderRadius: (side - rim * 2) / 2,
              backgroundColor: tones.abyss,
            },
          ]}
        >
          <View
            style={{
              position: 'absolute',
              inset: groove - 1,
              borderRadius: side,
              borderWidth: 1,
              borderColor: withAlpha(edge, 0.8),
            }}
          />
        </View>
      ) : null}
      <LinearGradient
        colors={core}
        style={{ position: 'absolute', width: inner, height: inner, borderRadius: innerRadius }}
      />
      {/* Glass sheen over the whole core, fading out by mid-height so the fill stays even. */}
      <LinearGradient
        colors={[withAlpha(WHITE, focused ? 0.3 : ring ? 0.08 : 0.2), withAlpha(WHITE, 0)]}
        locations={[0, 0.55]}
        style={{ position: 'absolute', width: inner, height: inner, borderRadius: innerRadius }}
        pointerEvents="none"
      />
      <View style={[styles.icon, gem && styles.undoDiamond]}>
        <TabIcon
          name={icon}
          size={iconSize(focused, gem ? 0.78 : 1)}
          color={ring && !focused ? tones.rim : tones.icon(focused)}
        />
      </View>
    </View>
  );
}

/** Pointy-top hexagon inside a `w`×`h` box, shrunk by `inset` on every side. */
function hexPoints(w: number, h: number, inset: number): string {
  const l = inset;
  const r = w - inset;
  const t = inset;
  const b = h - inset;
  const q = (b - t) / 4;
  return [
    [w / 2, t],
    [r, t + q],
    [r, b - q],
    [w / 2, b],
    [l, b - q],
    [l, t + q],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(' ');
}

function HexButton({ icon, focused, tones }: ButtonProps) {
  const id = useId().replace(/:/g, '');
  const h = (focused ? ui.bubbleFocused : ui.bubble) + 4;
  const w = Math.round(h * 0.88);
  const halo = focused ? 4 : 0;
  const edge = focused ? tones.accent : tones.rim;
  const rim = rimColors(edge, tones.abyss);
  const core = coreColors(tones, focused);
  return (
    <View style={[styles.center, { width: w + halo * 2, height: h + halo * 2 }]}>
      <Svg width={w + halo * 2} height={h + halo * 2}>
        <Defs>
          <SvgGradient id={`rim${id}`} x1="0" y1="0" x2="0" y2="1">
            {rim.map((c, i) => (
              <Stop key={i} offset={i / (rim.length - 1)} stopColor={c} />
            ))}
          </SvgGradient>
          <SvgGradient id={`core${id}`} x1="0" y1="0" x2="0" y2="1">
            {core.map((c, i) => (
              <Stop key={i} offset={i / (core.length - 1)} stopColor={c} />
            ))}
          </SvgGradient>
          <SvgGradient id={`sheen${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={WHITE} stopOpacity={focused ? 0.3 : 0.2} />
            <Stop offset={0.55} stopColor={WHITE} stopOpacity={0} />
          </SvgGradient>
        </Defs>
        {focused ? (
          <Polygon
            points={hexPoints(w + halo * 2, h + halo * 2, 1)}
            fill="none"
            stroke={tones.accent}
            strokeOpacity={0.45}
            strokeWidth={3}
          />
        ) : null}
        <Polygon points={hexPoints(w + halo * 2, h + halo * 2, halo)} fill={`url(#rim${id})`} />
        <Polygon points={hexPoints(w + halo * 2, h + halo * 2, halo + ui.rim)} fill={`url(#core${id})`} />
        <Polygon points={hexPoints(w + halo * 2, h + halo * 2, halo + ui.rim)} fill={`url(#sheen${id})`} />
      </Svg>
      <View style={styles.icon}>
        <TabIcon name={icon} size={iconSize(focused, 0.9)} color={tones.icon(focused)} />
      </View>
    </View>
  );
}

function SegmentButton({ icon, focused, tones }: ButtonProps) {
  const height = ui.bubble;
  return (
    <View
      style={[
        styles.segment,
        {
          height,
          borderColor: withAlpha(focused ? tones.accent : tones.rim, focused ? 0.9 : 0.35),
        },
        focused && { boxShadow: `0 0 12px ${withAlpha(tones.accent, 0.45)}` },
      ]}
    >
      {focused ? (
        <LinearGradient colors={coreColors(tones, true)} style={[StyleSheet.absoluteFill, styles.segmentFill]} />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.segmentFill, { backgroundColor: withAlpha(tones.fill, 0.12) }]} />
      )}
      {focused ? <View style={[styles.segmentLine, { backgroundColor: tones.accent }]} /> : null}
      <TabIcon
        name={icon}
        size={iconSize(focused, 0.9)}
        color={focused ? tones.icon(true) : withAlpha(tones.rim, 0.95)}
      />
    </View>
  );
}

function PillButton({ icon, label, focused, tones }: ButtonProps & { label: string }) {
  const height = ui.bubble - 6;
  if (!focused) {
    return (
      <View
        style={[
          styles.center,
          {
            width: height,
            height,
            borderRadius: height / 2,
            borderWidth: 1.5,
            borderColor: withAlpha(tones.rim, 0.7),
            backgroundColor: withAlpha(tones.abyss, 0.6),
          },
        ]}
      >
        <TabIcon name={icon} size={ui.icon - 4} color={withAlpha(tones.rim, 0.95)} />
      </View>
    );
  }
  return (
    <View style={[styles.pill, { height, borderRadius: height / 2 }, glowShadow(tones, true)]}>
      <LinearGradient
        colors={rimColors(tones.accent, tones.abyss)}
        style={[StyleSheet.absoluteFill, { borderRadius: height / 2 }]}
      />
      <LinearGradient
        colors={coreColors(tones, true)}
        style={{ position: 'absolute', inset: ui.rim, borderRadius: height / 2 }}
      />
      <TabIcon name={icon} size={ui.icon} color={tones.icon(true)} />
      <Text style={[styles.pillLabel, { color: tones.icon(true) }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: ui.paddingTop,
    paddingHorizontal: ui.sideGutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'visible',
  },
  barSegment: {
    gap: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: ui.bubbleFocused,
    overflow: 'visible',
  },
  tabWide: {
    flex: 2,
  },
  raised: {
    transform: [{ translateY: -6 }],
  },
  pressed: {
    transform: [{ scale: 0.93 }],
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  diamond: {
    transform: [{ rotate: '45deg' }],
  },
  undoDiamond: {
    transform: [{ rotate: '-45deg' }],
  },
  icon: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
  },
  segmentFill: {
    borderRadius: 9,
  },
  segmentLine: {
    position: 'absolute',
    top: 0,
    left: '25%',
    right: '25%',
    height: 2,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 12,
    paddingRight: 16,
  },
  pillLabel: {
    fontFamily: font.button,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
