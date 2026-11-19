import type { ReactNode, RefCallback } from 'react';
import { type HostInstance, type StyleProp, View, type ViewStyle } from 'react-native';

/** Places of Home the guided tour can point at. */
export type TourAnchorId = 'hud' | 'quest' | 'start' | 'tabs';

const nodes = new Map<TourAnchorId, HostInstance>();
const refs = new Map<TourAnchorId, RefCallback<HostInstance>>();

/** Stable ref for one anchor: the tour measures the view it is attached to. */
export function tourAnchorRef(id: TourAnchorId): RefCallback<HostInstance> {
  let ref = refs.get(id);
  if (!ref) {
    ref = (node) => {
      if (!node) return;
      nodes.set(id, node);
      return () => {
        if (nodes.get(id) === node) nodes.delete(id);
      };
    };
    refs.set(id, ref);
  }
  return ref;
}

export function getTourAnchor(id: TourAnchorId): HostInstance | null {
  return nodes.get(id) ?? null;
}

/** Wraps a block the tour can spotlight. Layout is untouched apart from `style`. */
export function TourAnchor({ id, style, children }: { id: TourAnchorId; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <View ref={tourAnchorRef(id)} collapsable={false} style={style}>
      {children}
    </View>
  );
}
