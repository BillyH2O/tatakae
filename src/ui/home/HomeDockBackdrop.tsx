import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentType, type ReactElement, type ReactNode, useMemo, useState } from 'react';
import { Platform, StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';

import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { buildPortalShell, homeStage, type ThemeColors } from '../theme/tokens';
import { homeStyles } from './homeStyles';

type FadeStops = {
  readonly locations: readonly number[];
  readonly alpha0: number;
  readonly alpha18: number;
  readonly alpha38: number;
  readonly alpha55: number;
  readonly alpha100: number;
};

type DockMask = { colors: string[]; locations: number[] };

/** Full-height wash (Flow): transparent at the top, opaque from `opaqueAt` down. */
function dockMask(opaqueAt: number, fade: FadeStops): DockMask {
  const span = Math.min(1, Math.max(0.08, opaqueAt));
  const alphas = [fade.alpha0, fade.alpha18, fade.alpha38, fade.alpha55, fade.alpha100] as const;
  const colors = alphas.map((alpha) => withAlpha('#000000', alpha));
  const locations = fade.locations.map((location) => location * span);
  const last = locations[locations.length - 1] ?? 1;
  if (last < 1) {
    colors.push(withAlpha('#000000', 1));
    locations.push(1);
  }
  return { colors, locations };
}

/** Solid: clear above "My why", gradient from just above it → focus button, then opaque. */
function dockMaskBand(bandStart: number, bandEnd: number, fade: FadeStops): DockMask {
  const start = Math.max(0, Math.min(bandStart, 0.92));
  const end = Math.min(1, Math.max(bandEnd, start + 0.06));
  const width = end - start;
  const alphas = [fade.alpha0, fade.alpha18, fade.alpha38, fade.alpha55, fade.alpha100] as const;
  const colors: string[] = [];
  const locations: number[] = [];
  if (start > 0) {
    colors.push(withAlpha('#000000', 0), withAlpha('#000000', 0));
    locations.push(0, start);
  }
  fade.locations.forEach((location, i) => {
    const at = start + location * width;
    const prev = locations[locations.length - 1];
    // Two different alphas on the same line (the clear hold, then alpha0) draw a hard edge.
    if (prev !== undefined && Math.abs(prev - at) < 1e-4) return;
    colors.push(withAlpha('#000000', alphas[i] ?? 0));
    locations.push(at);
  });
  if (end < 1) {
    const prev = locations[locations.length - 1];
    if (prev === undefined || Math.abs(prev - end) > 1e-4) {
      colors.push(withAlpha('#000000', 1));
      locations.push(end);
    }
    colors.push(withAlpha('#000000', 1));
    locations.push(1);
  }
  return { colors, locations };
}

function maskGradientCss(mask: DockMask): string {
  const stops = mask.locations
    .map((loc, i) => `${mask.colors[i]} ${(loc * 100).toFixed(2)}%`)
    .join(', ');
  return `linear-gradient(to bottom, ${stops})`;
}

function PortalShellFill({ colors }: { colors: ThemeColors }) {
  const portal = useMemo(() => buildPortalShell(colors), [colors]);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} pointerEvents="none">
      <LinearGradient
        colors={[...portal.base]}
        locations={[...portal.baseLocations]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[...portal.sheen]}
        locations={[...portal.sheenLocations]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

/** Training portal shell. The wash ends at the top of the dock and is solid from `opaqueAt` downward. */
export function HomeDockBackdrop({
  style,
  opaqueAt = null,
  fadeBand = null,
  fade = homeStage.fade,
}: {
  style?: StyleProp<ViewStyle>;
  opaqueAt?: number | null;
  fadeBand?: { start: number; end: number } | null;
  fade?: FadeStops;
}) {
  const { colors } = useTheme();
  const mask = useMemo(() => {
    if (fadeBand) {
      return dockMaskBand(fadeBand.start, fadeBand.end, fade);
    }
    if (opaqueAt === null) {
      return null;
    }
    return dockMask(opaqueAt, fade);
  }, [fadeBand, opaqueAt, fade]);

  const fill = <PortalShellFill colors={colors} />;
  const masked =
    mask === null ? (
      fill
    ) : Platform.OS === 'web' ? (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { maskImage: maskGradientCss(mask), WebkitMaskImage: maskGradientCss(mask) } as ViewStyle]}
      >
        {fill}
      </View>
    ) : (
      <NativeMasked mask={mask}>{fill}</NativeMasked>
    );

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {masked}
    </View>
  );
}

/** Dock wash: eases in above "My why", solid from "Start focus" to the bottom. */
export function HomeDock({ lead, solid }: { lead?: ReactNode; solid: ReactNode }) {
  const [height, setHeight] = useState(0);
  const [riseHeight, setRiseHeight] = useState<number | null>(null);
  const [whyTop, setWhyTop] = useState<number | null>(null);
  const [solidY, setSolidY] = useState<number | null>(null);
  /**
   * `dockFadeRise` is a flexible spacer (shrinks on a short screen so the page never scrolls),
   * so its rendered height isn't always `homeStage.dock.fadeRise` — measure it instead of
   * assuming the token, or the fade band would drift from where "My why" actually lands.
   */
  const rise = riseHeight ?? homeStage.dock.fadeRise;
  const tail = homeStage.dock.solidOpaqueTail;
  const clearAbove = homeStage.dock.solidClearAboveWhy;
  const whyY = rise + (whyTop ?? 0);
  const fadeBand =
    height > 0 && solidY !== null
      ? {
          start: Math.max(0, (whyY - clearAbove) / height),
          end: Math.min(1, (rise + solidY + tail) / height),
        }
      : null;
  const hasLead = lead != null;

  return (
    <View style={homeStyles.fadeDock} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <HomeDockBackdrop style={homeStyles.dockBackdrop} fadeBand={fadeBand} />
      <View
        style={homeStyles.dockFadeRise}
        onLayout={(event) => setRiseHeight(event.nativeEvent.layout.height)}
      />
      <View style={[homeStyles.dockStack, !hasLead && homeStyles.dockStackNoLead]}>
        {hasLead ? (
          <>
            <View onLayout={(event) => setWhyTop(event.nativeEvent.layout.y)}>{lead}</View>
            <View style={homeStyles.dockSolidBlock} onLayout={(event) => setSolidY(event.nativeEvent.layout.y)}>
              {solid}
            </View>
          </>
        ) : (
          <View style={homeStyles.dockSolidBlock} onLayout={(event) => setSolidY(event.nativeEvent.layout.y)}>
            {solid}
          </View>
        )}
      </View>
    </View>
  );
}

function NativeMasked({
  mask,
  children,
}: {
  mask: DockMask;
  children: ReactElement;
}) {
  const Masked = MaskedView as ComponentType<{
    style?: StyleProp<ViewStyle>;
    pointerEvents?: 'none';
    maskElement: ReactElement;
    children: ReactElement;
  }>;
  return (
    <Masked
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      maskElement={
        <LinearGradient
          colors={[...mask.colors] as unknown as readonly [string, string, ...string[]]}
          locations={[...mask.locations] as unknown as readonly [number, number, ...number[]]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      }
    >
      {children}
    </Masked>
  );
}
