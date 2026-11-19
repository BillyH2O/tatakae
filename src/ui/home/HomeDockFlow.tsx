import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { homeStage } from '../theme/tokens';
import { HomeDockBackdrop } from './HomeDockBackdrop';
import { homeStyles } from './homeStyles';

/**
 * Clear down to just above "My why" (or the focus button when there is no lead), then the wash
 * keeps grading to the bottom of the page, just above the tab bar, instead of turning into a flat
 * fill from the focus button through the stats.
 *
 * The rise spacer is flexible, so the dock can be much taller than its content: the band is
 * anchored on the measured content, not on the top of the dock, or it would climb up the scenery.
 */
export function HomeDockFlow({ lead, solid }: { lead?: ReactNode; solid: ReactNode }) {
  const [height, setHeight] = useState(0);
  const [stackTop, setStackTop] = useState<number | null>(null);
  const hasLead = lead != null;
  const fadeBand =
    height > 0 && stackTop !== null
      ? { start: Math.max(0, (stackTop - homeStage.dock.flowClearAboveWhy) / height), end: 1 }
      : null;

  return (
    <View style={homeStyles.fadeDock} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <HomeDockBackdrop style={homeStyles.dockBackdrop} fadeBand={fadeBand} opaqueAt={1} fade={homeStage.fadeFlow} />
      <View style={homeStyles.dockFadeRiseFlow} />
      <View
        style={[homeStyles.dockStack, !hasLead && homeStyles.dockStackNoLead]}
        onLayout={(event) => setStackTop(event.nativeEvent.layout.y)}
      >
        {hasLead ? lead : null}
        {solid}
      </View>
    </View>
  );
}
