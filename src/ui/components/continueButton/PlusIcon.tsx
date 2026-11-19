import { useId } from 'react';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { continueButton } from '../../theme/continueButton';

/** Icy circle with a navy plus. The plus stands in for the reference check mark. */
export function PlusIcon({ size }: { size: number }) {
  const icon = continueButton.icon;
  const mid = icon.viewBox / 2;
  const gradientId = `plusDisc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${icon.viewBox} ${icon.viewBox}`}>
      <Defs>
        <RadialGradient id={gradientId} cx="42%" cy="38%" r="62%">
          <Stop offset="0" stopColor={icon.circleHighlight} />
          <Stop offset="1" stopColor={icon.circle} />
        </RadialGradient>
      </Defs>
      <Circle cx={mid} cy={mid} r={mid} fill={`url(#${gradientId})`} />
      <Path
        d={`M ${mid} ${icon.armInset} V ${icon.viewBox - icon.armInset} M ${icon.armInset} ${mid} H ${icon.viewBox - icon.armInset}`}
        stroke={icon.glyph}
        strokeWidth={icon.strokeWidth}
        strokeLinecap={icon.lineCap}
        fill="none"
      />
    </Svg>
  );
}
