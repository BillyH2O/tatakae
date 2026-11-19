import { useId } from 'react';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import {
  continueButton,
  continueButtonRimStrokes,
  type ContinueButtonLayout,
  type PillColors,
  type PillHotspotStop,
} from '../../theme/continueButton';

interface Props {
  layout: ContinueButtonLayout;
  focused: boolean;
  /** Defaults to the reference colors; the palette pill passes colors from the active theme. */
  colors?: PillColors;
  hotspot?: readonly PillHotspotStop[];
}

/** Pill surface: petrol fill, rim light, cyan outline, halo, and the four edge highlights. */
export function ButtonBackground({ layout, focused, colors, hotspot = continueButton.hotspot }: Props) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { pillWidth: width, pillHeight: height, glow, outlineWidth, bandWidth } = layout;
  const svgWidth = width + glow * 2;
  const svgHeight = height + glow * 2;
  const radius = height / 2;
  const boost = focused ? continueButton.focus.glowBoost : 1;
  const rimStrokes = continueButtonRimStrokes(layout);
  const color = colors ?? continueButton.color;

  return (
    <Svg width={svgWidth} height={svgHeight} viewBox={`0 0 ${svgWidth} ${svgHeight}`} pointerEvents="none">
      <Defs>
        <LinearGradient id={`cbBase${rawId}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color.coreTop} />
          <Stop offset="0.5" stopColor={color.core} />
          <Stop offset="1" stopColor={color.coreBottom} />
        </LinearGradient>
        <RadialGradient id={`cbHot${rawId}`} cx="50%" cy="50%" r="50%">
          {hotspot.map((stop) => (
            <Stop key={stop.offset} offset={stop.offset} stopColor={stop.color} stopOpacity={stop.opacity} />
          ))}
        </RadialGradient>
        <LinearGradient id={`cbFacet${rawId}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color.facet} stopOpacity={1} />
          <Stop offset="0.5" stopColor={color.facet} stopOpacity={0.7} />
          <Stop offset="1" stopColor={color.facet} stopOpacity={0.25} />
        </LinearGradient>
        <ClipPath id={`cbClip${rawId}`}>
          <Rect x={glow} y={glow} width={width} height={height} rx={radius} ry={radius} />
        </ClipPath>
      </Defs>

      {continueButton.glow.layers.map((layer) => {
        const expand = height * layer.expand;
        return (
          <Rect
            key={layer.id}
            x={glow - expand}
            y={glow - expand}
            width={width + expand * 2}
            height={height + expand * 2}
            rx={(height + expand * 2) / 2}
            ry={(height + expand * 2) / 2}
            fill="none"
            stroke={color.glow}
            strokeWidth={height * layer.widthRatio}
            opacity={layer.opacity * boost}
          />
        );
      })}

      <G clipPath={`url(#cbClip${rawId})`}>
        <Rect x={glow} y={glow} width={width} height={height} fill={`url(#cbBase${rawId})`} />
        {rimStrokes.map((stroke) => (
          <Rect
            key={stroke.inset}
            x={glow + stroke.inset}
            y={glow + stroke.inset}
            width={width - stroke.inset * 2}
            height={height - stroke.inset * 2}
            rx={radius - stroke.inset}
            ry={radius - stroke.inset}
            fill="none"
            stroke={color.rim}
            strokeWidth={stroke.width}
            opacity={stroke.opacity}
          />
        ))}
        {continueButton.facets.flatMap((facet) =>
          ([1, -1] as const).map((side) => {
            const edge = side === 1 ? glow : glow + width;
            const at = (units: number) => edge + side * units * height;
            const top = glow;
            const bottom = glow + height;
            const points = [
              `${at(facet.top[0])},${top}`,
              `${at(facet.top[1])},${top}`,
              `${at(facet.bottom[1])},${bottom}`,
              `${at(facet.bottom[0])},${bottom}`,
            ].join(' ');
            return (
              <Polygon
                key={`${facet.id}-${side}`}
                points={points}
                fill={`url(#cbFacet${rawId})`}
                opacity={facet.opacity}
              />
            );
          }),
        )}
        <Rect
          x={glow}
          y={glow}
          width={width}
          height={height}
          rx={radius}
          ry={radius}
          fill="none"
          stroke={color.band}
          strokeWidth={bandWidth * 2}
        />
      </G>

      <Rect
        x={glow}
        y={glow}
        width={width}
        height={height}
        rx={radius}
        ry={radius}
        fill="none"
        stroke={color.bloom}
        strokeWidth={outlineWidth * continueButton.bloom.widthScale}
        opacity={continueButton.bloom.opacity * boost}
      />
      <Rect
        x={glow}
        y={glow}
        width={width}
        height={height}
        rx={radius}
        ry={radius}
        fill="none"
        stroke={color.outline}
        strokeWidth={outlineWidth}
      />
      {continueButton.highlights.map((spot) => (
        <Ellipse
          key={spot.id}
          cx={glow + spot.cx * width}
          cy={glow + spot.cy * height}
          rx={spot.rx * height}
          ry={spot.ry * height}
          fill={`url(#cbHot${rawId})`}
        />
      ))}
    </Svg>
  );
}
